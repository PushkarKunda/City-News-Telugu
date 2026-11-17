// hooks/useArticleSpeech.ts
//
// Small wrapper around expo-speech for the "Listen" action in the article
// reader. It handles language detection (Telugu vs English), long-text
// chunking (Android has a platform-dependent max input length), and keeps the
// UI state in sync when playback finishes or fails.
//
// expo-speech ships a native module. Loading it lazily means an older dev
// build (or a binary built before expo-speech was installed) can still open
// the reader; the first Listen tap then shows a clear "rebuild the app"
// message instead of crashing the whole route at import time.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

type SpeechModule = typeof import('expo-speech');

// Metro's `require` evaluates the module factory (and its native module
// lookup) at call time, so a try/catch here keeps an old binary from crashing
// when the reader route is loaded.
let cachedSpeech: SpeechModule | null | undefined;

const loadSpeech = (): SpeechModule | null => {
  if (cachedSpeech === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      cachedSpeech = require('expo-speech') as SpeechModule;
    } catch {
      cachedSpeech = null;
    }
  }
  return cachedSpeech;
};

const TELUGU_RANGE = /[\u0C00-\u0C7F]/;
const MAX_CHUNK = 3200;

const isTelugu = (text: string) => TELUGU_RANGE.test(text);

/** Split text on sentence boundaries so each chunk stays under the platform limit. */
const chunkText = (text: string): string[] => {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  if (normalized.length <= MAX_CHUNK) return [normalized];

  const sentences = normalized.split(/(?<=[.!?।])\s+/);
  const chunks: string[] = [];
  let current = '';

  for (const sentence of sentences) {
    if (!sentence) continue;
    if ((current + ' ' + sentence).trim().length <= MAX_CHUNK) {
      current = (current + ' ' + sentence).trim();
      continue;
    }
    if (current) chunks.push(current);
    // A single sentence longer than the limit: hard-split it.
    if (sentence.length > MAX_CHUNK) {
      for (let i = 0; i < sentence.length; i += MAX_CHUNK) {
        chunks.push(sentence.slice(i, i + MAX_CHUNK));
      }
      current = '';
    } else {
      current = sentence;
    }
  }
  if (current) chunks.push(current);
  return chunks;
};

export function useArticleSpeech() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [rate, setRate] = useState(0.95);
  const [lastError, setLastError] = useState<string | null>(null);
  const runIdRef = useRef(0);
  const mountedRef = useRef(true);

  const stop = useCallback(async () => {
    runIdRef.current += 1;
    try {
      const Speech = loadSpeech();
      await Speech?.stop();
    } catch {}
    if (mountedRef.current) setIsSpeaking(false);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      try {
        void loadSpeech()?.stop().catch(() => {});
      } catch {}
    };
  }, []);

  const speak = useCallback(
    async (text: string) => {
      const content = text?.trim();
      if (!content) return;

      await stop();
      const runId = runIdRef.current;
      const chunks = chunkText(content);
      if (!chunks.length) return;

      const Speech = loadSpeech();
      if (!Speech) {
        if (mountedRef.current) {
          setIsSpeaking(false);
          setLastError(
            'Listen is not available in this app build. Rebuild the app or open it in Expo Go to enable text-to-speech.'
          );
        }
        return;
      }

      setLastError(null);
      setIsSpeaking(true);

      const language = isTelugu(content) ? 'te-IN' : 'en-IN';

      // Some Android devices have no Telugu TTS engine installed. Don't block
      // playback; report a helpful error if the engine fails.
      if (Platform.OS === 'android') {
        try {
          const voices = await Speech.getAvailableVoicesAsync();
          const hasTelugu = voices.some((voice) =>
            String(voice.language || '').toLowerCase().startsWith('te')
          );
          if (!hasTelugu && isTelugu(content)) {
            setLastError('No Telugu voice found on this device. Install a Telugu text-to-speech voice in Android settings.');
          }
        } catch {}
      }

      const speakChunk = (index: number) => {
        if (runId !== runIdRef.current || index >= chunks.length) {
          if (mountedRef.current) setIsSpeaking(false);
          return;
        }
        try {
          Speech.speak(chunks[index], {
            language,
            rate,
            pitch: 1.0,
            onDone: () => {
              if (runId !== runIdRef.current) return;
              speakChunk(index + 1);
            },
            onStopped: () => {
              if (runId === runIdRef.current && mountedRef.current) setIsSpeaking(false);
            },
            onError: () => {
              if (runId === runIdRef.current && mountedRef.current) {
                setIsSpeaking(false);
                setLastError('Could not play this article. Check your device text-to-speech settings.');
              }
            },
          });
        } catch {
          if (mountedRef.current) {
            setIsSpeaking(false);
            setLastError('Could not play this article. Check your device text-to-speech settings.');
          }
        }
      };

      speakChunk(0);
    },
    [rate, stop]
  );

  const toggle = useCallback(
    async (text: string) => {
      if (isSpeaking) {
        await stop();
      } else {
        await speak(text);
      }
    },
    [isSpeaking, speak, stop]
  );

  return { isSpeaking, rate, setRate, lastError, speak, stop, toggle };
}
