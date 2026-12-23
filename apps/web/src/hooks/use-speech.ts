"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

interface RecognitionResult {
  readonly isFinal: boolean;
  readonly [index: number]: { transcript: string };
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { resultIndex: number; results: ArrayLike<RecognitionResult> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type RecognitionClass = new () => Recognition;

const recognitionClass = () => {
  const scope = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
};

const MESSAGES: Record<string, string> = {
  "not-allowed": "The microphone is blocked. Allow it in the browser's address bar and try again.",
  "service-not-allowed": "This browser does not allow speech recognition here.",
  "audio-capture": "No microphone was found.",
  network: "Speech recognition needs an internet connection.",
  "language-not-supported": "This browser cannot recognise this language.",
};

const never = () => () => {};

/** Speech to text and text to speech with what the browser has. */
export function useSpeech(locale: string, onWords: (words: string) => void) {
  const [listening, setListening] = useState(false);
  const [partial, setPartial] = useState("");
  const [error, setError] = useState("");
  const recognition = useRef<Recognition | null>(null);
  const wanted = useRef(false);
  const deliver = useRef(onWords);
  useEffect(() => { deliver.current = onWords; }, [onWords]);
  const canListen = useSyncExternalStore(never, () => Boolean(recognitionClass()), () => false);
  const canSpeak = useSyncExternalStore(never, () => "speechSynthesis" in window, () => false);

  const stop = useCallback(() => {
    wanted.current = false;
    recognition.current?.stop();
  }, []);
  const stopSpeaking = useCallback(() => window.speechSynthesis?.cancel(), []);

  const start = useCallback(() => {
    const Recognition = recognitionClass();
    if (!Recognition || wanted.current) return;
    window.speechSynthesis?.cancel();
    setError("");
    const session = new Recognition();
    session.lang = locale;
    session.continuous = true;
    session.interimResults = true;
    session.onresult = (event) => {
      let open = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const words = event.results[i][0].transcript;
        if (event.results[i].isFinal) deliver.current(words.trim());
        else open += words;
      }
      setPartial(open);
    };
    session.onerror = ({ error: code }) => {
      // Silence is normal while someone thinks.
      if (code === "no-speech" || code === "aborted") return;
      wanted.current = false;
      setError(MESSAGES[code] ?? "Speech recognition stopped. You can type instead.");
    };
    session.onend = () => {
      setPartial("");
      // Browsers end a session after a pause. Keep going until the person stops it.
      if (wanted.current) {
        try {
          session.start();
          return;
        } catch {
          wanted.current = false;
        }
      }
      setListening(false);
    };
    recognition.current = session;
    wanted.current = true;
    session.start();
    setListening(true);
  }, [locale]);

  const speak = useCallback((text: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = locale;
    const voice = window.speechSynthesis.getVoices().find((item) => item.lang.replace("_", "-") === locale) ?? window.speechSynthesis.getVoices().find((item) => item.lang.startsWith(locale.slice(0, 2)));
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
  }, [locale]);

  useEffect(() => () => {
    wanted.current = false;
    recognition.current?.abort();
    window.speechSynthesis?.cancel();
  }, []);

  return { canListen, canSpeak, listening, partial, error, start, stop, speak, stopSpeaking };
}
