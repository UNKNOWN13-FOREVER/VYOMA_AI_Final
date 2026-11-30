import {
  DifficultyLevel,
  ExplanationDepth,
  LanguageCode,
  LearningMode,
  VoiceState,
} from "@/types";

export const LANGUAGES: Array<{
  code: LanguageCode;
  name: string;
  nativeName: string;
  bcp47: string;
}> = [
  { code: "en", name: "English", nativeName: "English", bcp47: "en-IN" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी", bcp47: "hi-IN" },
  { code: "gu", name: "Gujarati", nativeName: "ગુજરાતી", bcp47: "gu-IN" },
  { code: "bn", name: "Bengali", nativeName: "বাংলা", bcp47: "bn-IN" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்", bcp47: "ta-IN" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు", bcp47: "te-IN" },
];

export const LEARNING_MODES: Array<{
  id: LearningMode;
  label: string;
  shortDesc: string;
}> = [
  {
    id: "EXPLAIN",
    label: "Explain",
    shortDesc: "Foundations, real-life examples, terminology & summary",
  },
  {
    id: "STEP_BY_STEP",
    label: "Step-by-Step",
    shortDesc: "Structured problem solving, formulas & common mistakes",
  },
  {
    id: "STUDY_NOTES",
    label: "Study Notes",
    shortDesc: "Structured notes, tables, diagrams & memory tricks",
  },
  {
    id: "PRACTICE",
    label: "Practice",
    shortDesc: "MCQs, numericals & conceptual drills with feedback",
  },
  {
    id: "EXAM_PREP",
    label: "Exam Prep",
    shortDesc: "Formula sheets, mock quizzes & weak-topic revision",
  },
];

export const DEPTH_OPTIONS: Array<{ id: ExplanationDepth; label: string }> = [
  { id: "simple", label: "Beginner / Simple" },
  { id: "balanced", label: "Balanced" },
  { id: "deep", label: "Deep Mastery" },
];

export const DIFFICULTY_OPTIONS: Array<{ id: DifficultyLevel; label: string }> = [
  { id: "easy", label: "Easy" },
  { id: "medium", label: "Medium" },
  { id: "hard", label: "Hard" },
];

export const VOICE_STATE_META: Record<
  VoiceState,
  { label: string; guidance: string; badgeClass: string }
> = {
  IDLE: {
    label: "READY",
    guidance: "Tap the microphone and speak naturally in your chosen language.",
    badgeClass: "text-[#94A3B8] border-[#263248] bg-[#111827]",
  },
  LISTENING: {
    label: "LISTENING",
    guidance: "Listening closely... Speak clearly; pause or tap Stop when finished.",
    badgeClass: "text-[#38BDF8] border-[#38BDF8]/40 bg-[#38BDF8]/10",
  },
  TRANSCRIBING: {
    label: "TRANSCRIBING",
    guidance: "Finalizing your spoken question...",
    badgeClass: "text-[#A78BFA] border-[#A78BFA]/40 bg-[#A78BFA]/10",
  },
  THINKING: {
    label: "THINKING",
    guidance: "VYOMA is synthesizing a clear explanation for you...",
    badgeClass: "text-[#8B5CF6] border-[#8B5CF6]/40 bg-[#8B5CF6]/15",
  },
  SPEAKING: {
    label: "SPEAKING",
    guidance: "Speaking response. Tap Interrupt anytime to ask a follow-up.",
    badgeClass: "text-[#34D399] border-[#34D399]/40 bg-[#34D399]/10",
  },
  INTERRUPTED: {
    label: "INTERRUPTED",
    guidance: "Playback paused. Ready for your next question.",
    badgeClass: "text-[#FBBF24] border-[#FBBF24]/40 bg-[#FBBF24]/10",
  },
  ERROR: {
    label: "ATTENTION",
    guidance: "Voice input hit an issue. You can retry or type below.",
    badgeClass: "text-[#FB7185] border-[#FB7185]/40 bg-[#FB7185]/10",
  },
};

export function getLanguageInfo(code: LanguageCode) {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
}
