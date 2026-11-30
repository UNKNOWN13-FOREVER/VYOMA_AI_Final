import { LanguageCode } from "@/types";

export interface SpeechToTextCallbacks {
  onInterimResult: (text: string) => void;
  onFinalResult: (text: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}

export interface SpeechToTextAdapter {
  readonly id: string;
  isSupported(): boolean;
  start(language: LanguageCode, callbacks: SpeechToTextCallbacks): void;
  stop(): void;
  abort(): void;
}

export interface VoiceOption {
  name: string;
  lang: string;
  localService: boolean;
}

export interface TextToSpeechOptions {
  language: LanguageCode;
  voiceName?: string | null;
  rate?: number;
  pitch?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onPause?: () => void;
  onResume?: () => void;
  onError?: (message: string) => void;
}

export interface TextToSpeechAdapter {
  readonly id: string;
  isSupported(): boolean;
  getVoices(language?: LanguageCode): VoiceOption[];
  speak(text: string, options: TextToSpeechOptions): void;
  pause(): void;
  resume(): void;
  stop(): void;
}
