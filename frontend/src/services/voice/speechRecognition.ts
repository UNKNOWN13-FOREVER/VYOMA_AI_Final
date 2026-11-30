import { LanguageCode } from "@/types";
import { getLanguageInfo } from "@/utils/constants";
import { SpeechToTextAdapter, SpeechToTextCallbacks } from "./types";

interface BrowserSpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionResultEventLike {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export class BrowserSpeechRecognitionAdapter implements SpeechToTextAdapter {
  readonly id = "browser-web-speech-stt";
  private recognition: BrowserSpeechRecognitionInstance | null = null;
  private isActive = false;
  private accumulatedFinal = "";

  isSupported(): boolean {
    return getSpeechRecognitionCtor() !== null;
  }

  start(language: LanguageCode, callbacks: SpeechToTextCallbacks): void {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      callbacks.onError(
        "Speech recognition is not supported in this browser. You can use the text input below."
      );
      return;
    }

    // Prevent overlapping speech sessions
    this.abort();

    const recognition = new Ctor();
    recognition.lang = getLanguageInfo(language).bcp47;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    this.accumulatedFinal = "";
    this.isActive = true;

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0]?.transcript || "";
        if (result.isFinal) {
          this.accumulatedFinal = `${this.accumulatedFinal} ${transcript}`.trim();
          callbacks.onFinalResult(this.accumulatedFinal);
        } else {
          interim += transcript;
        }
      }
      if (interim.trim()) {
        callbacks.onInterimResult(`${this.accumulatedFinal} ${interim}`.trim());
      }
    };

    recognition.onerror = (event) => {
      const code = event.error;
      if (code === "aborted") {
        return;
      }
      if (code === "not-allowed" || code === "service-not-allowed") {
        callbacks.onError(
          "Microphone access was denied. Enable microphone permission in your browser settings or type below."
        );
      } else if (code === "no-speech") {
        callbacks.onError("No speech detected. Tap the microphone and try speaking again.");
      } else {
        callbacks.onError(`Voice recognition error: ${code}`);
      }
    };

    recognition.onend = () => {
      this.isActive = false;
      callbacks.onEnd();
    };

    this.recognition = recognition;
    try {
      recognition.start();
    } catch (err) {
      this.isActive = false;
      callbacks.onError(
        err instanceof Error ? err.message : "Could not start microphone recognition."
      );
    }
  }

  stop(): void {
    if (this.recognition && this.isActive) {
      try {
        this.recognition.stop();
      } catch {
        // ignore stop errors
      }
    }
    this.isActive = false;
  }

  abort(): void {
    if (this.recognition) {
      try {
        this.recognition.onresult = null;
        this.recognition.onerror = null;
        this.recognition.onend = null;
        this.recognition.abort();
      } catch {
        // ignore abort errors
      }
    }
    this.recognition = null;
    this.isActive = false;
  }
}
