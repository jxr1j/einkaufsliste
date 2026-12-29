import { useCallback, useEffect, useRef, useState } from 'react';

// Die Spracherkennung bringt der Browser mit. Je nach Handy läuft sie über Google oder Apple und braucht Internet.
interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionClass = new () => Recognition;

const Speech =
  typeof window === 'undefined'
    ? undefined
    : ((window as unknown as Record<string, RecognitionClass | undefined>).SpeechRecognition ??
      (window as unknown as Record<string, RecognitionClass | undefined>).webkitSpeechRecognition);

export const canDictate = Boolean(Speech);

const KEYBOARD = 'Nimm sonst das Mikrofon auf der Tastatur.';

function errorText(error: string): string | null {
  switch (error) {
    case 'aborted':
      return null;
    case 'no-speech':
      return 'Nichts gehört. Tippe nochmals auf das Mikrofon.';
    case 'not-allowed':
      return `Kein Zugriff auf das Mikrofon. Erlaube es in den Einstellungen des Browsers. ${KEYBOARD}`;
    case 'network':
      return `Diktieren braucht Internet. ${KEYBOARD}`;
    default:
      return `Diktieren klappt auf diesem Handy gerade nicht. ${KEYBOARD}`;
  }
}

interface Options {
  onText: (text: string) => void;
  onError: (message: string) => void;
}

/** Hört zu, bis man fertig ist: Nach jeder Sprechpause kommt der Text an, danach geht es weiter, bis es still bleibt. */
export function useDictation({ onText, onError }: Options) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const current = useRef<Recognition | null>(null);
  const handlers = useRef({ onText, onError });
  useEffect(() => {
    handlers.current = { onText, onError };
  });

  const start = useCallback(() => {
    if (!Speech || current.current) return;
    let heardBefore = false;

    const listen = () => {
      const recognition = new Speech();
      let text = '';
      let error = '';
      recognition.lang = 'de-CH';
      recognition.interimResults = true;
      // Dauerbetrieb liefert auf Android Wörter doppelt, darum nach jeder Pause neu starten.
      recognition.continuous = false;
      recognition.onresult = (e) => {
        text = Array.from(e.results, (r) => r[0].transcript).join(' ').trim();
        setInterim(text);
      };
      recognition.onerror = (e) => {
        error = e.error;
      };
      recognition.onend = () => {
        if (text) handlers.current.onText(text);
        if (current.current !== recognition && current.current !== null) return; // schon neu gestartet
        const stopped = current.current === null;
        setInterim('');
        if (text && !error && !stopped) {
          heardBefore = true;
          listen();
          return;
        }
        current.current = null;
        setListening(false);
        // Stille nach dem letzten Artikel heisst einfach: fertig.
        const message = error && !stopped && !(error === 'no-speech' && heardBefore) ? errorText(error) : null;
        if (message) handlers.current.onError(message);
      };
      current.current = recognition;
      try {
        recognition.start();
      } catch (err) {
        console.warn('Spracherkennung startet nicht', err);
        current.current = null;
        setListening(false);
        if (!heardBefore) handlers.current.onError(errorText('start')!);
      }
    };

    setListening(true);
    listen();
  }, []);

  /** Beendet das Zuhören. Was schon gesagt wurde, kommt noch an. */
  const stop = useCallback(() => {
    const recognition = current.current;
    current.current = null;
    setListening(false);
    recognition?.stop();
  }, []);

  useEffect(() => {
    const cancel = () => {
      const recognition = current.current;
      if (!recognition) return;
      recognition.onend = null;
      current.current = null;
      recognition.abort();
      setListening(false);
      setInterim('');
    };
    const onHide = () => document.hidden && cancel();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      cancel();
    };
  }, []);

  return { listening, interim, start, stop };
}
