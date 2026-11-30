import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Mic,
  MessageSquare,
  Lightbulb,
  FileText,
  Target,
  GraduationCap,
  Upload,
  ArrowRight,
  BookOpen,
  Clock,
  Sparkles,
  File,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  LanguageSelector,
  Skeleton,
} from "@/components/common";
import { VyomaOrb } from "@/components/voice/VyomaOrb";
import {
  aiApi,
  conversationsApi,
  documentsApi,
  notesApi,
  practiceApi,
  progressApi,
  subjectsApi,
} from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { formatRelativeDate } from "@/utils/cn";
import { getLanguageInfo } from "@/utils/constants";

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, activeLanguage, setActiveLanguage, updatePreferences } =
    useAuthStore();
  const [quickQuestion, setQuickQuestion] = useState("");

  const { data: aiStatus } = useQuery({
    queryKey: ["ai-status"],
    queryFn: aiApi.status,
  });
  const { data: progress, isLoading: loadingProgress } = useQuery({
    queryKey: ["progress-overview"],
    queryFn: progressApi.overview,
  });
  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects"],
    queryFn: subjectsApi.list,
  });
  const { data: conversations = [] } = useQuery({
    queryKey: ["conversations"],
    queryFn: () => conversationsApi.list(),
  });
  const { data: documents = [] } = useQuery({
    queryKey: ["documents"],
    queryFn: () => documentsApi.list(),
  });
  const { data: notes = [] } = useQuery({
    queryKey: ["notes"],
    queryFn: () => notesApi.list(),
  });
  const { data: practiceSessions = [] } = useQuery({
    queryKey: ["practice-sessions"],
    queryFn: practiceApi.listSessions,
  });

  const handleQuickAsk = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickQuestion.trim()) {
      navigate("/chat");
      return;
    }
    navigate(`/chat?q=${encodeURIComponent(quickQuestion.trim())}`);
  };

  const handleLanguageChange = async (lang: typeof activeLanguage) => {
    setActiveLanguage(lang);
    try {
      await updatePreferences({ preferred_language: lang });
    } catch {
      // ignore
    }
  };

  const todayFormatted = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const quickActions = [
    {
      label: "Start Voice Session",
      desc: "Speak naturally with VYOMA",
      icon: Mic,
      accent: "text-[#38BDF8]",
      onClick: () => navigate("/voice"),
    },
    {
      label: "Ask AI Tutor",
      desc: "Interactive chat & follow-ups",
      icon: MessageSquare,
      accent: "text-[#A78BFA]",
      onClick: () => navigate("/chat"),
    },
    {
      label: "Explain a Concept",
      desc: "Simple to deep breakdowns",
      icon: Lightbulb,
      accent: "text-[#FBBF24]",
      onClick: () => navigate("/chat?mode=EXPLAIN"),
    },
    {
      label: "Generate Study Notes",
      desc: "Structured Markdown & formulas",
      icon: FileText,
      accent: "text-[#34D399]",
      onClick: () => navigate("/notes"),
    },
    {
      label: "Practice Questions",
      desc: "MCQs, numericals & voice quiz",
      icon: Target,
      accent: "text-[#38BDF8]",
      onClick: () => navigate("/practice"),
    },
    {
      label: "Exam Preparation",
      desc: "Formula sheets & weak topics",
      icon: GraduationCap,
      accent: "text-[#A78BFA]",
      onClick: () => navigate("/chat?mode=EXAM_PREP"),
    },
    {
      label: "Upload Study Material",
      desc: "Extract & query PDFs",
      icon: Upload,
      accent: "text-[#34D399]",
      onClick: () => navigate("/workspace"),
    },
  ];

  const langInfo = getLanguageInfo(activeLanguage);

  return (
    <div className="space-y-8">
      {/* Greeting Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#64748B]">
            {todayFormatted}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#F8FAFC] sm:text-3xl">
            {greeting}, {user?.full_name?.split(" ")[0] || "Learner"}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {aiStatus && !aiStatus.configured && (
            <Badge variant="warning">
              OPENROUTER_API_KEY missing in backend .env
            </Badge>
          )}
          <LanguageSelector
            value={activeLanguage}
            onChange={handleLanguageChange}
            compact
          />
        </div>
      </div>

      {/* Voice-First Hero Focal Point */}
      <Card elevated className="relative overflow-hidden p-6 sm:p-8 lg:p-10">
        <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-3 py-1 font-mono text-xs text-[#38BDF8]">
              <Sparkles className="h-3.5 w-3.5" />
              VOICE-FIRST AI LEARNING COMPANION · {langInfo.nativeName.toUpperCase()}
            </div>

            <div className="space-y-2">
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-4xl">
                Your AI learning companion.
              </h2>
              <p className="max-w-xl text-base text-[#94A3B8]">
                Speak naturally. Learn in your language. Understand without limits.
              </p>
            </div>

            {/* Text question input + Primary Voice CTA */}
            <form
              onSubmit={handleQuickAsk}
              className="flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <input
                type="text"
                value={quickQuestion}
                onChange={(e) => setQuickQuestion(e.target.value)}
                placeholder={`Ask anything in ${langInfo.name} (${langInfo.nativeName})...`}
                className="h-12 flex-1 rounded-xl border border-[#263248] bg-[#080B14]/90 px-4 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/20"
              />
              <div className="flex items-center gap-2.5">
                <Button type="submit" variant="secondary" size="lg">
                  Ask Tutor
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  size="lg"
                  onClick={() => navigate("/voice")}
                >
                  <Mic className="h-4 w-4" />
                  Start Voice
                </Button>
              </div>
            </form>
          </div>

          {/* Signature VYOMA Orb */}
          <div className="flex flex-col items-center justify-center">
            <VyomaOrb
              state="IDLE"
              size="lg"
              onClick={() => navigate("/voice")}
              ariaLabel="Launch full-screen AI Voice Tutor"
            />
            <span className="mt-2 font-mono text-[11px] tracking-wider text-[#94A3B8]">
              TAP ORB TO SPEAK
            </span>
          </div>
        </div>
      </Card>

      {/* Quick Actions */}
      <section className="space-y-3">
        <h3 className="font-heading text-sm font-semibold uppercase tracking-wider text-[#94A3B8]">
          Quick Actions
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {quickActions.map((act) => {
            const Icon = act.icon;
            return (
              <Card
                key={act.label}
                interactive
                onClick={act.onClick}
                className="p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#263248] bg-[#0D1220]">
                  <Icon className={`h-4 w-4 ${act.accent}`} />
                </div>
                <div>
                  <p className="font-heading text-sm font-semibold text-[#F8FAFC]">
                    {act.label}
                  </p>
                  <p className="mt-0.5 text-xs text-[#64748B]">{act.desc}</p>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Real Learning Snapshot */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {loadingProgress ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))
        ) : (
          <>
            <Card className="p-4">
              <p className="font-mono text-[11px] uppercase text-[#64748B]">
                Subjects Studied
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-[#F8FAFC]">
                {progress?.subjects_count ?? 0}
              </p>
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                {progress?.completed_topics_count ?? 0} / {progress?.topics_count ?? 0} topics completed
              </p>
            </Card>
            <Card className="p-4">
              <p className="font-mono text-[11px] uppercase text-[#64748B]">
                Conversations
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-[#F8FAFC]">
                {progress?.conversations_count ?? 0}
              </p>
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                {progress?.messages_count ?? 0} messages exchanged
              </p>
            </Card>
            <Card className="p-4">
              <p className="font-mono text-[11px] uppercase text-[#64748B]">
                Study Notes & PDFs
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-[#F8FAFC]">
                {(progress?.notes_count ?? 0) + (progress?.documents_count ?? 0)}
              </p>
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                {progress?.notes_count ?? 0} notes · {progress?.documents_count ?? 0} PDFs
              </p>
            </Card>
            <Card className="p-4">
              <p className="font-mono text-[11px] uppercase text-[#64748B]">
                Practice Score
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-[#34D399]">
                {progress?.practice_sessions_count
                  ? `${progress.average_quiz_score}%`
                  : "—"}
              </p>
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                {progress?.total_attempts ?? 0} questions answered
              </p>
            </Card>
          </>
        )}
      </section>

      {/* Dashboard Data Modules (Strictly Actual User Data) */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Continue Learning / Recent Conversations */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-base font-semibold text-[#F8FAFC]">
              Recent Conversations
            </h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/history")}
            >
              View all
            </Button>
          </div>
          {conversations.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="No conversations yet"
              description="Start a voice session or ask the AI Tutor your first question."
              action={
                <Button size="sm" onClick={() => navigate("/voice")}>
                  <Mic className="h-3.5 w-3.5" /> Start Voice Session
                </Button>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {conversations.slice(0, 4).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => navigate(`/chat/${c.id}`)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#263248] bg-[#0D1220] p-3 text-left hover:border-[#8B5CF6]/50 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="truncate font-heading text-sm font-medium text-[#F8FAFC]">
                      {c.title}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[#64748B]">
                      {c.last_message_preview || "Open to continue conversation"}
                    </p>
                  </div>
                  <div className="flex flex-col items-end shrink-0 gap-1">
                    <Badge variant={c.source_channel === "voice" ? "cyan" : "accent"}>
                      {c.learning_mode}
                    </Badge>
                    <span className="font-mono text-[10px] text-[#64748B]">
                      {formatRelativeDate(c.updated_at)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </Card>

        {/* Recently Studied Subjects */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-base font-semibold text-[#F8FAFC]">
              My Subjects
            </h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/subjects")}
            >
              Manage
            </Button>
          </div>
          {subjects.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No subjects created"
              description="Organize your syllabus by adding your subjects and topics."
              action={
                <Button size="sm" onClick={() => navigate("/subjects")}>
                  Add Subject
                </Button>
              }
            />
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {subjects.slice(0, 4).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => navigate(`/subjects/${s.id}`)}
                  className="rounded-xl border border-[#263248] bg-[#0D1220] p-3.5 text-left hover:border-[#8B5CF6]/50 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: s.color }}
                    />
                    <span className="truncate font-heading text-sm font-semibold text-[#F8FAFC]">
                      {s.name}
                    </span>
                  </div>
                  <p className="mt-1.5 font-mono text-[11px] text-[#64748B]">
                    {s.topic_count} topics · {s.note_count} notes
                  </p>
                </button>
              ))}
            </div>
          )}
        </Card>

        {/* Recent PDFs & Notes */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-base font-semibold text-[#F8FAFC]">
              Recent Study Materials & Notes
            </h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/workspace")}
            >
              Workspace
            </Button>
          </div>
          {documents.length === 0 && notes.length === 0 ? (
            <EmptyState
              icon={File}
              title="No PDFs or notes yet"
              description="Upload textbook chapters or generate AI study notes to see them here."
              action={
                <Button size="sm" onClick={() => navigate("/workspace")}>
                  Upload PDF
                </Button>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {documents.slice(0, 2).map((d) => (
                <div
                  key={d.id}
                  onClick={() => navigate("/workspace")}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-[#263248] bg-[#0D1220] p-3 hover:border-[#38BDF8]/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#F8FAFC]">
                      {d.original_filename}
                    </p>
                    <p className="font-mono text-[11px] text-[#64748B]">
                      PDF · {d.page_count} pages · {d.word_count} words
                    </p>
                  </div>
                  <Badge variant={d.processing_status === "completed" ? "success" : "warning"}>
                    {d.processing_status}
                  </Badge>
                </div>
              ))}
              {notes.slice(0, 2).map((n) => (
                <div
                  key={n.id}
                  onClick={() => navigate("/notes")}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-[#263248] bg-[#0D1220] p-3 hover:border-[#8B5CF6]/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#F8FAFC]">
                      {n.title}
                    </p>
                    <p className="font-mono text-[11px] text-[#64748B]">
                      Note · {formatRelativeDate(n.updated_at)}
                    </p>
                  </div>
                  <Badge variant="accent">NOTE</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Recent Practice Sessions */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-base font-semibold text-[#F8FAFC]">
              Recent Practice Sessions
            </h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/practice")}
            >
              Practice Arena
            </Button>
          </div>
          {practiceSessions.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No practice sessions yet"
              description="Test your understanding with text or voice-based quizzes."
              action={
                <Button size="sm" onClick={() => navigate("/practice")}>
                  Start Practice
                </Button>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {practiceSessions.slice(0, 4).map((ps) => (
                <div
                  key={ps.id}
                  onClick={() => navigate("/practice")}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-[#263248] bg-[#0D1220] p-3 hover:border-[#8B5CF6]/40"
                >
                  <div className="min-w-0">
                    <p className="truncate font-heading text-sm font-medium text-[#F8FAFC]">
                      {ps.topic_name}
                    </p>
                    <p className="font-mono text-[11px] text-[#64748B]">
                      {ps.difficulty.toUpperCase()} · {ps.total_questions} questions · {ps.mode}
                    </p>
                  </div>
                  <Badge variant={ps.status === "completed" ? "success" : "cyan"}>
                    {ps.status === "completed" ? `${ps.score_percentage}%` : "IN PROGRESS"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
