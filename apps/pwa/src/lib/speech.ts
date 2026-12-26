import { useCallback, useEffect, useRef, useState } from 'react';

/* Minimal typings for the Web Speech API (not in TypeScript's DOM lib). */
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onspeechend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type SRCtor = new () => SpeechRecognitionLike;

function getRecognition(): SRCtor | null {
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const speechSupport = {
  stt: typeof window !== 'undefined' && !!getRecognition(),
  tts: typeof window !== 'undefined' && 'speechSynthesis' in window,
};

const STT_ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone permission is blocked. Click the 🔒 icon in the address bar, allow the microphone, and try again.',
  'service-not-allowed': 'Microphone permission is blocked. Click the 🔒 icon in the address bar, allow the microphone, and try again.',
  'audio-capture': 'No microphone was found. Plug in or enable a microphone, or type your question.',
  network: "The browser's speech service could not be reached (it needs internet). Check your connection, try Google Chrome, or type your question.",
  'language-not-supported': 'Voice input for this language is not supported by your browser. Switch to English or type your question.',
  'no-speech': "I didn't hear anything. Tap the mic and speak a little louder, closer to the microphone.",
  aborted: '',
};

/**
 * Browser speech for the prototype.
 * Production plan: stream mic audio to the backend (Whisper) and play server TTS,
 * because browser Sinhala/Tamil support is limited (see plan.md → PWA limitations).
 */
export function useSpeech() {
  const [speaking, setSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [energy, setEnergy] = useState(0);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const keepAlive = useRef<number>();
  const safety = useRef<number>();

  const clearTimers = () => {
    window.clearInterval(keepAlive.current);
    window.clearTimeout(safety.current);
  };

  const stopSpeaking = useCallback(() => {
    clearTimers();
    if (speechSupport.tts) window.speechSynthesis.cancel();
    setSpeaking(false);
    setEnergy(0);
  }, []);

  const speak = useCallback((text: string, lang = 'en-US') => {
    if (!speechSupport.tts || !text) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    clearTimers();
    // Chrome/Edge drop an utterance queued in the same tick as cancel(), so wait a moment.
    window.setTimeout(() => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      u.rate = 1;
      u.pitch = 1.05;
      const voices = synth.getVoices();
      const voice =
        voices.find((v) => v.lang === lang && /female|zira|aria|jenny|samantha|google/i.test(v.name)) ??
        voices.find((v) => v.lang === lang) ??
        voices.find((v) => v.lang.startsWith(lang.slice(0, 2)));
      if (voice) u.voice = voice;
      else if (voices.length) {
        // no Sinhala/Tamil voice installed → speak with an English voice instead of staying silent
        u.lang = 'en-US';
        const en = voices.find((v) => v.lang === 'en-US' && /female|zira|aria|jenny|google/i.test(v.name)) ?? voices.find((v) => v.lang.startsWith('en'));
        if (en) u.voice = en;
      }
      const done = () => {
        clearTimers();
        setSpeaking(false);
        setEnergy(0);
      };
      u.onstart = () => setSpeaking(true);
      u.onend = done;
      u.onerror = done;
      u.onboundary = () => {
        setEnergy(1);
        window.setTimeout(() => setEnergy(0.3), 120);
      };
      setSpeaking(true);
      synth.speak(u);
      synth.resume();
      // Chrome stops long utterances after ~15 s unless nudged.
      keepAlive.current = window.setInterval(() => {
        if (!synth.speaking) return done();
        synth.pause();
        synth.resume();
      }, 10_000);
      // Never leave EVO stuck in "Speaking…" (e.g. no audio device, voice failed silently).
      safety.current = window.setTimeout(done, Math.max(6_000, text.length * 90));
    }, 80);
  }, []);

  const listen = useCallback(
    (lang = 'en-US') =>
      new Promise<string>((resolve, reject) => {
        const Ctor = getRecognition();
        if (!Ctor) return reject(new Error('Voice input is not supported in this browser. Use Google Chrome or Microsoft Edge, or type your question.'));
        stopSpeaking();
        recRef.current?.abort();
        const rec = new Ctor();
        recRef.current = rec;
        rec.lang = lang;
        rec.interimResults = true;
        rec.continuous = false;
        rec.maxAlternatives = 1;
        let finalText = '';
        let latest = '';
        let failed = false;
        rec.onresult = (e) => {
          let partial = '';
          for (let i = e.resultIndex; i < e.results.length; i++) {
            const r = e.results[i];
            if (r.isFinal) finalText += r[0].transcript;
            else partial += r[0].transcript;
          }
          latest = (finalText + partial).trim();
          setInterim(latest);
        };
        rec.onerror = (e) => {
          failed = true;
          setListening(false);
          setInterim('');
          const msg = STT_ERRORS[e.error] ?? `Voice input failed (${e.error}). Try again or type your question.`;
          if (msg) reject(new Error(msg));
          else resolve('');
        };
        rec.onend = () => {
          setListening(false);
          setInterim('');
          if (failed) return;
          // Use the interim text if the browser ended without marking it final.
          const text = (finalText || latest).trim();
          if (text) resolve(text);
          else reject(new Error(STT_ERRORS['no-speech']));
        };
        setInterim('');
        setListening(true);
        try {
          rec.start();
        } catch {
          setListening(false);
          reject(new Error('The microphone is busy. Wait a second and tap the mic again.'));
        }
      }),
    [stopSpeaking],
  );

  const stopListening = useCallback(() => recRef.current?.stop(), []);

  useEffect(() => {
    // voices load asynchronously in Chrome; touching getVoices() starts loading them
    if (speechSupport.tts) window.speechSynthesis.getVoices();
    return () => {
      recRef.current?.abort();
      clearTimers();
      if (speechSupport.tts) window.speechSynthesis.cancel();
    };
  }, []);

  return { speak, stopSpeaking, listen, stopListening, speaking, listening, interim, energy };
}
