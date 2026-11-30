import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Send,
  Mic,
  MicOff,
  Square,
  Volume2,
  BookmarkPlus,
  Copy,
  Check,
  Sparkles,
  Plus,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  LanguageSelector,
} from "@/components/common";
import { MarkdownRenderer } from "@/components/chat/MarkdownRenderer";
import {
  aiApi,
  conversationsApi,
  documentsApi,
  notesApi,
  streamChatTurn,
  subjectsApi,
} from "@/services/api";
import {
  BrowserSpeechRecognitionAdapter,
  BrowserSpeechSynthesisAdapter,
} from "@/services/voice";
import { useAuthStore } from "@/store/authStore";
import { useToastStore } from "@/store/toastStore";
import {
  DEPTH_OPTIONS,
  DIFFICULTY_OPTIONS,
  LEARNING_MODES,
  getLanguageInfo,
} from "@/utils/constants";
import {
  DifficultyLevel,
  ExplanationDepth,
  LanguageCode,
  LearningMode,
  MessageItem,
} from "@/types";

const chatStt = new BrowserSpeechRecognitionAdapter();
const chatTts = new BrowserSpeechSynthesisAdapter();

export const ChatPage: React.FC = () => {
  const { conversationId: routeConvId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const { user, activeLanguage } = useAuthStore();

  const [conversationId, setConversationId] = useState<string | null>(
    routeConvId ?? null
  );
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [streamingText, setStreamingText] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [input, setInput] = useState(searchParams.get("q") || "");
  const [language, setLanguage] = useState<LanguageCode>(activeLanguage);
  const [learningMode, setLearningMode] = useState<LearningMode>(
    (searchParams.get("mode") as LearningMode) || "EXPLAIN"
  );
  const [depth, setDepth] = useState<ExplanationDepth>(
    user?.preferences?.explanation_depth ?? "balanced"
  );
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("medium");
  const [subjectId, setSubjectId] = useState<string>(
    searchParams.get("subject") || ""
  );
  const [documentId, setDocumentId] = useState<string>(
    searchParams.get("doc") || ""
  );
  const [modelId, setModelId] = useState<string>(
    user?.preferences?.preferred_model ?? ""
  );
  const [isListening, setIsListening] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const { data: aiStatus } = useQuery({
    queryKey: ["ai-status"],
    queryFn: aiApi.status,
  });
  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects"],
    queryFn: subjectsApi.list,
  });
  const { data: documents = [] } = useQuery({
    queryKey: ["documents"],
    queryFn: () => documentsApi.list(),
  });

  useEffect(() => {
    setConversationId(routeConvId ?? null);
    if (!routeConvId) {
      setMessages([]);
      return;
    }
    conversationsApi
      .get(routeConvId)
      .then((conv) => {
        setMessages(conv.messages ?? []);
        setLanguage(conv.language);
        setLearningMode(conv.learning_mode);
        if (conv.subject_id) setSubjectId(conv.subject_id);
        if (conv.document_id) setDocumentId(conv.document_id);
      })
      .catch(() => {
        pushToast({ type: "error", title: "Could not load conversation" });
      });
  }, [routeConvId, pushToast]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingText]);

  useEffect(() => {
    return () => {
      chatStt.abort();
      chatTts.stop();
      abortRef.current?.abort();
    };
  }, []);

  const handleSend = async (e?: React.FormEvent, overrideText?: string) => {
    e?.preventDefault();
    const content = (overrideText ?? input).trim();
    if (!content || isStreaming) return;

    const tempUserMsg: MessageItem = {
      id: `temp-${Date.now()}`,
      conversation_id: conversationId || "pending",
      role: "user",
      content,
      input_mode: "text",
      language,
      learning_mode: learningMode,
      model_used: null,
      tokens_used: null,
      latency_ms: null,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, tempUserMsg]);
    setInput("");
    setStreamingText("");
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;
    let accumulated = "";
    let activeConvId = conversationId;

    await streamChatTurn(
      {
        message: content,
        conversation_id: conversationId,
        subject_id: subjectId || null,
        document_id: documentId || null,
        language,
        learning_mode: learningMode,
        depth,
        difficulty,
        input_mode: "text",
        model_id: modelId || null,
      },
      {
        onMeta: (meta) => {
          activeConvId = meta.conversation_id;
          if (!conversationId) {
            setConversationId(meta.conversation_id);
            navigate(`/chat/${meta.conversation_id}`, { replace: true });
          }
        },
        onDelta: (delta) => {
          accumulated += delta;
          setStreamingText(accumulated);
        },
        onDone: (done) => {
          setIsStreaming(false);
          setStreamingText("");
          const assistantMsg: MessageItem = {
            id: done.assistant_message_id,
            conversation_id: done.conversation_id,
            role: "assistant",
            content: accumulated,
            input_mode: "text",
            language,
            learning_mode: learningMode,
            model_used: modelId || aiStatus?.default_model || null,
            tokens_used: null,
            latency_ms: done.latency_ms,
            created_at: new Date().toISOString(),
          };
          setMessages((prev) => [...prev, assistantMsg]);
          queryClient.invalidateQueries({ queryKey: ["conversations"] });
          queryClient.invalidateQueries({ queryKey: ["progress-overview"] });
        },
        onError: (errMsg) => {
          setIsStreaming(false);
          setStreamingText("");
          pushToast({
            type: "error",
            title: "AI Tutor Error",
            description: errMsg,
          });
          if (activeConvId && !conversationId) {
            setConversationId(activeConvId);
          }
        },
      },
      controller.signal
    );
  };

  const toggleMic = () => {
    if (isListening) {
      chatStt.stop();
      setIsListening(false);
      return;
    }
    if (!chatStt.isSupported()) {
      pushToast({
        type: "info",
        title: "Voice input unavailable",
        description: "Speech recognition is not supported in this browser.",
      });
      return;
    }
    setIsListening(true);
    chatStt.start(language, {
      onInterimResult: (t) => setInput(t),
      onFinalResult: (t) => setInput(t),
      onError: (msg) => {
        setIsListening(false);
        pushToast({ type: "error", title: "Microphone error", description: msg });
      },
      onEnd: () => setIsListening(false),
    });
  };

  const toggleSpeakMessage = (msg: MessageItem) => {
    if (speakingMsgId === msg.id) {
      chatTts.stop();
      setSpeakingMsgId(null);
      return;
    }
    setSpeakingMsgId(msg.id);
    chatTts.speak(msg.content, {
      language: msg.language,
      rate: user?.preferences?.speech_rate ?? 1.0,
      pitch: user?.preferences?.speech_pitch ?? 1.0,
      onEnd: () => setSpeakingMsgId(null),
      onError: () => setSpeakingMsgId(null),
    });
  };

  const saveAsNote = async (msg: MessageItem) => {
    try {
      await notesApi.create({
        title: msg.content.replace(/[#*`]/g, "").slice(0, 70) || "AI Tutor Note",
        content: msg.content,
        subject_id: subjectId || null,
        language: msg.language,
      });
      queryClient.invalidateQueries({ queryKey: ["notes"] });
      pushToast({ type: "success", title: "Saved to Study Notes" });
    } catch {
      pushToast({ type: "error", title: "Could not save note" });
    }
  };

  const copyContent = (msg: MessageItem) => {
    navigator.clipboard.writeText(msg.content);
    setCopiedId(msg.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const langInfo = getLanguageInfo(language);

  return (
    <div className="flex h-[calc(100vh-7.5rem)] flex-col gap-4">
      {/* Learning Mode & Context Bar */}
      <Card className="p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {LEARNING_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setLearningMode(m.id)}
                title={m.shortDesc}
                className={`rounded-xl px-3 py-1.5 font-heading text-xs font-medium transition-all ${
                  learningMode === m.id
                    ? "bg-[#8B5CF6] text-white shadow-[0_0_16px_-4px_rgba(139,92,246,0.65)]"
                    : "border border-[#263248] bg-[#0D1220] text-[#94A3B8] hover:text-[#F8FAFC]"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <LanguageSelector
              value={language}
              onChange={setLanguage}
              compact
            />
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setConversationId(null);
                setMessages([]);
                navigate("/chat");
              }}
            >
              <Plus className="h-3.5 w-3.5" /> New Chat
            </Button>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <select
            aria-label="Subject context"
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="h-9 rounded-xl border border-[#263248] bg-[#0D1220] px-3 text-xs text-[#F8FAFC]"
          >
            <option value="">All Subjects (General)</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                Subject: {s.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Document context"
            value={documentId}
            onChange={(e) => setDocumentId(e.target.value)}
            className="h-9 rounded-xl border border-[#263248] bg-[#0D1220] px-3 text-xs text-[#F8FAFC]"
          >
            <option value="">No PDF Attached</option>
            {documents
              .filter((d) => d.processing_status === "completed")
              .map((d) => (
                <option key={d.id} value={d.id}>
                  PDF: {d.original_filename}
                </option>
              ))}
          </select>

          <select
            aria-label="Explanation depth"
            value={depth}
            onChange={(e) => setDepth(e.target.value as ExplanationDepth)}
            className="h-9 rounded-xl border border-[#263248] bg-[#0D1220] px-3 text-xs text-[#F8FAFC]"
          >
            {DEPTH_OPTIONS.map((d) => (
              <option key={d.id} value={d.id}>
                Depth: {d.label}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              aria-label="Difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
              className="h-9 w-1/2 rounded-xl border border-[#263248] bg-[#0D1220] px-2.5 text-xs text-[#F8FAFC]"
            >
              {DIFFICULTY_OPTIONS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>

            <select
              aria-label="AI Model"
              value={modelId}
              onChange={(e) => setModelId(e.target.value)}
              className="h-9 w-1/2 rounded-xl border border-[#263248] bg-[#0D1220] px-2.5 text-xs text-[#F8FAFC]"
            >
              <option value="">Default Model</option>
              {(aiStatus?.available_models ?? []).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      {/* Messages Area */}
      <Card className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
        {messages.length === 0 && !isStreaming ? (
          <EmptyState
            icon={Sparkles}
            title={`VYOMA AI Tutor — ${LEARNING_MODES.find((m) => m.id === learningMode)?.label}`}
            description={`Ask any question in ${langInfo.name} (${langInfo.nativeName}). Attach a PDF or choose a subject above for tailored explanations.`}
            className="h-full border-none bg-transparent"
          />
        ) : (
          <>
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-3xl rounded-2xl px-4 py-3.5 ${
                    msg.role === "user"
                      ? "bg-gradient-to-br from-[#8B5CF6]/25 to-[#6366F1]/20 border border-[#8B5CF6]/40 text-[#F8FAFC]"
                      : "bg-[#0D1220] border border-[#263248] text-[#F8FAFC] w-full"
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-3">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                      {msg.role === "user"
                        ? `YOU · ${msg.input_mode.toUpperCase()}`
                        : `VYOMA · ${msg.learning_mode}`}
                    </span>
                    {msg.role === "assistant" && msg.latency_ms && (
                      <span className="font-mono text-[10px] text-[#64748B]">
                        {msg.latency_ms}ms
                      </span>
                    )}
                  </div>

                  {msg.role === "user" ? (
                    <p className="whitespace-pre-wrap text-sm leading-relaxed">
                      {msg.content}
                    </p>
                  ) : (
                    <>
                      <MarkdownRenderer content={msg.content} />
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#263248] pt-2.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => toggleSpeakMessage(msg)}
                        >
                          {speakingMsgId === msg.id ? (
                            <>
                              <Square className="h-3.5 w-3.5 text-[#FB7185]" /> Stop Audio
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3.5 w-3.5 text-[#38BDF8]" /> Listen
                            </>
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => saveAsNote(msg)}
                        >
                          <BookmarkPlus className="h-3.5 w-3.5 text-[#34D399]" /> Save Note
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => copyContent(msg)}
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#34D399]" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" /> Copy
                            </>
                          )}
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            ))}

            {isStreaming && (
              <div className="rounded-2xl border border-[#8B5CF6]/40 bg-[#0D1220] p-4 max-w-3xl">
                <div className="mb-2 flex items-center gap-2">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#38BDF8]" />
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#38BDF8]">
                    VYOMA IS EXPLAINING...
                  </span>
                </div>
                {streamingText ? (
                  <MarkdownRenderer content={streamingText} />
                ) : (
                  <p className="text-sm text-[#94A3B8]">Synthesizing explanation...</p>
                )}
              </div>
            )}
            <div ref={bottomRef} />
          </>
        )}
      </Card>

      {/* Composer */}
      <form
        onSubmit={handleSend}
        className="flex items-center gap-2 rounded-2xl border border-[#263248] bg-[#111827] p-2.5"
      >
        <button
          type="button"
          onClick={toggleMic}
          title={isListening ? "Stop voice input" : "Speak your question"}
          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
            isListening
              ? "border-[#FB7185] bg-[#FB7185]/20 text-[#FB7185]"
              : "border-[#263248] bg-[#0D1220] text-[#38BDF8] hover:border-[#38BDF8]"
          }`}
        >
          {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`Ask in ${langInfo.name} (${langInfo.nativeName}) — e.g. Explain Ohm's Law with real examples...`}
          className="h-10 flex-1 bg-transparent px-2 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none"
        />

        {isStreaming ? (
          <Button
            type="button"
            variant="danger"
            onClick={() => {
              abortRef.current?.abort();
              setIsStreaming(false);
            }}
          >
            <Square className="h-4 w-4" /> Stop
          </Button>
        ) : (
          <Button type="submit" disabled={!input.trim()}>
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </Button>
        )}
      </form>
    </div>
  );
};
