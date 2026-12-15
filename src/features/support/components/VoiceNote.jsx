import React, { useCallback, useEffect, useRef, useState } from "react";
import { FiMic, FiSquare, FiX } from "react-icons/fi";
import { toast } from "react-hot-toast";
import { canRecordAudio, captureErrorMessage, startRecording } from "../capture";
import { formatDuration, MAX_VOICE_SEC } from "../utils";

/**
 * Record a voice note in place. While recording, bars show the microphone
 * level so the person can see it is hearing them.
 */
const VoiceNote = ({ onRecorded, disabled, label = "Voice note", className = "" }) => {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(0);
  const recRef = useRef(null);
  const audioRef = useRef(null);

  const cleanupMeter = () => {
    cancelAnimationFrame(audioRef.current?.frame);
    audioRef.current?.context?.close().catch(() => {});
    audioRef.current = null;
  };

  const stop = useCallback(
    async (cancel = false) => {
      const rec = recRef.current;
      if (!rec) return;
      recRef.current = null;
      cleanupMeter();
      setRecording(false);
      const { blob, durationSec } = await (cancel ? rec.cancel() : rec.stop());
      if (blob && durationSec >= 1) {
        onRecorded({ blob, kind: "voice", name: `voice-note-${new Date().toISOString().slice(11, 19).replace(/:/g, "")}`, durationSec });
      } else if (blob) {
        toast("That voice note was too short.");
      }
    },
    [onRecorded]
  );

  const start = async () => {
    try {
      const rec = await startRecording({ kind: "voice" });
      recRef.current = rec;
      setElapsed(0);
      setRecording(true);
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const context = new AudioCtx();
        const analyser = context.createAnalyser();
        analyser.fftSize = 256;
        context.createMediaStreamSource(rec.stream).connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          if (!audioRef.current) return;
          analyser.getByteFrequencyData(data);
          setLevel(data.reduce((a, b) => a + b, 0) / data.length / 128);
          setElapsed((Date.now() - rec.startedAt) / 1000);
          audioRef.current.frame = requestAnimationFrame(tick);
        };
        audioRef.current = { context };
        tick();
      } catch {
        /* the meter is a nicety */
      }
    } catch (error) {
      toast.error(captureErrorMessage(error, "voice"));
    }
  };

  useEffect(() => {
    if (recording && elapsed >= MAX_VOICE_SEC) stop(false);
  }, [recording, elapsed, stop]);

  // Stop the microphone if the form closes mid-recording
  useEffect(
    () => () => {
      cleanupMeter();
      recRef.current?.cancel();
    },
    []
  );

  if (!canRecordAudio()) return null;

  if (recording) {
    return (
      <div className={`flex items-center gap-2 rounded-xl border border-red-100 bg-red-50 px-3 h-10 ${className}`}>
        <span className="h-2.5 w-2.5 rounded-full bg-red-500 animate-pulse shrink-0" />
        <div className="flex items-end gap-[3px] h-5" aria-hidden>
          {[0.5, 0.8, 1, 0.7, 0.4].map((f, i) => (
            <span
              key={i}
              className="w-[3px] rounded-full bg-red-400 transition-all duration-75"
              style={{ height: `${Math.max(15, Math.min(100, level * f * 140))}%` }}
            />
          ))}
        </div>
        <span className="text-xs font-bold text-red-600 tabular-nums">{formatDuration(elapsed)}</span>
        <div className="flex-1" />
        <button type="button" onClick={() => stop(true)} className="p-1.5 rounded-lg text-red-400 hover:bg-white" aria-label="Discard voice note">
          <FiX className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => stop(false)}
          className="flex items-center gap-1 h-7 px-2.5 rounded-lg bg-red-500 text-white text-[11px] font-semibold hover:bg-red-600"
        >
          <FiSquare className="w-3 h-3" /> Done
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={start}
      className={`flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 h-10 text-xs font-semibold text-slate-600 hover:border-blue-200 hover:text-blue-600 disabled:opacity-40 ${className}`}
    >
      <FiMic className="w-4 h-4" /> {label}
    </button>
  );
};

export default VoiceNote;

const SpeechRecognitionImpl =
  typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

/**
 * Speech to text for a text box ("Type by voice"). Chrome, Edge and Safari
 * support it; the button is hidden elsewhere. `onText` gets each finished phrase.
 */
export const useDictation = (onText) => {
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  const stopDictation = useCallback(() => {
    recognitionRef.current?.stop();
  }, []);

  const startDictation = useCallback(() => {
    if (!SpeechRecognitionImpl) return;
    recognitionRef.current?.abort();
    const recognition = new SpeechRecognitionImpl();
    recognition.lang = navigator.language || "en-IN";
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        if (event.results[i].isFinal) onTextRef.current(event.results[i][0].transcript.trim());
      }
    };
    recognition.onerror = (event) => {
      if (event.error === "not-allowed") toast.error("Microphone access was blocked.");
      else if (event.error !== "no-speech" && event.error !== "aborted") toast.error("Voice typing stopped.");
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  }, []);

  useEffect(() => () => recognitionRef.current?.abort(), []);

  return { supported: Boolean(SpeechRecognitionImpl), listening, startDictation, stopDictation };
};
