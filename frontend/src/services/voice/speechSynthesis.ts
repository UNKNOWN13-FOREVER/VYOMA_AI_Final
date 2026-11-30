import { LanguageCode } from "@/types";
import { getLanguageInfo } from "@/utils/constants";
import { TextToSpeechAdapter, TextToSpeechOptions, VoiceOption } from "./types";

/**
 * Clean markdown/LaTeX syntax into natural spoken phrasing while keeping punctuation intact
 * so SpeechSynthesis pauses naturally at sentences and clauses.
 */
export function prepareSpeechText(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, " Code block shown on screen. ")
    .replace(/\$\$([\s\S]*?)\$\$/g, " Equation: $1. ")
    .replace(/\$([^$]+)\$/g, " $1 ")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\|/g, ", ")
    .replace(/\n{2,}/g, ". ")
    .replace(/\n/g, ", ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function splitIntoSpeakableChunks(text: string, maxLen = 220): string[] {
  const sentences = text.match(/[^.!?।\n]+[.!?।]?/g) || [text];
  const chunks: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    const trimmed = sentence.trim();
    if (!trimmed) continue;
    if ((current + " " + trimmed).trim().length <= maxLen) {
      current = `${current} ${trimmed}`.trim();
    } else {
      if (current) chunks.push(current);
      current = trimmed;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export class BrowserSpeechSynthesisAdapter implements TextToSpeechAdapter {
  readonly id = "browser-web-speech-tts";
  private cancelled = false;

  isSupported(): boolean {
    return typeof window !== "undefined" && "speechSynthesis" in window;
  }

  getVoices(language?: LanguageCode): VoiceOption[] {
    if (!this.isSupported()) return [];
    const all = window.speechSynthesis.getVoices();
    const mapped = all.map((v) => ({
      name: v.name,
      lang: v.lang,
      localService: v.localService,
    }));
    if (!language) return mapped;
    const prefix = language.toLowerCase();
    const matching = mapped.filter((v) => v.lang.toLowerCase().startsWith(prefix));
    return matching.length > 0 ? matching : mapped;
  }

  speak(text: string, options: TextToSpeechOptions): void {
    if (!this.isSupported()) {
      options.onError?.("Speech synthesis is not supported in this browser.");
      return;
    }
    this.stop();
    this.cancelled = false;

    const cleanText = prepareSpeechText(text);
    if (!cleanText) {
      options.onEnd?.();
      return;
    }

    const chunks = splitIntoSpeakableChunks(cleanText);
    const bcp47 = getLanguageInfo(options.language).bcp47;
    const voices = window.speechSynthesis.getVoices();
    const matchedVoice =
      (options.voiceName && voices.find((v) => v.name === options.voiceName)) ||
      voices.find((v) => v.lang.toLowerCase() === bcp47.toLowerCase()) ||
      voices.find((v) =>
        v.lang.toLowerCase().startsWith(options.language.toLowerCase())
      ) ||
      null;

    let index = 0;
    let started = false;

    const speakNext = () => {
      if (this.cancelled) return;
      if (index >= chunks.length) {
        options.onEnd?.();
        return;
      }
      const utterance = new SpeechSynthesisUtterance(chunks[index]);
      utterance.lang = matchedVoice?.lang || bcp47;
      if (matchedVoice) utterance.voice = matchedVoice;
      utterance.rate = options.rate ?? 1.0;
      utterance.pitch = options.pitch ?? 1.0;

      utterance.onstart = () => {
        if (!started) {
          started = true;
          options.onStart?.();
        }
      };
      utterance.onpause = () => options.onPause?.();
      utterance.onresume = () => options.onResume?.();
      utterance.onerror = (ev) => {
        if (this.cancelled || ev.error === "interrupted" || ev.error === "canceled") {
          return;
        }
        options.onError?.(`Speech playback error: ${ev.error}`);
      };
      utterance.onend = () => {
        if (this.cancelled) return;
        index += 1;
        speakNext();
      };

      window.speechSynthesis.speak(utterance);
    };

    speakNext();
  }

  pause(): void {
    if (this.isSupported() && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
    }
  }

  resume(): void {
    if (this.isSupported() && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
  }

  stop(): void {
    this.cancelled = true;
    if (this.isSupported()) {
      window.speechSynthesis.cancel();
    }
  }
}
