import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Target,
  Mic,
  MicOff,
  Volume2,
  Square,
  CheckCircle2,
  XCircle,
  Sparkles,
  ArrowRight,
  Clock,
  RotateCcw,
  Award,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  LanguageSelector,
  Select,
} from "@/components/common";
import { MarkdownRenderer } from "@/components/chat/MarkdownRenderer";
import { practiceApi, subjectsApi } from "@/services/api";
import {
  BrowserSpeechRecognitionAdapter,
  BrowserSpeechSynthesisAdapter,
} from "@/services/voice";
import { useAuthStore } from "@/store/authStore";
import { useToastStore } from "@/store/toastStore";
import {
  DifficultyLevel,
  LanguageCode,
  PracticeSessionItem,
  QuizAttemptItem,
} from "@/types";
import { formatRelativeDate } from "@/utils/cn";
import { DIFFICULTY_OPTIONS, getLanguageInfo } from "@/utils/constants";

const practiceStt = new BrowserSpeechRecognitionAdapter();
const practiceTts = new BrowserSpeechSynthesisAdapter();

export const PracticePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const { user, activeLanguage } = useAuthStore();

  const [subjectId, setSubjectId] = useState(searchParams.get("subject") || "");
  const [topicId, setTopicId] = useState(searchParams.get("topic") || "");
  const [topicName, setTopicName] = useState(searchParams.get("topicName") || "");
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(
    (searchParams.get("difficulty") as DifficultyLevel) || "medium"
  );
  const [questionType, setQuestionType] = useState<
    "mixed" | "mcq" | "numerical" | "short_answer"
  >("mixed");
  const [numQuestions, setNumQuestions] = useState(5);
  const [mode, setMode] = useState<"text" | "voice">(
    searchParams.get("mode") === "voice" ? "voice" : "text"
  );
  const [language, setLanguage] = useState<LanguageCode>(activeLanguage);

  const [creating, setCreating] = useState(false);
  const [activeSession, setActiveSession] = useState<PracticeSessionItem | null>(
    null
  );
  const [attemptsByQ, setAttemptsByQ] = useState<Record<string, QuizAttemptItem>>(
    {}
  );
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answerDraft, setAnswerDraft] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const questionStartRef = useRef<number>(Date.now());

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects"],
    queryFn: subjectsApi.list,
  });

  const { data: sessions = [] } = useQuery({
    queryKey: ["practice-sessions"],
    queryFn: practiceApi.listSessions,
  });

  const selectedSubject = subjects.find((s) => s.id === subjectId);

  useEffect(() => {
    setLanguage(activeLanguage);
  }, [activeLanguage]);

  useEffect(() => {
    return () => {
      practiceStt.abort();
      practiceTts.stop();
    };
  }, []);

  const speakQuestion = (text: string, lang: LanguageCode) => {
    if (!practiceTts.isSupported()) return;
    setIsSpeaking(true);
    practiceTts.speak(text, {
      language: lang,
      voiceName: user?.preferences?.voice_name,
      rate: user?.preferences?.speech_rate ?? 1.0,
      pitch: user?.preferences?.speech_pitch ?? 1.0,
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const handleOpenSession = async (session: PracticeSessionItem) => {
    practiceTts.stop();
    practiceStt.abort();
    setIsListening(false);
    setIsSpeaking(false);
    try {
      const [fullSession, attempts] = await Promise.all([
        practiceApi.getSession(session.id),
        practiceApi.getAttempts(session.id),
      ]);
      const map: Record<string, QuizAttemptItem> = {};
      for (const a of attempts) {
        map[a.question_id] = a;
      }
      setActiveSession(fullSession);
      setAttemptsByQ(map);
      const firstUnanswered = fullSession.questions.findIndex(
        (q) => !map[q.id]
      );
      setCurrentIdx(firstUnanswered >= 0 ? firstUnanswered : 0);
      setAnswerDraft("");
      questionStartRef.current = Date.now();
    } catch {
      pushToast({ type: "error", title: "Could not load practice session" });
    }
  };

  const handleStartSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicName.trim()) {
      pushToast({ type: "error", title: "Please enter a topic to practice" });
      return;
    }
    setCreating(true);
    try {
      const created = await practiceApi.createSession({
        topic_name: topicName.trim(),
        subject_id: subjectId || null,
        topic_id: topicId || null,
        difficulty,
        language,
        question_type: questionType,
        num_questions: numQuestions,
        mode,
      });
      setActiveSession(created);
      setAttemptsByQ({});
      setCurrentIdx(0);
      setAnswerDraft("");
      questionStartRef.current = Date.now();
      queryClient.invalidateQueries({ queryKey: ["practice-sessions"] });
      pushToast({
        type: "success",
        title: "Practice session ready",
        description: `${created.total_questions} questions generated.`,
      });
      if (mode === "voice" && created.questions[0]) {
        speakQuestion(created.questions[0].question_text, created.language);
      }
    } catch (err) {
      pushToast({
        type: "error",
        title: "Could not generate quiz",
        description:
          err instanceof Error ? err.message : "Check your AI configuration.",
      });
    } finally {
      setCreating(false);
    }
  };

  const currentQuestion = activeSession?.questions[currentIdx];
  const currentAttempt = currentQuestion
    ? attemptsByQ[currentQuestion.id]
    : undefined;

  const handleSubmitAnswer = async (explicitAnswer?: string) => {
    if (!activeSession || !currentQuestion) return;
    const answerToSend = (explicitAnswer ?? answerDraft).trim();
    if (!answerToSend) return;

    const spent = Math.max(
      1,
      Math.round((Date.now() - questionStartRef.current) / 1000)
    );
    setSubmitting(true);
    try {
      const result = await practiceApi.submitAnswer(activeSession.id, {
        question_id: currentQuestion.id,
        user_answer: answerToSend,
        answer_mode: mode,
        time_spent_seconds: spent,
      });
      setAttemptsByQ((prev) => ({ ...prev, [currentQuestion.id]: result }));
      const updated = await practiceApi.getSession(activeSession.id);
      setActiveSession(updated);
      queryClient.invalidateQueries({ queryKey: ["practice-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["progress-overview"] });
      queryClient.invalidateQueries({ queryKey: ["subjects"] });

      if (mode === "voice" && practiceTts.isSupported()) {
        const spokenFeedback = `${
          result.is_correct ? "Correct!" : "Not quite."
        } ${result.feedback}`;
        speakQuestion(spokenFeedback, activeSession.language);
      }
    } catch (err) {
      pushToast({
        type: "error",
        title: "Could not evaluate answer",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleVoiceAnswer = () => {
    if (!practiceStt.isSupported()) {
      pushToast({
        type: "info",
        title: "Browser speech recognition unavailable",
        description: "Type or select your answer directly below.",
      });
      return;
    }
    if (isListening) {
      practiceStt.stop();
      setIsListening(false);
      return;
    }
    practiceTts.stop();
    setIsSpeaking(false);
    setIsListening(true);
    practiceStt.start(activeSession?.language || language, {
      onInterimResult: (txt) => setAnswerDraft(txt),
      onFinalResult: (txt) => {
        setAnswerDraft(txt);
        if (currentQuestion?.question_type === "mcq" && currentQuestion.options_json) {
          const norm = txt.trim().toLowerCase();
          const matched = currentQuestion.options_json.find(
            (opt, idx) =>
              opt.toLowerCase().includes(norm) ||
              norm === String.fromCharCode(97 + idx) ||
              norm === `option ${String.fromCharCode(97 + idx)}`
          );
          if (matched) setAnswerDraft(matched);
        }
      },
      onError: (msg) => {
        setIsListening(false);
        pushToast({ type: "error", title: "Voice error", description: msg });
      },
      onEnd: () => setIsListening(false),
    });
  };

  const goToQuestion = (idx: number) => {
    practiceTts.stop();
    setIsSpeaking(false);
    setCurrentIdx(idx);
    setAnswerDraft("");
    questionStartRef.current = Date.now();
    const q = activeSession?.questions[idx];
    if (activeSession && q && activeSession.mode === "voice" && !attemptsByQ[q.id]) {
      speakQuestion(q.question_text, activeSession.language);
    }
  };

  const answeredCount = Object.keys(attemptsByQ).length;
  const langInfo = getLanguageInfo(activeSession?.language || language);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">
            Practice Arena
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Test understanding with adaptive MCQs, numericals, short answers, and
            voice-guided drills.
          </p>
        </div>
        {activeSession && (
          <Button
            variant="secondary"
            onClick={() => {
              practiceTts.stop();
              practiceStt.abort();
              setActiveSession(null);
            }}
          >
            <RotateCcw className="h-4 w-4" /> New Quiz Setup
          </Button>
        )}
      </div>

      {!activeSession ? (
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          {/* Session Builder */}
          <Card elevated className="p-6">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="font-heading text-lg font-semibold text-[#F8FAFC]">
                  Create Practice Session
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Generated dynamically by VYOMA AI in your chosen language.
                </p>
              </div>
              <Badge variant={mode === "voice" ? "cyan" : "accent"}>
                {mode === "voice" ? "VOICE PRACTICE" : "TEXT PRACTICE"}
              </Badge>
            </div>

            <form onSubmit={handleStartSession} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Subject (Optional)"
                  value={subjectId}
                  onChange={(e) => {
                    setSubjectId(e.target.value);
                    setTopicId("");
                  }}
                >
                  <option value="">Any / General</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>

                {selectedSubject && selectedSubject.topics.length > 0 ? (
                  <Select
                    label="Pick Subject Topic"
                    value={topicId}
                    onChange={(e) => {
                      const tid = e.target.value;
                      setTopicId(tid);
                      const found = selectedSubject.topics.find((t) => t.id === tid);
                      if (found) setTopicName(found.title);
                    }}
                  >
                    <option value="">Custom topic below...</option>
                    {selectedSubject.topics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} ({Math.round(t.mastery_level)}%)
                      </option>
                    ))}
                  </Select>
                ) : (
                  <div className="space-y-1.5">
                    <label className="block font-heading text-xs font-medium tracking-wide text-[#94A3B8]">
                      Language
                    </label>
                    <LanguageSelector
                      value={language}
                      onChange={setLanguage}
                      className="w-full"
                    />
                  </div>
                )}
              </div>

              {selectedSubject && selectedSubject.topics.length > 0 && (
                <div className="space-y-1.5">
                  <label className="block font-heading text-xs font-medium tracking-wide text-[#94A3B8]">
                    Language
                  </label>
                  <LanguageSelector
                    value={language}
                    onChange={setLanguage}
                    className="w-full"
                  />
                </div>
              )}

              <Input
                label="Topic Name"
                placeholder="e.g., Newton's Laws of Motion, Quadratic Equations, Photosynthesis"
                value={topicName}
                onChange={(e) => setTopicName(e.target.value)}
                required
              />

              <div className="grid gap-4 sm:grid-cols-3">
                <Select
                  label="Difficulty"
                  value={difficulty}
                  onChange={(e) =>
                    setDifficulty(e.target.value as DifficultyLevel)
                  }
                >
                  {DIFFICULTY_OPTIONS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </Select>

                <Select
                  label="Question Format"
                  value={questionType}
                  onChange={(e) =>
                    setQuestionType(e.target.value as typeof questionType)
                  }
                >
                  <option value="mixed">Mixed</option>
                  <option value="mcq">MCQs Only</option>
                  <option value="numerical">Numerical Problems</option>
                  <option value="short_answer">Short Answer</option>
                </Select>

                <Select
                  label="Questions"
                  value={String(numQuestions)}
                  onChange={(e) => setNumQuestions(Number(e.target.value))}
                >
                  {[3, 5, 8, 10].map((n) => (
                    <option key={n} value={n}>
                      {n} Questions
                    </option>
                  ))}
                </Select>
              </div>

              {/* Interaction Mode Selector */}
              <div className="space-y-1.5">
                <span className="block font-heading text-xs font-medium tracking-wide text-[#94A3B8]">
                  Interaction Mode
                </span>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setMode("text")}
                    className={`rounded-xl border p-3 text-left transition-all ${
                      mode === "text"
                        ? "border-[#8B5CF6] bg-[#8B5CF6]/15 text-[#F8FAFC]"
                        : "border-[#263248] bg-[#0D1220] text-[#94A3B8]"
                    }`}
                  >
                    <p className="font-heading text-sm font-semibold">
                      Interactive Text
                    </p>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      Click options or type answers
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("voice")}
                    className={`rounded-xl border p-3 text-left transition-all ${
                      mode === "voice"
                        ? "border-[#38BDF8] bg-[#38BDF8]/15 text-[#F8FAFC]"
                        : "border-[#263248] bg-[#0D1220] text-[#94A3B8]"
                    }`}
                  >
                    <p className="font-heading text-sm font-semibold flex items-center gap-1.5">
                      <Mic className="h-3.5 w-3.5 text-[#38BDF8]" /> Voice Practice
                    </p>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      VYOMA reads aloud & listens
                    </p>
                  </button>
                </div>
              </div>

              <Button type="submit" size="lg" loading={creating} className="w-full">
                <Sparkles className="h-4 w-4" />
                {creating ? "Generating Practice Quiz..." : "Start Practice Session"}
              </Button>
            </form>
          </Card>

          {/* Past Practice Sessions */}
          <Card className="p-5 flex flex-col">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-heading text-base font-semibold text-[#F8FAFC]">
                Attempt History
              </h2>
              <span className="font-mono text-xs text-[#64748B]">
                {sessions.length} sessions
              </span>
            </div>

            {sessions.length === 0 ? (
              <EmptyState
                icon={Target}
                title="No practice history yet"
                description="Generate a quiz on the left to start tracking accuracy and weak topics."
              />
            ) : (
              <div className="space-y-2.5 overflow-y-auto max-h-[520px] pr-1">
                {sessions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleOpenSession(s)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#263248] bg-[#0D1220] p-3.5 text-left hover:border-[#8B5CF6]/50 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-heading text-sm font-semibold text-[#F8FAFC]">
                        {s.topic_name}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#64748B]">
                        {s.difficulty.toUpperCase()} · {s.correct_answers}/
                        {s.total_questions} correct · {s.mode} ·{" "}
                        {formatRelativeDate(s.created_at)}
                      </p>
                    </div>
                    <Badge
                      variant={
                        s.status === "completed"
                          ? s.score_percentage >= 75
                            ? "success"
                            : "warning"
                          : "cyan"
                      }
                    >
                      {s.status === "completed"
                        ? `${s.score_percentage}%`
                        : "RESUME"}
                    </Badge>
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : (
        /* Active Quiz Player */
        <div className="space-y-5">
          {/* Top Progress & Score Bar */}
          <Card className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-heading text-base font-semibold text-[#F8FAFC]">
                    {activeSession.topic_name}
                  </h2>
                  <Badge variant="accent">{activeSession.difficulty}</Badge>
                  <Badge variant="cyan">{langInfo.nativeName}</Badge>
                </div>
                <p className="mt-0.5 font-mono text-xs text-[#64748B]">
                  {answeredCount} of {activeSession.total_questions} answered · Score:{" "}
                  {activeSession.score_percentage}%
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                {activeSession.questions.map((q, idx) => {
                  const att = attemptsByQ[q.id];
                  const isCurrent = idx === currentIdx;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => goToQuestion(idx)}
                      className={`h-8 w-8 rounded-lg font-mono text-xs font-semibold border transition-all ${
                        isCurrent
                          ? "border-[#38BDF8] bg-[#38BDF8]/20 text-[#38BDF8]"
                          : att
                            ? att.is_correct
                              ? "border-[#34D399]/50 bg-[#34D399]/15 text-[#34D399]"
                              : "border-[#FB7185]/50 bg-[#FB7185]/15 text-[#FB7185]"
                            : "border-[#263248] bg-[#0D1220] text-[#94A3B8]"
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          </Card>

          {currentQuestion && (
            <Card elevated className="p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#263248] pb-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-[#A78BFA]">
                    QUESTION {currentIdx + 1} / {activeSession.total_questions}
                  </span>
                  <Badge>{currentQuestion.question_type.replace("_", " ")}</Badge>
                </div>
                <div className="flex items-center gap-2">
                  {isSpeaking ? (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        practiceTts.stop();
                        setIsSpeaking(false);
                      }}
                    >
                      <Square className="h-3.5 w-3.5" /> Stop Audio
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        speakQuestion(
                          currentQuestion.question_text,
                          activeSession.language
                        )
                      }
                      disabled={!practiceTts.isSupported()}
                    >
                      <Volume2 className="h-3.5 w-3.5" /> Read Question
                    </Button>
                  )}
                </div>
              </div>

              <MarkdownRenderer content={currentQuestion.question_text} />

              {/* Options or Text/Voice Input */}
              {currentQuestion.question_type === "mcq" &&
              currentQuestion.options_json &&
              currentQuestion.options_json.length > 0 ? (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {currentQuestion.options_json.map((opt, idx) => {
                    const selected =
                      (currentAttempt?.user_answer ?? answerDraft) === opt;
                    const isCorrectOpt =
                      currentAttempt &&
                      opt.trim().toLowerCase() ===
                        currentAttempt.correct_answer.trim().toLowerCase();
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={Boolean(currentAttempt)}
                        onClick={() => setAnswerDraft(opt)}
                        className={`flex items-start gap-3 rounded-xl border p-3.5 text-left text-sm transition-all ${
                          currentAttempt
                            ? isCorrectOpt
                              ? "border-[#34D399] bg-[#34D399]/15 text-[#F8FAFC]"
                              : selected
                                ? "border-[#FB7185] bg-[#FB7185]/15 text-[#F8FAFC]"
                                : "border-[#263248] bg-[#0D1220] text-[#94A3B8]"
                            : selected
                              ? "border-[#8B5CF6] bg-[#8B5CF6]/20 text-[#F8FAFC]"
                              : "border-[#263248] bg-[#0D1220] text-[#E2E8F0] hover:border-[#8B5CF6]/50"
                        }`}
                      >
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#263248] bg-[#172033] font-mono text-xs">
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2">
                  <textarea
                    rows={3}
                    disabled={Boolean(currentAttempt)}
                    value={currentAttempt ? currentAttempt.user_answer : answerDraft}
                    onChange={(e) => setAnswerDraft(e.target.value)}
                    placeholder={
                      currentQuestion.question_type === "numerical"
                        ? "Enter your numerical answer (with units if applicable)..."
                        : "Type or speak your answer..."
                    }
                    className="w-full rounded-xl border border-[#263248] bg-[#080B14] p-3.5 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#8B5CF6] focus:outline-none"
                  />
                </div>
              )}

              {!currentAttempt && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Button
                    type="button"
                    variant={isListening ? "danger" : "secondary"}
                    onClick={handleToggleVoiceAnswer}
                  >
                    {isListening ? (
                      <>
                        <MicOff className="h-4 w-4" /> Stop Speaking
                      </>
                    ) : (
                      <>
                        <Mic className="h-4 w-4" /> Answer by Voice
                      </>
                    )}
                  </Button>

                  <Button
                    type="button"
                    loading={submitting}
                    disabled={!answerDraft.trim()}
                    onClick={() => handleSubmitAnswer()}
                  >
                    Submit Answer <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              )}

              {/* Instant Feedback & Explanation */}
              {currentAttempt && (
                <div
                  className={`rounded-2xl border p-4 space-y-2.5 ${
                    currentAttempt.is_correct
                      ? "border-[#34D399]/40 bg-[#34D399]/10"
                      : "border-[#FB7185]/40 bg-[#FB7185]/10"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-heading text-sm font-semibold">
                      {currentAttempt.is_correct ? (
                        <>
                          <CheckCircle2 className="h-4 w-4 text-[#34D399]" />
                          <span className="text-[#34D399]">Correct Answer!</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-4 w-4 text-[#FB7185]" />
                          <span className="text-[#FB7185]">Needs Review</span>
                        </>
                      )}
                    </div>
                    <span className="font-mono text-xs text-[#94A3B8] flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {currentAttempt.time_spent_seconds}s
                    </span>
                  </div>

                  <p className="text-sm text-[#F8FAFC]">{currentAttempt.feedback}</p>

                  {!currentAttempt.is_correct && (
                    <p className="text-xs text-[#94A3B8]">
                      Expected Answer:{" "}
                      <span className="font-semibold text-[#34D399]">
                        {currentAttempt.correct_answer}
                      </span>
                    </p>
                  )}

                  {currentAttempt.explanation && (
                    <div className="border-t border-[#263248]/70 pt-2.5">
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[#A78BFA] mb-1">
                        Explanation
                      </p>
                      <MarkdownRenderer content={currentAttempt.explanation} />
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        navigate(
                          `/chat?mode=EXPLAIN&q=${encodeURIComponent(
                            `Explain this question and concept: ${currentQuestion.question_text}`
                          )}`
                        )
                      }
                    >
                      Ask AI Tutor About This
                    </Button>
                    {currentIdx < activeSession.questions.length - 1 && (
                      <Button
                        size="sm"
                        onClick={() => goToQuestion(currentIdx + 1)}
                      >
                        Next Question <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </Card>
          )}

          {/* Session Summary Banner when completed */}
          {activeSession.status === "completed" && (
            <Card elevated className="p-5 flex flex-wrap items-center justify-between gap-4 border-[#34D399]/40">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#34D399]/15 text-[#34D399]">
                  <Award className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-heading text-base font-semibold text-[#F8FAFC]">
                    Practice Complete · {activeSession.score_percentage}%
                  </h3>
                  <p className="text-xs text-[#94A3B8]">
                    You answered {activeSession.correct_answers} out of{" "}
                    {activeSession.total_questions} questions correctly.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    navigate(
                      `/chat?mode=EXAM_PREP&q=${encodeURIComponent(
                        `Help me revise ${activeSession.topic_name} based on my ${activeSession.score_percentage}% quiz score.`
                      )}`
                    )
                  }
                >
                  Revise with AI Tutor
                </Button>
                <Button size="sm" onClick={() => setActiveSession(null)}>
                  New Quiz
                </Button>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
};
