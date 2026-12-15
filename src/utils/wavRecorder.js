/**
 * Records the microphone as 16 kHz mono WAV, an audio format Gemini reads, so the server
 * can have Gemini write down what was said. It runs alongside the browser's own speech
 * recognition, which still shows the words live and decides when the user has stopped.
 */

const TARGET_RATE = 16000;
const MAX_SECONDS = 30;
// Quieter than this throughout counts as silence (nothing worth sending)
const SILENCE_PEAK = 0.02;

const downsample = (input, fromRate) => {
  if (fromRate === TARGET_RATE) return input;
  const ratio = fromRate / TARGET_RATE;
  const out = new Float32Array(Math.floor(input.length / ratio));
  for (let i = 0; i < out.length; i++) {
    // Average the samples that fall into this output sample
    const start = Math.floor(i * ratio);
    const end = Math.min(Math.floor((i + 1) * ratio), input.length);
    let sum = 0;
    for (let j = start; j < end; j++) sum += input[j];
    out[i] = end > start ? sum / (end - start) : 0;
  }
  return out;
};

const encodeWav = (samples) => {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeText = (offset, text) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeText(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeText(8, "WAVE");
  writeText(12, "fmt ");
  view.setUint32(16, 16, true); // PCM header size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, TARGET_RATE, true);
  view.setUint32(28, TARGET_RATE * 2, true); // bytes per second
  view.setUint16(32, 2, true); // bytes per sample
  view.setUint16(34, 16, true); // bits per sample
  writeText(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return buffer;
};

const toBase64 = (buffer) => {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
  }
  return btoa(binary);
};

/**
 * Starts recording. Resolves to { stop, cancel }:
 *  - stop() ends the recording and returns { base64, seconds } or null when it was silent
 *  - cancel() ends it and throws the audio away
 * Both are safe to call more than once.
 */
export const startWavRecorder = async () => {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx || !navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
  });
  const ctx = new AudioCtx();
  const source = ctx.createMediaStreamSource(stream);
  // ScriptProcessorNode is old but works everywhere without loading a separate worklet file
  const processor = ctx.createScriptProcessor(4096, 1, 1);
  const chunks = [];
  let length = 0;
  let peak = 0;
  const maxLength = ctx.sampleRate * MAX_SECONDS;

  processor.onaudioprocess = (event) => {
    if (length >= maxLength) return;
    const data = event.inputBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const v = Math.abs(data[i]);
      if (v > peak) peak = v;
    }
    chunks.push(new Float32Array(data));
    length += data.length;
  };
  source.connect(processor);
  processor.connect(ctx.destination); // must be connected to run; it outputs silence

  let finished = false;
  const release = () => {
    if (finished) return false;
    finished = true;
    processor.onaudioprocess = null;
    try {
      source.disconnect();
      processor.disconnect();
    } catch {
      /* already disconnected */
    }
    stream.getTracks().forEach((t) => t.stop());
    ctx.close().catch(() => {});
    return true;
  };

  return {
    stop: () => {
      if (!release() || !length || peak < SILENCE_PEAK) return null;
      const all = new Float32Array(length);
      let offset = 0;
      for (const c of chunks) {
        all.set(c, offset);
        offset += c.length;
      }
      const samples = downsample(all, ctx.sampleRate);
      return { base64: toBase64(encodeWav(samples)), seconds: samples.length / TARGET_RATE };
    },
    cancel: () => {
      release();
    },
  };
};
