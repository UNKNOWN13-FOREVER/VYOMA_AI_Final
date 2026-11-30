export type LanguageCode = "en" | "hi" | "gu" | "bn" | "ta" | "te";

export type LearningMode =
  | "EXPLAIN"
  | "STEP_BY_STEP"
  | "STUDY_NOTES"
  | "PRACTICE"
  | "EXAM_PREP";

export type ExplanationDepth = "simple" | "balanced" | "deep";
export type DifficultyLevel = "easy" | "medium" | "hard";

export type VoiceState =
  | "IDLE"
  | "LISTENING"
  | "TRANSCRIBING"
  | "THINKING"
  | "SPEAKING"
  | "INTERRUPTED"
  | "ERROR";

export interface UserPreferences {
  preferred_language: LanguageCode;
  preferred_model: string;
  explanation_depth: ExplanationDepth;
  voice_enabled: boolean;
  voice_name: string | null;
  speech_rate: number;
  speech_pitch: number;
  auto_speak_responses: boolean;
  reduced_motion: boolean;
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: string;
  avatar_color: string;
  is_active: boolean;
  created_at: string;
  preferences?: UserPreferences | null;
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: User;
}

export interface Topic {
  id: string;
  subject_id: string;
  title: string;
  description: string | null;
  mastery_level: number;
  is_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface Subject {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  color: string;
  icon: string;
  created_at: string;
  updated_at: string;
  topics: Topic[];
  topic_count: number;
  note_count: number;
  document_count: number;
}

export interface DocumentItem {
  id: string;
  subject_id: string | null;
  filename: string;
  original_filename: string;
  content_type: string;
  file_size_bytes: number;
  processing_status: "pending" | "processing" | "completed" | "scanned_no_text" | "empty" | "failed";
  error_message: string | null;
  page_count: number;
  word_count: number;
  summary: string | null;
  is_scanned: boolean;
  created_at: string;
  updated_at: string;
  extracted_text?: string | null;
}

export interface MessageItem {
  id: string;
  conversation_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  input_mode: "text" | "voice";
  language: LanguageCode;
  learning_mode: LearningMode;
  model_used: string | null;
  tokens_used: number | null;
  latency_ms: number | null;
  created_at: string;
}

export interface ConversationItem {
  id: string;
  subject_id: string | null;
  topic_id: string | null;
  document_id: string | null;
  title: string;
  language: LanguageCode;
  learning_mode: LearningMode;
  model_id: string | null;
  source_channel: "chat" | "voice" | "mixed";
  created_at: string;
  updated_at: string;
  message_count: number;
  last_message_preview: string | null;
  messages?: MessageItem[];
}

export interface StudyNoteItem {
  id: string;
  subject_id: string | null;
  topic_id: string | null;
  conversation_id: string | null;
  title: string;
  content: string;
  language: LanguageCode;
  tags: string[];
  is_ai_generated: boolean;
  created_at: string;
  updated_at: string;
}

export interface PracticeQuestionItem {
  id: string;
  question_index: number;
  question_type: "mcq" | "numerical" | "short_answer";
  question_text: string;
  options_json: string[] | null;
}

export interface PracticeSessionItem {
  id: string;
  subject_id: string | null;
  topic_id: string | null;
  topic_name: string;
  difficulty: DifficultyLevel;
  language: LanguageCode;
  question_type: string;
  mode: "text" | "voice";
  total_questions: number;
  correct_answers: number;
  score_percentage: number;
  status: "in_progress" | "completed";
  created_at: string;
  completed_at: string | null;
  questions: PracticeQuestionItem[];
}

export interface QuizAttemptItem {
  id: string;
  session_id: string;
  question_id: string;
  user_answer: string;
  answer_mode: "text" | "voice";
  is_correct: boolean;
  score: number;
  feedback: string;
  time_spent_seconds: number;
  created_at: string;
  correct_answer: string;
  explanation: string;
}

export interface ProgressOverview {
  subjects_count: number;
  topics_count: number;
  completed_topics_count: number;
  conversations_count: number;
  messages_count: number;
  notes_count: number;
  documents_count: number;
  practice_sessions_count: number;
  total_attempts: number;
  average_quiz_score: number;
  total_study_seconds: number;
  recent_activities: Array<{
    id: string;
    activity_type: string;
    title: string;
    duration_seconds: number;
    created_at: string;
  }>;
  weak_topics: Array<{
    topic_name: string;
    score_percentage: number;
    difficulty: string;
    subject_id: string | null;
    suggestion: string;
  }>;
  subject_breakdown: Array<{
    id: string;
    name: string;
    color: string;
    topics_count: number;
    completed_topics: number;
    avg_mastery: number;
  }>;
  activity_by_day: Array<{
    date: string;
    count: number;
  }>;
}

export interface AIStatus {
  provider: string;
  configured: boolean;
  base_url: string;
  default_model: string;
  available_models: Array<{
    id: string;
    name: string;
    provider: string;
    description: string;
  }>;
  status_message: string;
}
