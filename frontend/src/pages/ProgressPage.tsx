import React from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  BookOpen,
  Clock,
  Target,
  AlertCircle,
  ArrowRight,
  Sparkles,
  MessageSquare,
} from "lucide-react";
import { Badge, Button, Card, EmptyState, Skeleton } from "@/components/common";
import { progressApi } from "@/services/api";
import { formatRelativeDate } from "@/utils/cn";

function formatStudyDuration(totalSeconds: number): string {
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const mins = Math.floor(totalSeconds / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs}h ${remMins}m`;
}

export const ProgressPage: React.FC = () => {
  const navigate = useNavigate();

  const { data: overview, isLoading } = useQuery({
    queryKey: ["progress-overview"],
    queryFn: progressApi.overview,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-72" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  const maxDayCount = Math.max(
    1,
    ...(overview?.activity_by_day.map((d) => d.count) ?? [1])
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">
            Learning Progress
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Real analytics computed directly from your study sessions, quizzes,
            and topics.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => navigate("/practice")}>
            <Target className="h-4 w-4" /> Practice Arena
          </Button>
          <Button onClick={() => navigate("/chat?mode=EXAM_PREP")}>
            <Sparkles className="h-4 w-4" /> Exam Prep Tutor
          </Button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between text-[#94A3B8]">
            <span className="font-mono text-xs uppercase">Subjects & Topics</span>
            <BookOpen className="h-4 w-4 text-[#A78BFA]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#F8FAFC]">
            {overview?.subjects_count ?? 0}
          </p>
          <p className="mt-1 text-xs text-[#94A3B8]">
            {overview?.completed_topics_count ?? 0} of{" "}
            {overview?.topics_count ?? 0} topics mastered
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-[#94A3B8]">
            <span className="font-mono text-xs uppercase">Quiz Accuracy</span>
            <Target className="h-4 w-4 text-[#34D399]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#34D399]">
            {overview?.practice_sessions_count
              ? `${overview.average_quiz_score}%`
              : "—"}
          </p>
          <p className="mt-1 text-xs text-[#94A3B8]">
            {overview?.total_attempts ?? 0} attempts across{" "}
            {overview?.practice_sessions_count ?? 0} sessions
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-[#94A3B8]">
            <span className="font-mono text-xs uppercase">Tutor Interactions</span>
            <MessageSquare className="h-4 w-4 text-[#38BDF8]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#F8FAFC]">
            {overview?.messages_count ?? 0}
          </p>
          <p className="mt-1 text-xs text-[#94A3B8]">
            {overview?.conversations_count ?? 0} conversations ·{" "}
            {overview?.notes_count ?? 0} notes
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-[#94A3B8]">
            <span className="font-mono text-xs uppercase">Tracked Study Time</span>
            <Clock className="h-4 w-4 text-[#FBBF24]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#F8FAFC]">
            {formatStudyDuration(overview?.total_study_seconds ?? 0)}
          </p>
          <p className="mt-1 text-xs text-[#94A3B8]">
            {overview?.documents_count ?? 0} PDFs in workspace
          </p>
        </Card>
      </div>

      {/* 7-Day Activity & Subject Breakdown */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-semibold text-[#F8FAFC]">
              7-Day Learning Activity
            </h2>
            <Badge variant="cyan">ACTUAL EVENTS</Badge>
          </div>

          <div className="flex h-44 items-end justify-between gap-2 rounded-xl border border-[#263248] bg-[#0D1220] px-4 pt-6 pb-3">
            {(overview?.activity_by_day ?? []).map((day) => {
              const heightPct = Math.max(
                day.count > 0 ? 14 : 4,
                Math.round((day.count / maxDayCount) * 100)
              );
              const shortDate = day.date.slice(5);
              return (
                <div
                  key={day.date}
                  className="flex flex-1 flex-col items-center justify-end gap-2 h-full"
                >
                  <span className="font-mono text-[10px] text-[#94A3B8]">
                    {day.count}
                  </span>
                  <div className="flex w-full max-w-[34px] flex-1 items-end">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-t-lg transition-all duration-300 ${
                        day.count > 0
                          ? "bg-gradient-to-t from-[#8B5CF6] to-[#38BDF8]"
                          : "bg-[#172033]"
                      }`}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-[#64748B]">
                    {shortDate}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-semibold text-[#F8FAFC]">
              Subject Mastery
            </h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/subjects")}
            >
              Manage Subjects
            </Button>
          </div>

          {!overview || overview.subject_breakdown.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No subjects tracked yet"
              description="Add subjects and topics to track your mastery over time."
              action={
                <Button size="sm" onClick={() => navigate("/subjects")}>
                  Add Subject
                </Button>
              }
            />
          ) : (
            <div className="space-y-3.5">
              {overview.subject_breakdown.map((subj) => (
                <div
                  key={subj.id}
                  onClick={() => navigate(`/subjects/${subj.id}`)}
                  className="cursor-pointer rounded-xl border border-[#263248] bg-[#0D1220] p-3.5 hover:border-[#8B5CF6]/50 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: subj.color }}
                      />
                      <span className="truncate font-heading text-sm font-semibold text-[#F8FAFC]">
                        {subj.name}
                      </span>
                    </div>
                    <span className="font-mono text-xs text-[#94A3B8]">
                      {subj.completed_topics}/{subj.topics_count} topics ·{" "}
                      {subj.avg_mastery}%
                    </span>
                  </div>
                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#172033]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(0, subj.avg_mastery))}%`,
                        backgroundColor: subj.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Weak Topics & Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-semibold text-[#F8FAFC]">
              Revision Suggestions
            </h2>
            <Badge variant="warning">BASED ON QUIZZES &lt; 75%</Badge>
          </div>

          {!overview || overview.weak_topics.length === 0 ? (
            <EmptyState
              icon={AlertCircle}
              title="No weak topics flagged"
              description="Complete practice quizzes to get targeted revision recommendations when a score is below 75%."
            />
          ) : (
            <div className="space-y-3">
              {overview.weak_topics.map((wt, idx) => (
                <div
                  key={`${wt.topic_name}-${idx}`}
                  className="rounded-xl border border-[#FBBF24]/30 bg-[#0D1220] p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-heading text-sm font-semibold text-[#F8FAFC]">
                      {wt.topic_name}
                    </p>
                    <Badge variant="warning">{wt.score_percentage}%</Badge>
                  </div>
                  <p className="text-xs text-[#94A3B8]">{wt.suggestion}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        navigate(
                          `/chat?mode=EXPLAIN&q=${encodeURIComponent(
                            `Explain ${wt.topic_name} clearly from basics with examples.`
                          )}`
                        )
                      }
                    >
                      Explain Topic <ArrowRight className="h-3 w-3" />
                    </Button>
                    <Button
                      size="sm"
                      onClick={() =>
                        navigate(
                          `/practice?topicName=${encodeURIComponent(
                            wt.topic_name
                          )}&difficulty=${wt.difficulty}`
                        )
                      }
                    >
                      Retake Quiz
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-4">
          <h2 className="font-heading text-base font-semibold text-[#F8FAFC]">
            Recent Learning Activity
          </h2>

          {!overview || overview.recent_activities.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No activity recorded yet"
              description="Your tutor sessions, PDF uploads, notes, and quizzes appear here automatically."
            />
          ) : (
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {overview.recent_activities.map((act) => (
                <div
                  key={act.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#263248] bg-[#0D1220] p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#F8FAFC]">
                      {act.title}
                    </p>
                    <p className="font-mono text-[11px] text-[#64748B]">
                      {act.activity_type.replace(/_/g, " ")}
                      {act.duration_seconds > 0
                        ? ` · ${formatStudyDuration(act.duration_seconds)}`
                        : ""}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-[#64748B]">
                    {formatRelativeDate(act.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
