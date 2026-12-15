import { useState, useRef, useCallback, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import apiClient from "../api/client";
import { browserLanguage, detectLanguage } from "../utils/detectLanguage";
import { startWavRecorder } from "../utils/wavRecorder";

const SpeechRecognitionImpl =
  typeof window !== "undefined"
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null;

const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

// Replies are read aloud, so strip markdown / reasoning tags first.
const toSpeakableText = (text = "") =>
  text
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/```[\s\S]*?```/g, " code block ")
    .replace(/[*_`#>~]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

// A long reply is spoken in pieces: the first sentence goes out alone so it starts playing
// quickly, and the rest are grouped into a few longer pieces that are prepared while it plays.
const MAX_SPEECH_CHUNK = 250;
const splitForSpeech = (text) => {
  // Split after . ! ? or the danda when followed by a space ("4.5" and "10.30" stay whole)
  const sentences = text
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length <= 1) return [text];
  const chunks = [sentences[0]];
  let current = "";
  for (const sentence of sentences.slice(1)) {
    if (current && current.length + sentence.length + 1 > MAX_SPEECH_CHUNK) {
      chunks.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current) chunks.push(current);
  return chunks;
};

// Plays one audio blob; resolves when it ends or is paused (stopSpeaking pauses it).
const playBlob = (blob, audioRef) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audioRef.current = audio;
    const finish = (err) => {
      URL.revokeObjectURL(url);
      if (audioRef.current === audio) audioRef.current = null;
      if (err) reject(err);
      else resolve();
    };
    audio.onended = () => finish();
    // Fires at the natural end too, so only treat it as a stop when playback didn't finish
    audio.onpause = () => {
      if (!audio.ended) finish();
    };
    audio.onerror = () => finish(new Error("audio"));
    audio.play().catch(finish);
  });

const MAX_HISTORY = 10;

const normLang = (lang = "") => lang.replace("_", "-").toLowerCase();

// Voices load asynchronously in some browsers; getVoices() may be empty at first.
const findVoice = (language) => {
  if (!canSpeak) return null;
  const voices = window.speechSynthesis.getVoices();
  const target = normLang(language);
  const base = target.split("-")[0];
  return (
    voices.find((v) => normLang(v.lang) === target) ||
    voices.find((v) => normLang(v.lang).split("-")[0] === base) ||
    null
  );
};

// Auto mode listens in the language you used last, remembered across visits
const LAST_LANGUAGE_KEY = "aiAssistantLastLang";
const loadLastLanguage = () => {
  try {
    const saved = localStorage.getItem(LAST_LANGUAGE_KEY);
    if (saved === "ml-IN" || saved === "en-IN") return saved;
  } catch {
    /* ignore */
  }
  return browserLanguage();
};
const saveLastLanguage = (lang) => {
  try {
    localStorage.setItem(LAST_LANGUAGE_KEY, lang);
  } catch {
    /* ignore */
  }
};

const makeError = (code, message = "") => ({ code, message });

const normaliseShort = (text = "") =>
  String(text)
    .toLowerCase()
    .replace(/[.,!?।]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// A greeting, thanks or goodbye and nothing else needs no lookup, so no "let me check" either.
// Same list as the server (services/aiAnswer.js), which skips the lookup for these.
const SMALL_TALK =
  /^(hi+|hello|hey|hai|good (morning|afternoon|evening|night)|thanks?( you)?( so much| a lot)?|thank u|thx|bye|bye bye|goodbye|see you|ഹായ്|ഹലോ|ഹെലോ|നന്ദി|താങ്ക്സ്|താങ്ക് യൂ|ബൈ|ഗുഡ് മോർണിംഗ്|ഗുഡ് ഈവനിംഗ്|ഗുഡ് നൈറ്റ്|ശുഭരാത്രി)$/;
const isSmallTalk = (text) => SMALL_TALK.test(normaliseShort(text));

// After one of these, conversation mode doesn't reopen the mic: the user is done.
const CONVERSATION_OVER =
  /^(ok )?(thanks?( you)?( so much| a lot)?|thank u|thx|bye|bye bye|goodbye|see you|that's all|thats all|nothing|no thanks|നന്ദി|താങ്ക്സ്|താങ്ക് യൂ|ബൈ|മതി|ഒന്നും വേണ്ട|ശുഭരാത്രി|ഗുഡ് നൈറ്റ്)$/;
const endsConversation = (text) => CONVERSATION_OVER.test(normaliseShort(text));

// Said straight away while the answer is being looked up, so there's no silent wait.
// Malayalam ones are server voices, prepared once and reused; English uses the browser voice.
const ACK_PHRASES = {
  ml: ["ഒന്ന് നോക്കട്ടെ.", "ശരി, നോക്കാം.", "ഒരു സെക്കൻഡ്."],
  en: ["Let me check.", "One moment.", "Sure, checking."],
};
// A reply that arrives sooner than this needs no acknowledgement
const ACK_DELAY_MS = 500;

// Spoken questions are recorded and written down by Gemini on the server (much better with
// Malayalam mixed with English, and with names) than the browser's own recognition.
const TRANSCRIBE_TIMEOUT_MS = 8000;
const TRANSCRIBE_MAX_FAILURES = 3; // in a row, then the browser's text only for this visit
// Waiting longer than this for the recorder (e.g. a permission prompt) starts listening without it
const RECORDER_START_MS = 2000;

/** Starts the recorder, or gives null if it fails or takes too long (then it's released). */
const startRecorderWithin = (ms) =>
  new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      settled = true;
      resolve(null);
    }, ms);
    startWavRecorder().then(
      (recorder) => {
        if (settled) {
          recorder.cancel(); // too late: don't leave the mic on
          return;
        }
        settled = true;
        clearTimeout(timer);
        resolve(recorder);
      },
      () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(null);
      },
    );
  });

// Spoken or typed answers to "shall I go ahead?" (same word lists as the server)
const YES_WORDS = new Set(["yes","yeah","yep","yup","sure","ok","okay","confirm","confirmed","proceed","correct","absolutely","definitely","right","അതെ","ശരി","ഓക്കെ","ഓകെ","ഒക്കെ","ചെയ്യൂ","ചെയ്തോളൂ","ചെയ്തോ","ചെയ്യ്","ചെയ്യു","കൺഫേം","കൺഫേമ്","ആകട്ടെ","മതി","ഉവ്വ്"]);
const NO_WORDS = new Set(["no","nope","nah","cancel","stop","don't","dont","never","വേണ്ട","വേണ്ടാ","ഇല്ല","നിർത്ത്","നിർത്തൂ","ക്യാൻസൽ","കാൻസൽ"]);
const FILLER_WORDS = new Set(["please","it","that","this","the","meeting","now","thanks","thank","you","and","then","just","mind","forget","leave","schedule","book","send","invite","invites","go","ahead","do","is","thats","that's","ഒന്ന്","ഇപ്പോൾ","ദയവായി","പ്ലീസ്","മീറ്റിംഗ്","ആണ്"]);

/**
 * Is this a plain "yes" or "no" to "shall I go ahead?" ... and nothing more?
 * "ok make it 6" and "yes but add Priya" are changes, not answers, so they return null.
 * "No" wins if both appear.
 */
const plainAnswer = (text = "") => {
  const lower = String(text).toLowerCase();
  const tokens = lower.split(/[\s.,!?;:"()]+/).filter(Boolean);
  if (!tokens.length || tokens.length > 8) return null;
  const known = (t) => YES_WORDS.has(t) || NO_WORDS.has(t) || FILLER_WORDS.has(t);
  if (!tokens.every(known)) return null;
  if (tokens.some((t) => NO_WORDS.has(t))) return "no";
  if (tokens.some((t) => YES_WORDS.has(t)) || lower.includes("go ahead") || lower.includes("do it")) {
    return "yes";
  }
  return null;
};

/**
 * Voice assistant state machine: idle -> listening -> thinking -> speaking -> idle.
 * STT/TTS use the browser's speech APIs (free, with a server voice fallback);
 * the LLM goes through POST /ai/chat.
 *
 * `language` is "auto" | "en-IN" | "ml-IN". Browsers can't detect the spoken
 * language, so in auto mode the mic listens in the language of the user's last
 * message (typed or spoken) and replies are spoken in the language they're written in.
 *
 * `error` is { code, message } | null. Codes: mic-blocked, no-mic, no-speech,
 * stt-network, busy, rate-limited, network, failed, tts-failed, action-failed.
 *
 * Actions (clock in, leave request...) are never run by the assistant itself: the server
 * returns a `pendingAction` and nothing happens until the user confirms it here (button,
 * or a spoken/typed "yes"), which calls the confirm endpoint.
 */
export const useVoiceAssistant = ({
  model,
  language = "auto",
  onActions,
  ttsVoice,
  // Conversation mode: after a spoken question, reopen the mic once the answer is done
  keepListening = false,
} = {}) => {
  const [status, setStatus] = useState("idle");
  const [messages, setMessages] = useState([]);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState(null);
  const [voiceReplies, setVoiceReplies] = useState(true);
  const [lastReply, setLastReply] = useState("");
  const [detectedLanguage, setDetectedLanguage] = useState(loadLastLanguage);
  const [pendingAction, setPendingAction] = useState(null);
  const [actionResult, setActionResult] = useState(null);
  const queryClient = useQueryClient();

  const recognitionRef = useRef(null);
  const messagesRef = useRef([]);
  const requestIdRef = useRef(0);
  const voiceRepliesRef = useRef(voiceReplies);
  const finalTranscriptRef = useRef("");
  const lastUserTextRef = useRef("");
  const onActionsRef = useRef(onActions);
  onActionsRef.current = onActions;
  const ttsVoiceRef = useRef(ttsVoice);
  ttsVoiceRef.current = ttsVoice;
  const languageRef = useRef(language);
  const detectedLanguageRef = useRef(detectedLanguage);
  const audioRef = useRef(null);
  const speakIdRef = useRef(0);
  const pendingRef = useRef(null);
  const requestInFlightRef = useRef(0); // id of the model request being worked on, 0 when none
  const lastLangRef = useRef(detectedLanguage);
  const armListenRef = useRef(false);
  const confirmRef = useRef(null);
  const cancelRef = useRef(null);
  const keepListeningRef = useRef(keepListening);
  keepListeningRef.current = keepListening;
  // The "let me check" acknowledgement
  const ackAudioRef = useRef(null); // its audio while it plays
  const ackClipsRef = useRef(new Map()); // `${voice}|${text}` -> audio Blob, prepared in advance
  const ackTimerRef = useRef(null);
  const ackDoneRef = useRef(Promise.resolve()); // settles when the acknowledgement has finished
  const ackCountRef = useRef(0);
  const transcribeFailuresRef = useRef(0); // in a row
  const listenSessionRef = useRef(0); // the latest startListening call

  pendingRef.current = pendingAction;
  languageRef.current = language;
  detectedLanguageRef.current = detectedLanguage;
  voiceRepliesRef.current = voiceReplies;
  messagesRef.current = messages;

  const sttSupported = Boolean(SpeechRecognitionImpl);
  const activeLanguage = language === "auto" ? detectedLanguage : language;

  const listenLanguage = () =>
    languageRef.current === "auto"
      ? detectedLanguageRef.current
      : languageRef.current;

  const stopAck = useCallback(() => {
    clearTimeout(ackTimerRef.current);
    ackTimerRef.current = null;
    if (ackAudioRef.current) {
      ackAudioRef.current.pause();
      ackAudioRef.current = null;
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    speakIdRef.current++;
    stopAck();
    if (canSpeak) window.speechSynthesis.cancel();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setStatus((s) => (s === "speaking" ? "idle" : s));
  }, [stopAck]);

  // Prepare the Malayalam acknowledgements in the chosen voice, once, so they play instantly.
  // Called when the mic opens: the user is still talking while these load.
  const prepareAcks = useCallback(async () => {
    const voice = ttsVoiceRef.current;
    for (const text of ACK_PHRASES.ml) {
      const key = `${voice || ""}|${text}`;
      if (ackClipsRef.current.has(key)) continue;
      ackClipsRef.current.set(key, null); // being fetched
      try {
        const { data } = await apiClient.post(
          "/ai/tts",
          { text, language: "ml-IN", voice },
          { responseType: "blob" },
        );
        ackClipsRef.current.set(key, data);
      } catch {
        ackClipsRef.current.delete(key); // optional: try again next time
      }
    }
  }, []);

  // Say "let me check" in the reply's language. Skipped when its audio isn't ready yet.
  const playAck = useCallback((lang) => {
    const ml = lang.startsWith("ml");
    const phrases = ml ? ACK_PHRASES.ml : ACK_PHRASES.en;
    const text = phrases[ackCountRef.current++ % phrases.length];
    if (ml) {
      const clip = ackClipsRef.current.get(`${ttsVoiceRef.current || ""}|${text}`);
      if (!clip) return;
      ackDoneRef.current = playBlob(clip, ackAudioRef).catch(() => {});
      return;
    }
    const voice = findVoice(lang);
    if (!canSpeak || !voice) return;
    ackDoneRef.current = new Promise((resolve) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      utterance.voice = voice;
      utterance.onend = resolve;
      utterance.onerror = resolve;
      window.speechSynthesis.speak(utterance);
    });
  }, []);

  // Fallback for languages the browser has no voice for: server-generated audio.
  const speakWithServer = useCallback(async (text, lang, voiceOverride) => {
    const speakId = ++speakIdRef.current;
    setStatus("speaking");
    const voice = voiceOverride || ttsVoiceRef.current;
    const chunks = splitForSpeech(text);

    // Audio for the pieces is requested a little ahead of playback, never all at once
    // (the speech service limits bursts of requests).
    const requests = [];
    const prepare = (i) => {
      if (i >= chunks.length || requests[i]) return;
      requests[i] = apiClient
        .post("/ai/tts", { text: chunks[i], language: lang, voice }, { responseType: "blob" })
        .then((res) => res.data);
      requests[i].catch(() => {}); // handled where it is played
    };
    prepare(0);
    prepare(1);

    // A "let me check" that is still playing finishes first (the pieces keep loading meanwhile)
    await ackDoneRef.current;
    if (speakId !== speakIdRef.current) return;

    let played = 0;
    for (let i = 0; i < chunks.length; i++) {
      let blob;
      try {
        blob = await requests[i];
      } catch {
        if (speakId !== speakIdRef.current) return;
        prepare(i + 1);
        prepare(i + 2);
        continue; // skip a piece that failed and carry on with the rest
      }
      if (speakId !== speakIdRef.current) return;
      prepare(i + 1);
      prepare(i + 2);
      try {
        await playBlob(blob, audioRef);
        played++;
      } catch {
        if (speakId !== speakIdRef.current) return;
      }
      if (speakId !== speakIdRef.current) return;
    }

    if (speakId !== speakIdRef.current) return;
    if (!played) setError(makeError("tts-failed"));
    setStatus("idle");
  }, []);

  const speak = useCallback(
    (text, lang) => {
      speakIdRef.current++;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      const speakable = toSpeakableText(text);
      if (!speakable) {
        setStatus("idle");
        return;
      }
      // Replies containing Malayalam are voiced by the server: they usually mix in English
      // names and titles ("ASIANIC DIGITAL STORE"), which a browser Malayalam voice reads
      // wrongly. The server reads each part with a voice that speaks that script.
      const hasMalayalam = /[ഀ-ൿ]/.test(speakable);
      const voice = findVoice(lang);
      // Without a browser voice for this language it would be read badly (or not at all)
      if (hasMalayalam || (!voice && !lang.startsWith("en")) || !canSpeak) {
        speakWithServer(speakable, hasMalayalam ? "ml-IN" : lang);
        return;
      }
      const speakId = speakIdRef.current;
      // A "let me check" that is still playing finishes first
      ackDoneRef.current.then(() => {
        if (speakId !== speakIdRef.current) return;
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(speakable);
        utterance.lang = lang;
        if (voice) utterance.voice = voice;
        utterance.rate = 1;
        utterance.onstart = () => setStatus("speaking");
        utterance.onend = () => setStatus("idle");
        utterance.onerror = () => setStatus("idle");
        window.speechSynthesis.speak(utterance);
      });
    },
    [speakWithServer],
  );

  // Gemini writes down a recorded question on the server. Returns "" when it can't, and the
  // browser's own text is used instead. After a few failures in a row (no key set up, service
  // down) recording stops for the rest of the visit, so it doesn't keep adding a wait.
  const transcribeRecording = useCallback(async (audioPromise) => {
    try {
      const clip = await audioPromise;
      if (!clip) return "";
      const { data } = await apiClient.post(
        "/ai/transcribe",
        { audio: clip.base64, mimeType: "audio/wav", language: listenLanguage() },
        { timeout: TRANSCRIBE_TIMEOUT_MS },
      );
      transcribeFailuresRef.current = 0;
      return String(data?.data?.text || "").trim();
    } catch {
      transcribeFailuresRef.current++;
      return "";
    }
  }, []); // listenLanguage only reads refs

  const sendMessage = useCallback(
    // `audio`: a promise of the recording of a spoken question ({ base64 } or null). Gemini
    // writes it down on the server, and that text replaces the browser's (`text`) when it works.
    async (text, { viaVoice = false, audio = null } = {}) => {
      let content = (text || "").trim();
      if (!content) return;

      // A "yes"/"no" while an action is waiting answers it directly (no model call)
      if (pendingRef.current) {
        const answer = plainAnswer(content);
        const lang = detectLanguage(content);
        if (lang) lastLangRef.current = lang;
        if (answer === "yes") {
          // A change request is still being worked out: the card on screen is about to be
          // replaced, so a "yes" now must not run the old one. Ask again once it appears.
          if (requestInFlightRef.current) return;
          confirmRef.current?.();
          return;
        }
        if (answer === "no") {
          cancelRef.current?.();
          return;
        }
      }

      stopSpeaking();
      setActionResult(null);
      setError(null);
      setLastReply("");

      // Auto mode: remember the language so the mic listens in it next time. Taken from what
      // the browser heard, in the language it listened in: Gemini's text writes names in English
      // letters, which could make Malayalam look like English.
      const detected = detectLanguage(content);
      if (detected) {
        setDetectedLanguage(detected);
        saveLastLanguage(detected);
        lastLangRef.current = detected;
      }

      const requestId = ++requestIdRef.current;
      setStatus("thinking");
      requestInFlightRef.current = requestId;

      // Spoken question: say "let me check" if the answer takes more than a moment
      if (viaVoice && voiceRepliesRef.current && !isSmallTalk(content)) {
        const ackLang = detected || listenLanguage();
        ackTimerRef.current = setTimeout(() => {
          ackTimerRef.current = null;
          if (requestId === requestIdRef.current) playAck(ackLang);
        }, ACK_DELAY_MS);
      }

      // Spoken question: let Gemini write down the recording (the browser's text stays on
      // screen meanwhile, and is used if this doesn't work)
      if (audio) {
        const heard = await transcribeRecording(audio);
        if (requestId !== requestIdRef.current) {
          // Cleared or replaced meanwhile: this question is dropped
          if (requestInFlightRef.current === requestId) requestInFlightRef.current = 0;
          return;
        }
        if (heard) content = heard;
      }

      setTranscript("");
      lastUserTextRef.current = content;
      const history = messagesRef.current.slice(-MAX_HISTORY);
      const userMessage = { role: "user", content };
      setMessages((prev) => [...prev, userMessage]);

      try {
        // The server builds the system prompt, runs data tools as this user, and
        // may return UI actions (e.g. open a page).
        const { data } = await apiClient
          .post("/ai/agent", {
            messages: [...history, userMessage],
            language: languageRef.current,
            ...(model ? { model } : {}),
          })
          .finally(() => clearTimeout(ackTimerRef.current));

        // Ignore stale responses (user cleared chat or sent something newer)
        if (requestId !== requestIdRef.current) return;

        if (!data?.success) throw new Error(data?.message || "AI request failed");

        const reply = (data.data?.response || "")
          .replace(/<think>[\s\S]*?<\/think>/gi, "")
          .trim();
        if (!reply) throw new Error("The assistant returned an empty reply.");

        setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
        setLastReply(reply);
        const actions = data.data?.actions || [];
        if (actions.length) onActionsRef.current?.(actions);
        const proposed = data.data?.pendingAction;
        // The card always mirrors the server: a new one replaces the old, none means the old
        // one is no longer waiting (the server drops it when the conversation moves on).
        setPendingAction(proposed || null);
        // The action already ran (the user said "...and confirm it" in the same command)
        const ran = data.data?.actionResult;
        if (ran) {
          setActionResult(ran);
          if (ran.ok) queryClient.invalidateQueries();
          else setError(makeError("action-failed", ran.message));
        }
        // The assistant asked a question and the user is talking to it: open the mic for the
        // answer once it has finished speaking, so a whole request is one conversation.
        // In conversation mode the mic reopens after every spoken question, unless the user
        // was wrapping up ("thanks", "bye", "മതി").
        armListenRef.current =
          viaVoice &&
          (Boolean(data.data?.expectsReply) ||
            (keepListeningRef.current && !endsConversation(content)));
        if (voiceRepliesRef.current) {
          speak(reply, detectLanguage(reply) || listenLanguage());
        } else {
          setStatus("idle");
        }
      } catch (err) {
        if (requestId !== requestIdRef.current) return;
        // Drop the unanswered message so a retry doesn't duplicate it in the history
        setMessages((prev) =>
          prev[prev.length - 1] === userMessage ? prev.slice(0, -1) : prev,
        );
        const httpStatus = err?.response?.status;
        const serverCode = err?.response?.data?.code;
        if (serverCode === "rate_limited" || serverCode === "daily_limit") {
          setError(makeError("rate-limited", err.response.data.message));
        } else if (httpStatus === 429) {
          setError(makeError("busy"));
        } else if (!err?.response) {
          setError(makeError("network"));
        } else {
          setError(
            makeError("failed", err.response?.data?.message || err.message),
          );
        }
        setStatus("idle");
      } finally {
        if (requestInFlightRef.current === requestId) requestInFlightRef.current = 0;
      }
    },
    [model, playAck, queryClient, speak, stopSpeaking, transcribeRecording],
  );

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
  }, []);

  // `auto` = the assistant just asked something and reopened the mic itself
  const startListening = useCallback(async (options = {}) => {
    const auto = options.auto === true;
    if (!SpeechRecognitionImpl) {
      setError(makeError("unsupported"));
      return;
    }

    const session = ++listenSessionRef.current;
    stopSpeaking();
    setError(null);
    // The last question is sent before its mic has fully closed: make sure it has
    recognitionRef.current?.abort();
    finalTranscriptRef.current = "";
    setTranscript("");
    if (voiceRepliesRef.current) prepareAcks();

    // Record the question too, so Gemini can write it down. Started first, so the first word
    // isn't cut off; the "listening" cue shows once both are ready.
    const recorder =
      transcribeFailuresRef.current < TRANSCRIBE_MAX_FAILURES
        ? await startRecorderWithin(RECORDER_START_MS)
        : null;
    if (session !== listenSessionRef.current) {
      recorder?.cancel(); // tapped again or left meanwhile
      return;
    }
    // Hands the recording to sendMessage (stop) or throws it away (cancel)
    const takeAudio = () => (recorder ? Promise.resolve(recorder.stop()) : null);
    const dropAudio = () => recorder?.cancel();

    const recognition = new SpeechRecognitionImpl();
    recognition.lang = listenLanguage();
    recognition.interimResults = true;
    recognition.continuous = false;
    // Set once the question has been sent: the mic is still closing, nothing more to do
    let sent = false;

    recognition.onstart = () => setStatus("listening");
    recognition.onresult = (event) => {
      let interim = "";
      let gotFinal = false;
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalTranscriptRef.current += result[0].transcript;
          gotFinal = true;
        } else {
          interim += result[0].transcript;
        }
      }
      setTranscript(finalTranscriptRef.current + interim);
      // One sentence per session (not continuous): send it now rather than when the mic closes
      const finalText = finalTranscriptRef.current.trim();
      if (gotFinal && finalText && !sent) {
        sent = true;
        sendMessage(finalText, { viaVoice: true, audio: takeAudio() });
      }
    };
    recognition.onerror = (event) => {
      if (sent) return;
      dropAudio();
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setError(makeError("mic-blocked"));
      } else if (event.error === "audio-capture") {
        // Some phones can't record and recognise at the same time: stop recording this visit
        if (recorder) transcribeFailuresRef.current = TRANSCRIBE_MAX_FAILURES;
        setError(makeError("no-mic"));
      } else if (event.error === "no-speech") {
        // If the mic reopened by itself and nobody answered, just stop quietly
        if (!auto) setError(makeError("no-speech"));
      } else if (event.error === "network") {
        setError(makeError("stt-network"));
      } else if (event.error !== "aborted") {
        setError(makeError("failed", `Voice input error: ${event.error}`));
      }
      setStatus("idle");
    };
    recognition.onend = () => {
      if (recognitionRef.current === recognition) recognitionRef.current = null;
      if (sent) return;
      const finalText = finalTranscriptRef.current.trim();
      if (finalText) {
        sent = true;
        sendMessage(finalText, { viaVoice: true, audio: takeAudio() });
      } else {
        dropAudio();
        setTranscript("");
        setStatus((s) => (s === "listening" ? "idle" : s));
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      dropAudio();
      setStatus("idle");
    }
  }, [prepareAcks, sendMessage, stopSpeaking]);

  const toggleListening = useCallback(() => {
    if (status === "listening") stopListening();
    else startListening();
  }, [startListening, status, stopListening]);

  const finishAction = useCallback(
    (message, ok) => {
      setActionResult({ ok, message });
      setLastReply(message);
      if (ok) queryClient.invalidateQueries(); // tasks, attendance, leave... may have changed
      else setError(makeError("action-failed", message));
      if (voiceRepliesRef.current && message) {
        speak(message, detectLanguage(message) || lastLangRef.current);
      } else {
        setStatus("idle");
      }
    },
    [queryClient, speak],
  );

  const confirmPending = useCallback(async () => {
    const pending = pendingRef.current;
    if (!pending) return;
    stopSpeaking();
    armListenRef.current = false;
    setPendingAction(null);
    setError(null);
    setStatus("thinking");
    try {
      const { data } = await apiClient.post(`/ai/actions/${pending.id}/confirm`, {
        language: lastLangRef.current,
      });
      finishAction(data.message, true);
    } catch (err) {
      finishAction(
        err?.response?.data?.message || "That didn't go through, so nothing was changed.",
        false,
      );
    }
  }, [finishAction, stopSpeaking]);

  const cancelPending = useCallback(async () => {
    const pending = pendingRef.current;
    if (!pending) return;
    stopSpeaking();
    armListenRef.current = false;
    setPendingAction(null);
    try {
      const { data } = await apiClient.post(`/ai/actions/${pending.id}/cancel`, {
        language: lastLangRef.current,
      });
      setLastReply(data.message || "");
      if (voiceRepliesRef.current && data.message) {
        speak(data.message, detectLanguage(data.message) || lastLangRef.current);
      } else {
        setStatus("idle");
      }
    } catch {
      setStatus("idle");
    }
  }, [speak, stopSpeaking]);

  confirmRef.current = confirmPending;
  cancelRef.current = cancelPending;

  // The "done" banner fades away on its own
  useEffect(() => {
    if (!actionResult) return undefined;
    const t = setTimeout(() => setActionResult(null), 7000);
    return () => clearTimeout(t);
  }, [actionResult]);

  // The pending action expires on the server; drop it here at the same time
  useEffect(() => {
    if (!pendingAction?.expiresAt) return undefined;
    const ms = new Date(pendingAction.expiresAt).getTime() - Date.now();
    const t = setTimeout(() => setPendingAction(null), Math.max(ms, 0));
    return () => clearTimeout(t);
  }, [pendingAction]);

  // After the assistant asks "shall I?" out loud, listen for the spoken answer once
  useEffect(() => {
    if (status === "idle" && armListenRef.current && SpeechRecognitionImpl) {
      armListenRef.current = false;
      startListening({ auto: true });
    }
  }, [status, startListening]);

  /** Re-send the last message after an AI/network error. */
  const retry = useCallback(() => {
    if (lastUserTextRef.current) sendMessage(lastUserTextRef.current);
  }, [sendMessage]);

  const dismissError = useCallback(() => setError(null), []);

  const clearChat = useCallback(() => {
    requestIdRef.current++;
    recognitionRef.current?.abort();
    stopSpeaking();
    lastUserTextRef.current = "";
    setMessages([]);
    setTranscript("");
    setLastReply("");
    setError(null);
    setPendingAction(null);
    setActionResult(null);
    armListenRef.current = false;
    setStatus("idle");
  }, [stopSpeaking]);

  /** Say a short sample sentence in the given server voice (used by the voice picker). */
  const previewVoice = useCallback(
    (voice) => {
      stopSpeaking();
      speakWithServer(
        "ഇന്ന് പെൻഡിങ് ടാസ്ക് ഒന്നും ഇല്ല കേട്ടോ. പക്ഷേ ഒരു മീറ്റിംഗ് ഉണ്ട്.",
        "ml-IN",
        voice,
      );
    },
    [speakWithServer, stopSpeaking],
  );

  const toggleVoiceReplies = useCallback(() => {
    setVoiceReplies((prev) => {
      if (prev) stopSpeaking();
      return !prev;
    });
  }, [stopSpeaking]);

  // Stop mic/speech when leaving the dashboard
  useEffect(
    () => () => {
      listenSessionRef.current++; // a recorder still starting is released
      recognitionRef.current?.abort();
      speakIdRef.current++;
      clearTimeout(ackTimerRef.current);
      ackAudioRef.current?.pause();
      if (canSpeak) window.speechSynthesis.cancel();
      audioRef.current?.pause();
    },
    [],
  );

  return {
    status,
    messages,
    transcript,
    error,
    lastReply,
    pendingAction,
    actionResult,
    confirmPending,
    cancelPending,
    activeLanguage,
    voiceReplies,
    sttSupported,
    sendMessage,
    toggleListening,
    stopSpeaking,
    retry,
    dismissError,
    clearChat,
    toggleVoiceReplies,
    previewVoice,
  };
};
