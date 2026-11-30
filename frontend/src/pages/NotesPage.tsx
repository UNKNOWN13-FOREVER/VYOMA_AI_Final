import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  FileText,
  Sparkles,
  Plus,
  Search,
  Trash2,
  Edit3,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  LanguageSelector,
  Modal,
  Select,
  Textarea,
} from "@/components/common";
import { MarkdownRenderer } from "@/components/chat/MarkdownRenderer";
import { notesApi, subjectsApi } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { useToastStore } from "@/store/toastStore";
import { LanguageCode, StudyNoteItem } from "@/types";
import { formatRelativeDate } from "@/utils/cn";

export const NotesPage: React.FC = () => {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const activeLanguage = useAuthStore((s) => s.activeLanguage);

  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [selectedNote, setSelectedNote] = useState<StudyNoteItem | null>(null);
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  // AI generator fields
  const [genTopic, setGenTopic] = useState("");
  const [genSubjectId, setGenSubjectId] = useState("");
  const [genLang, setGenLang] = useState<LanguageCode>(activeLanguage);
  const [generating, setGenerating] = useState(false);

  // Manual create/edit fields
  const [editingId, setEditingId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteSubjectId, setNoteSubjectId] = useState("");

  const { data: notes = [] } = useQuery({
    queryKey: ["notes", search, subjectFilter],
    queryFn: () =>
      notesApi.list(search || undefined, subjectFilter || undefined),
  });
  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects"],
    queryFn: subjectsApi.list,
  });

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!genTopic.trim()) return;
    setGenerating(true);
    try {
      const created = await notesApi.generate({
        topic: genTopic.trim(),
        subject_id: genSubjectId || null,
        language: genLang,
      });
      queryClient.invalidateQueries({ queryKey: ["notes"] });
      queryClient.invalidateQueries({ queryKey: ["progress-overview"] });
      setSelectedNote(created);
      setShowGenerateModal(false);
      setGenTopic("");
      pushToast({ type: "success", title: "AI study notes generated" });
    } catch (err) {
      pushToast({
        type: "error",
        title: "Note generation failed",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setGenerating(false);
    }
  };

  const openCreateModal = () => {
    setEditingId(null);
    setNoteTitle("");
    setNoteContent("");
    setNoteSubjectId(subjectFilter || "");
    setShowEditModal(true);
  };

  const openEditModal = (note: StudyNoteItem) => {
    setEditingId(note.id);
    setNoteTitle(note.title);
    setNoteContent(note.content);
    setNoteSubjectId(note.subject_id || "");
    setShowEditModal(true);
  };

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        const updated = await notesApi.update(editingId, {
          title: noteTitle,
          content: noteContent,
          subject_id: noteSubjectId || null,
        });
        setSelectedNote(updated);
        pushToast({ type: "success", title: "Note updated" });
      } else {
        const created = await notesApi.create({
          title: noteTitle,
          content: noteContent,
          subject_id: noteSubjectId || null,
          language: activeLanguage,
        });
        setSelectedNote(created);
        pushToast({ type: "success", title: "Note saved" });
      }
      queryClient.invalidateQueries({ queryKey: ["notes"] });
      setShowEditModal(false);
    } catch {
      pushToast({ type: "error", title: "Could not save note" });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await notesApi.remove(id);
      if (selectedNote?.id === id) setSelectedNote(null);
      queryClient.invalidateQueries({ queryKey: ["notes"] });
      pushToast({ type: "success", title: "Note deleted" });
    } catch {
      pushToast({ type: "error", title: "Could not delete note" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">
            Study Notes
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Create, edit, and AI-generate structured Markdown notes with formulas and tables.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button variant="secondary" onClick={openCreateModal}>
            <Plus className="h-4 w-4" /> Write Note
          </Button>
          <Button onClick={() => setShowGenerateModal(true)}>
            <Sparkles className="h-4 w-4" /> Generate with AI
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes by title or content..."
            className="h-10 w-full rounded-xl border border-[#263248] bg-[#0D1220] pl-10 pr-4 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#8B5CF6] focus:outline-none"
          />
        </div>
        <Select
          aria-label="Filter notes by subject"
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="sm:w-56"
        >
          <option value="">All Subjects</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
      </div>

      {notes.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No study notes yet"
          description="Generate structured notes on any topic using VYOMA AI or write your own Markdown notes."
          action={
            <Button onClick={() => setShowGenerateModal(true)}>
              <Sparkles className="h-4 w-4" /> Generate AI Notes
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
          <div className="space-y-2.5">
            {notes.map((n) => (
              <Card
                key={n.id}
                interactive
                onClick={() => setSelectedNote(n)}
                className={`p-4 ${
                  selectedNote?.id === n.id ? "border-[#8B5CF6]" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-heading text-sm font-semibold text-[#F8FAFC] line-clamp-1">
                    {n.title}
                  </p>
                  <Badge variant={n.is_ai_generated ? "accent" : "default"}>
                    {n.is_ai_generated ? "AI" : "MANUAL"}
                  </Badge>
                </div>
                <p className="mt-1.5 font-mono text-[10px] text-[#64748B]">
                  {n.language.toUpperCase()} · {formatRelativeDate(n.updated_at)}
                </p>
              </Card>
            ))}
          </div>

          <Card className="p-6 min-h-[420px]">
            {!selectedNote ? (
              <EmptyState
                icon={FileText}
                title="Select a study note"
                description="Choose any note from the list to read equations, tables, and summaries."
                className="h-full border-none bg-transparent"
              />
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#263248] pb-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#F8FAFC]">
                      {selectedNote.title}
                    </h2>
                    <p className="mt-1 font-mono text-[11px] text-[#64748B]">
                      Updated {formatRelativeDate(selectedNote.updated_at)} · Language:{" "}
                      {selectedNote.language.toUpperCase()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => openEditModal(selectedNote)}
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => handleDelete(selectedNote.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </Button>
                  </div>
                </div>
                <MarkdownRenderer content={selectedNote.content} />
              </div>
            )}
          </Card>
        </div>
      )}

      {/* AI Generate Modal */}
      <Modal
        open={showGenerateModal}
        onClose={() => setShowGenerateModal(false)}
        title="Generate AI Study Notes"
        subtitle="VYOMA creates definitions, formulas, tables, examples, and memory tricks."
      >
        <form onSubmit={handleGenerate} className="space-y-4">
          <Input
            label="Topic"
            required
            placeholder="e.g., Electromagnetic Induction"
            value={genTopic}
            onChange={(e) => setGenTopic(e.target.value)}
          />
          <Select
            label="Subject (Optional)"
            value={genSubjectId}
            onChange={(e) => setGenSubjectId(e.target.value)}
          >
            <option value="">None</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
          <div className="space-y-1.5">
            <span className="block font-heading text-xs font-medium text-[#94A3B8]">
              Language
            </span>
            <LanguageSelector value={genLang} onChange={setGenLang} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowGenerateModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={generating}>
              <Sparkles className="h-4 w-4" /> Generate Notes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Manual Edit/Create Modal */}
      <Modal
        open={showEditModal}
        onClose={() => setShowEditModal(false)}
        title={editingId ? "Edit Study Note" : "Create Study Note"}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveManual} className="space-y-4">
          <Input
            label="Title"
            required
            value={noteTitle}
            onChange={(e) => setNoteTitle(e.target.value)}
          />
          <Select
            label="Subject (Optional)"
            value={noteSubjectId}
            onChange={(e) => setNoteSubjectId(e.target.value)}
          >
            <option value="">None</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
          <Textarea
            label="Content (Markdown & LaTeX supported)"
            required
            rows={10}
            value={noteContent}
            onChange={(e) => setNoteContent(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowEditModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Note</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
