import React, { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Upload,
  FileText,
  Trash2,
  Search,
  Send,
  AlertTriangle,
  MessageSquare,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Select,
} from "@/components/common";
import { MarkdownRenderer } from "@/components/chat/MarkdownRenderer";
import { documentsApi, subjectsApi } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { useToastStore } from "@/store/toastStore";
import { DocumentItem } from "@/types";
import { formatBytes, formatRelativeDate } from "@/utils/cn";

export const WorkspacePage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const activeLanguage = useAuthStore((s) => s.activeLanguage);

  const [search, setSearch] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [activeDoc, setActiveDoc] = useState<DocumentItem | null>(null);
  const [docQuestion, setDocQuestion] = useState("");
  const [docAnswer, setDocAnswer] = useState<{
    reply: string;
    conversation_id: string;
  } | null>(null);
  const [asking, setAsking] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { data: documents = [], isLoading } = useQuery({
    queryKey: ["documents", search],
    queryFn: () => documentsApi.list(search || undefined),
  });
  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects"],
    queryFn: subjectsApi.list,
  });

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setUploading(true);
    try {
      const uploaded = await documentsApi.upload(
        file,
        selectedSubject || undefined
      );
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["progress-overview"] });
      setActiveDoc(uploaded);
      setDocAnswer(null);
      pushToast({
        type: uploaded.processing_status === "completed" ? "success" : "info",
        title:
          uploaded.processing_status === "completed"
            ? "PDF processed successfully"
            : `PDF status: ${uploaded.processing_status}`,
        description: uploaded.error_message || `${uploaded.page_count} pages extracted.`,
      });
    } catch (err) {
      pushToast({
        type: "error",
        title: "Upload failed",
        description: err instanceof Error ? err.message : "Could not upload PDF.",
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDelete = async (doc: DocumentItem) => {
    try {
      await documentsApi.remove(doc.id);
      if (activeDoc?.id === doc.id) {
        setActiveDoc(null);
        setDocAnswer(null);
      }
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      pushToast({ type: "success", title: "Document deleted" });
    } catch {
      pushToast({ type: "error", title: "Could not delete document" });
    }
  };

  const handleAskDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoc || !docQuestion.trim()) return;
    setAsking(true);
    try {
      const res = await documentsApi.ask(activeDoc.id, {
        question: docQuestion.trim(),
        language: activeLanguage,
        learning_mode: "EXPLAIN",
      });
      setDocAnswer(res);
      setDocQuestion("");
    } catch (err) {
      pushToast({
        type: "error",
        title: "Could not query document",
        description: err instanceof Error ? err.message : "Request failed",
      });
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">
            Personal Workspace
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Upload PDF textbooks or notes, inspect extracted text, and ask VYOMA questions grounded in your material.
          </p>
        </div>
      </div>

      {/* Upload Dropzone */}
      <Card
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleUploadFiles(e.dataTransfer.files);
        }}
        className={`border-dashed p-6 transition-colors ${
          dragOver
            ? "border-[#38BDF8] bg-[#38BDF8]/10"
            : "border-[#263248] bg-[#0D1220]/80"
        }`}
      >
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#263248] bg-[#172033] text-[#38BDF8]">
              <Upload className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-heading text-base font-semibold text-[#F8FAFC]">
                Drop a PDF study document here
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Text-based PDFs up to 20 MB. Scanned-image PDFs without embedded text are flagged honestly (OCR not enabled).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Select
              aria-label="Link to subject"
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-44"
            >
              <option value="">No subject link</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={(e) => handleUploadFiles(e.target.files)}
            />
            <Button
              loading={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" /> Select PDF
            </Button>
          </div>
        </div>
      </Card>

      {/* Search + Document Grid & Reader */}
      <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr]">
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search uploaded PDFs..."
              className="h-10 w-full rounded-xl border border-[#263248] bg-[#0D1220] pl-10 pr-4 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#8B5CF6] focus:outline-none"
            />
          </div>

          {!isLoading && documents.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No documents uploaded yet"
              description="Upload a chapter or assignment PDF above to start extracting and studying."
            />
          ) : (
            <div className="space-y-3">
              {documents.map((doc) => (
                <Card
                  key={doc.id}
                  interactive
                  onClick={async () => {
                    try {
                      const detail = await documentsApi.get(doc.id);
                      setActiveDoc(detail);
                      setDocAnswer(null);
                    } catch {
                      setActiveDoc(doc);
                    }
                  }}
                  className={`p-4 ${
                    activeDoc?.id === doc.id ? "border-[#8B5CF6]" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-heading text-sm font-semibold text-[#F8FAFC]">
                        {doc.original_filename}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-[#64748B]">
                        {formatBytes(doc.file_size_bytes)} · {doc.page_count} pages ·{" "}
                        {doc.word_count} words · {formatRelativeDate(doc.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge
                        variant={
                          doc.processing_status === "completed"
                            ? "success"
                            : doc.processing_status === "scanned_no_text"
                              ? "warning"
                              : "error"
                        }
                      >
                        {doc.processing_status}
                      </Badge>
                      <button
                        type="button"
                        aria-label={`Delete ${doc.original_filename}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(doc);
                        }}
                        className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#FB7185]/15 hover:text-[#FB7185]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {doc.summary && (
                    <p className="mt-2 line-clamp-2 text-xs text-[#94A3B8]">
                      {doc.summary}
                    </p>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Selected Document Q&A Panel */}
        <Card className="p-5 flex flex-col gap-4 min-h-[420px]">
          {!activeDoc ? (
            <EmptyState
              icon={MessageSquare}
              title="Select a document"
              description="Click any PDF on the left to inspect its extracted preview and ask VYOMA AI questions about it."
              className="h-full border-none bg-transparent"
            />
          ) : (
            <>
              <div className="border-b border-[#263248] pb-3 flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-heading text-base font-semibold text-[#F8FAFC]">
                    {activeDoc.original_filename}
                  </h3>
                  <p className="font-mono text-[11px] text-[#64748B]">
                    {activeDoc.page_count} pages · {activeDoc.word_count} words
                  </p>
                </div>
                {activeDoc.processing_status === "completed" && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => navigate(`/chat?doc=${activeDoc.id}`)}
                  >
                    Open in AI Tutor
                  </Button>
                )}
              </div>

              {activeDoc.processing_status !== "completed" ? (
                <div className="rounded-xl border border-[#FBBF24]/40 bg-[#FBBF24]/10 p-4 text-sm text-[#FBBF24] flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-heading font-semibold">
                      Text extraction status: {activeDoc.processing_status}
                    </p>
                    <p className="mt-1 text-xs text-[#F8FAFC]/80">
                      {activeDoc.error_message ||
                        "No text could be extracted from this PDF."}
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <form onSubmit={handleAskDocument} className="flex gap-2">
                    <input
                      type="text"
                      value={docQuestion}
                      onChange={(e) => setDocQuestion(e.target.value)}
                      placeholder="Ask a question about this PDF..."
                      className="h-10 flex-1 rounded-xl border border-[#263248] bg-[#0D1220] px-3.5 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#8B5CF6] focus:outline-none"
                    />
                    <Button type="submit" loading={asking}>
                      <Send className="h-4 w-4" /> Ask
                    </Button>
                  </form>

                  {docAnswer && (
                    <div className="rounded-xl border border-[#8B5CF6]/40 bg-[#0D1220] p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <Badge variant="accent">AI Document Answer</Badge>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            navigate(`/chat/${docAnswer.conversation_id}`)
                          }
                        >
                          Continue in Chat
                        </Button>
                      </div>
                      <MarkdownRenderer content={docAnswer.reply} />
                    </div>
                  )}

                  {activeDoc.extracted_text && (
                    <div className="flex-1 overflow-y-auto rounded-xl border border-[#263248] bg-[#080B14] p-3.5 max-h-72">
                      <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-[#64748B]">
                        Extracted Text Preview
                      </p>
                      <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#94A3B8]">
                        {activeDoc.extracted_text.slice(0, 4000)}
                      </pre>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </Card>
      </div>
    </div>
  );
};
