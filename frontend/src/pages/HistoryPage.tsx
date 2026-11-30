import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  History,
  Search,
  MessageSquare,
  Mic,
  Trash2,
  Edit3,
  Check,
  X,
  Plus,
} from "lucide-react";
import { Badge, Button, Card, EmptyState, Skeleton } from "@/components/common";
import { conversationsApi } from "@/services/api";
import { useToastStore } from "@/store/toastStore";
import { ConversationItem } from "@/types";
import { formatRelativeDate } from "@/utils/cn";
import { getLanguageInfo } from "@/utils/constants";

export const HistoryPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);

  const [search, setSearch] = useState(searchParams.get("q") || "");
  const [channelFilter, setChannelFilter] = useState<
    "all" | "chat" | "voice" | "mixed"
  >("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");

  const { data: conversations = [], isLoading } = useQuery({
    queryKey: ["conversations", search],
    queryFn: () => conversationsApi.list(search || undefined),
  });

  const filtered = conversations.filter((c) =>
    channelFilter === "all" ? true : c.source_channel === channelFilter
  );

  const handleDelete = async (conv: ConversationItem) => {
    try {
      await conversationsApi.remove(conv.id);
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      queryClient.invalidateQueries({ queryKey: ["progress-overview"] });
      pushToast({ type: "success", title: "Conversation deleted" });
    } catch {
      pushToast({ type: "error", title: "Failed to delete conversation" });
    }
  };

  const handleSaveRename = async (id: string) => {
    if (!draftTitle.trim()) return;
    try {
      await conversationsApi.update(id, { title: draftTitle.trim() });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      setEditingId(null);
      pushToast({ type: "success", title: "Conversation renamed" });
    } catch {
      pushToast({ type: "error", title: "Could not rename conversation" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">
            Chat History
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Continue any text or voice conversation seamlessly across modes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => navigate("/voice")}>
            <Mic className="h-4 w-4 text-[#38BDF8]" /> New Voice Session
          </Button>
          <Button onClick={() => navigate("/chat")}>
            <Plus className="h-4 w-4" /> New Chat
          </Button>
        </div>
      </div>

      {/* Search & Channel Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search conversations by title..."
            className="h-10 w-full rounded-xl border border-[#263248] bg-[#0D1220] pl-9 pr-3 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#8B5CF6] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {(["all", "chat", "voice", "mixed"] as const).map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setChannelFilter(ch)}
              className={`rounded-xl border px-3 py-1.5 font-heading text-xs font-medium capitalize transition-colors ${
                channelFilter === ch
                  ? "border-[#8B5CF6] bg-[#8B5CF6]/20 text-[#F8FAFC]"
                  : "border-[#263248] bg-[#111827] text-[#94A3B8] hover:text-[#F8FAFC]"
              }`}
            >
              {ch}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={History}
          title="No matching conversations"
          description="Start a new chat or voice session with VYOMA AI to build your learning history."
          action={
            <Button onClick={() => navigate("/voice")}>
              <Mic className="h-4 w-4" /> Start Voice Session
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((conv) => {
            const lang = getLanguageInfo(conv.language);
            const isEditing = editingId === conv.id;

            return (
              <Card
                key={conv.id}
                className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        className="h-8 flex-1 rounded-lg border border-[#8B5CF6] bg-[#080B14] px-2.5 text-sm text-[#F8FAFC] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveRename(conv.id)}
                        aria-label="Save title"
                        className="rounded-lg bg-[#34D399]/15 p-1.5 text-[#34D399]"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        aria-label="Cancel rename"
                        className="rounded-lg bg-[#172033] p-1.5 text-[#94A3B8]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => navigate(`/chat/${conv.id}`)}
                        className="truncate font-heading text-base font-semibold text-[#F8FAFC] hover:text-[#A78BFA] text-left"
                      >
                        {conv.title}
                      </button>
                      <Badge
                        variant={
                          conv.source_channel === "voice" ? "cyan" : "accent"
                        }
                      >
                        {conv.source_channel.toUpperCase()}
                      </Badge>
                      <Badge>{conv.learning_mode}</Badge>
                      <Badge>{lang.nativeName}</Badge>
                    </div>
                  )}

                  <p className="truncate text-sm text-[#94A3B8]">
                    {conv.last_message_preview || "Empty conversation"}
                  </p>
                  <p className="font-mono text-[11px] text-[#64748B]">
                    {conv.message_count} messages · Updated{" "}
                    {formatRelativeDate(conv.updated_at)}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => navigate(`/chat/${conv.id}`)}
                  >
                    <MessageSquare className="h-3.5 w-3.5" /> Open Chat
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(`/voice?conversation=${conv.id}`)}
                  >
                    <Mic className="h-3.5 w-3.5 text-[#38BDF8]" /> Voice
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(conv.id);
                      setDraftTitle(conv.title);
                    }}
                    title="Rename conversation"
                    aria-label="Rename conversation"
                    className="rounded-lg p-2 text-[#94A3B8] hover:bg-[#172033] hover:text-[#F8FAFC]"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(conv)}
                    title="Delete conversation"
                    aria-label="Delete conversation"
                    className="rounded-lg p-2 text-[#64748B] hover:bg-[#FB7185]/15 hover:text-[#FB7185]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
