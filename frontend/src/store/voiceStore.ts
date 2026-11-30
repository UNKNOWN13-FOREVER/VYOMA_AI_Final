import { create } from "zustand";
import { LanguageCode, LearningMode, VoiceState } from "@/types";

interface VoiceStoreState {
  state: VoiceState;
  language: LanguageCode;
  learningMode: LearningMode;
  conversationId: string | null;
  interimTranscript: string;
  finalTranscript: string;
  latestReply: string;
  errorMessage: string | null;
  audioLevel: number; // 0..1 from AnalyserNode or speech activity
  ttsPaused: boolean;

  setState: (state: VoiceState) => void;
  setLanguage: (lang: LanguageCode) => void;
  setLearningMode: (mode: LearningMode) => void;
  setConversationId: (id: string | null) => void;
  setInterimTranscript: (text: string) => void;
  setFinalTranscript: (text: string) => void;
  setLatestReply: (text: string) => void;
  setError: (msg: string | null) => void;
  setAudioLevel: (level: number) => void;
  setTtsPaused: (paused: boolean) => void;
  interrupt: () => void;
  resetSession: () => void;
}

export const useVoiceStore = create<VoiceStoreState>((set) => ({
  state: "IDLE",
  language: "en",
  learningMode: "EXPLAIN",
  conversationId: null,
  interimTranscript: "",
  finalTranscript: "",
  latestReply: "",
  errorMessage: null,
  audioLevel: 0,
  ttsPaused: false,

  setState: (state) => set({ state, errorMessage: state === "ERROR" ? undefined : null }),
  setLanguage: (language) => set({ language }),
  setLearningMode: (learningMode) => set({ learningMode }),
  setConversationId: (conversationId) => set({ conversationId }),
  setInterimTranscript: (interimTranscript) => set({ interimTranscript }),
  setFinalTranscript: (finalTranscript) => set({ finalTranscript }),
  setLatestReply: (latestReply) => set({ latestReply }),
  setError: (errorMessage) =>
    set({ state: errorMessage ? "ERROR" : "IDLE", errorMessage }),
  setAudioLevel: (audioLevel) => set({ audioLevel }),
  setTtsPaused: (ttsPaused) => set({ ttsPaused }),
  interrupt: () =>
    set({
      state: "INTERRUPTED",
      ttsPaused: false,
      audioLevel: 0,
    }),
  resetSession: () =>
    set({
      state: "IDLE",
      interimTranscript: "",
      finalTranscript: "",
      latestReply: "",
      errorMessage: null,
      audioLevel: 0,
      ttsPaused: false,
    }),
}));
