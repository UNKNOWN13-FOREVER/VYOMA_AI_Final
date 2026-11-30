import React, { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  Sparkles,
  Target,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Textarea,
} from "@/components/common";
import { subjectsApi } from "@/services/api";
import { useToastStore } from "@/store/toastStore";
import { Subject, Topic } from "@/types";

const SUBJECT_COLORS = ["#8B5CF6", "#38BDF8", "#34D399", "#FBBF24", "#FB7185", "#6366F1"];

export const SubjectsPage: React.FC = () => {
  const { subjectId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState(SUBJECT_COLORS[0]);
  const [topicTitle, setTopicTitle] = useState("");
  const [topicDesc, setTopicDesc] = useState("");

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects"],
    queryFn: subjectsApi.list,
  });

  const activeSubject: Subject | undefined =
    subjects.find((s) => s.id === subjectId) || subjects[0];

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await subjectsApi.create({
        name,
        code: code || undefined,
        description: description || undefined,
        color,
      });
      queryClient.invalidateQueries({ queryKey: ["subjects"] });
      setShowCreateModal(false);
      setName("");
      setCode("");
      setDescription("");
      navigate(`/subjects/${created.id}`);
      pushToast({ type: "success", title: `Created ${created.name}` });
    } catch (err) {
      pushToast({
        type: "error",
        title: "Failed to create subject",
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleDeleteSubject = async (id: string) => {
    try {
      await subjectsApi.remove(id);
      queryClient.invalidateQueries({ queryKey: ["subjects"] });
      navigate("/subjects");
      pushToast({ type: "success", title: "Subject deleted" });
    } catch {
      pushToast({ type: "error", title: "Could not delete subject" });
    }
  };

  const handleAddTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubject || !topicTitle.trim()) return;
    try {
      await subjectsApi.createTopic(activeSubject.id, {
        title: topicTitle.trim(),
        description: topicDesc.trim() || undefined,
      });
      setTopicTitle("");
      setTopicDesc("");
      queryClient.invalidateQueries({ queryKey: ["subjects"] });
      pushToast({ type: "success", title: "Topic added" });
    } catch {
      pushToast({ type: "error", title: "Could not add topic" });
    }
  };

  const toggleTopicComplete = async (topic: Topic) => {
    try {
      await subjectsApi.updateTopic(topic.id, {
        is_completed: !topic.is_completed,
        mastery_level: !topic.is_completed ? 100 : topic.mastery_level,
      });
      queryClient.invalidateQueries({ queryKey: ["subjects"] });
    } catch {
      pushToast({ type: "error", title: "Could not update topic" });
    }
  };

  const deleteTopic = async (topicId: string) => {
    try {
      await subjectsApi.removeTopic(topicId);
      queryClient.invalidateQueries({ queryKey: ["subjects"] });
    } catch {
      pushToast({ type: "error", title: "Could not delete topic" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">
            My Subjects
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Organize courses, syllabus topics, mastery progress, and direct AI tutoring.
          </p>
        </div>
        <Button onClick={() => setShowCreateModal(true)}>
          <Plus className="h-4 w-4" /> New Subject
        </Button>
      </div>

      {subjects.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No subjects added yet"
          description="Create your first subject (e.g., Physics, Organic Chemistry, Calculus) to organize topics, notes, and practice."
          action={
            <Button onClick={() => setShowCreateModal(true)}>
              <Plus className="h-4 w-4" /> Create First Subject
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          {/* Subject List */}
          <div className="space-y-2.5">
            {subjects.map((s) => (
              <Card
                key={s.id}
                interactive
                onClick={() => navigate(`/subjects/${s.id}`)}
                className={`p-4 ${
                  activeSubject?.id === s.id ? "border-[#8B5CF6]" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: s.color }}
                    />
                    <div className="min-w-0">
                      <p className="truncate font-heading text-sm font-semibold text-[#F8FAFC]">
                        {s.name}
                      </p>
                      {s.code && (
                        <p className="font-mono text-[10px] text-[#64748B]">
                          {s.code}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete ${s.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteSubject(s.id);
                    }}
                    className="rounded-lg p-1 text-[#64748B] hover:text-[#FB7185]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-2 font-mono text-[11px] text-[#94A3B8]">
                  {s.topic_count} topics · {s.note_count} notes · {s.document_count} PDFs
                </p>
              </Card>
            ))}
          </div>

          {/* Active Subject Workspace */}
          {activeSubject && (
            <Card className="p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#263248] pb-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3.5 w-3.5 rounded-full"
                      style={{ backgroundColor: activeSubject.color }}
                    />
                    <h2 className="font-display text-xl font-bold text-[#F8FAFC]">
                      {activeSubject.name}
                    </h2>
                    {activeSubject.code && (
                      <Badge variant="default">{activeSubject.code}</Badge>
                    )}
                  </div>
                  {activeSubject.description && (
                    <p className="mt-1.5 text-sm text-[#94A3B8]">
                      {activeSubject.description}
                    </p>
                  )}
                </div>
                <Button
                  size="sm"
                  onClick={() => navigate(`/chat?subject=${activeSubject.id}`)}
                >
                  <Sparkles className="h-3.5 w-3.5" /> Study with AI Tutor
                </Button>
              </div>

              {/* Add Topic Form */}
              <form
                onSubmit={handleAddTopic}
                className="flex flex-col gap-2 sm:flex-row"
              >
                <input
                  type="text"
                  value={topicTitle}
                  onChange={(e) => setTopicTitle(e.target.value)}
                  placeholder="Add a syllabus topic (e.g., Thermodynamics Laws)..."
                  className="h-10 flex-1 rounded-xl border border-[#263248] bg-[#0D1220] px-3.5 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#8B5CF6] focus:outline-none"
                />
                <Button type="submit" variant="secondary">
                  <Plus className="h-4 w-4" /> Add Topic
                </Button>
              </form>

              {/* Topics List */}
              {activeSubject.topics.length === 0 ? (
                <EmptyState
                  icon={BookOpen}
                  title="No topics in this subject"
                  description="Add topics above to track mastery and jump directly into AI explanations or quizzes."
                />
              ) : (
                <div className="space-y-2.5">
                  {activeSubject.topics.map((t) => (
                    <div
                      key={t.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#263248] bg-[#0D1220] p-3.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => toggleTopicComplete(t)}
                          aria-label="Toggle topic completed"
                          className="text-[#34D399]"
                        >
                          {t.is_completed ? (
                            <CheckCircle2 className="h-5 w-5" />
                          ) : (
                            <Circle className="h-5 w-5 text-[#64748B]" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <p
                            className={`font-heading text-sm font-medium ${
                              t.is_completed
                                ? "text-[#94A3B8] line-through"
                                : "text-[#F8FAFC]"
                            }`}
                          >
                            {t.title}
                          </p>
                          <p className="font-mono text-[10px] text-[#64748B]">
                            Mastery: {Math.round(t.mastery_level)}%
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            navigate(
                              `/chat?subject=${activeSubject.id}&q=${encodeURIComponent(
                                `Explain ${t.title} in ${activeSubject.name}`
                              )}`
                            )
                          }
                        >
                          <Sparkles className="h-3.5 w-3.5 text-[#A78BFA]" /> Explain
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            navigate(
                              `/practice?topic=${encodeURIComponent(t.title)}&subject=${activeSubject.id}`
                            )
                          }
                        >
                          <Target className="h-3.5 w-3.5 text-[#38BDF8]" /> Practice
                        </Button>
                        <button
                          type="button"
                          onClick={() => deleteTopic(t.id)}
                          aria-label={`Delete ${t.title}`}
                          className="rounded-lg p-1.5 text-[#64748B] hover:text-[#FB7185]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </div>
      )}

      <Modal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create New Subject"
        subtitle="Add a subject to organize your notes, PDFs, and practice quizzes."
      >
        <form onSubmit={handleCreateSubject} className="space-y-4">
          <Input
            label="Subject Name"
            required
            placeholder="e.g., Physics"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            label="Course Code (Optional)"
            placeholder="e.g., PHY101"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <Textarea
            label="Description (Optional)"
            rows={3}
            placeholder="Core chapters and goals..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className="space-y-1.5">
            <span className="block font-heading text-xs font-medium text-[#94A3B8]">
              Accent Color
            </span>
            <div className="flex gap-2">
              {SUBJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-7 w-7 rounded-full border-2 transition-transform ${
                    color === c ? "scale-110 border-white" : "border-transparent"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowCreateModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Create Subject</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
