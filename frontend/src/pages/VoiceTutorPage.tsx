import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Mic,
  MicOff,
  Square,
  Pause,
  Play,
  Volume2,
  Send,
  X,
  Sparkles,
  RotateCcw,
  MessageSquare,
} from "lucide-react";
import { Badge, Button, LanguageSelector } from "@/components/common";
import { MarkdownRenderer } from "@/components/chat/MarkdownRenderer";
import { VyomaOrb } from "@/components/voice/VyomaOrb";
import { useVoiceAgent } from "@/hooks/useVoiceAgent";
import { conversationsApi } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { LEARNING_MODES, VOICE_STATE_META, getLanguageInfo } from "@/utils/constants";
import { LearningMode } from "@/types";

export const VoiceTutorPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const activeLanguage = useAuthStore((s) => s.activeLanguage);
  const voice = useVoiceAgent();
  const [textInput, setTextInput] = useState("");
  const resumeConvId = searchParams.get("conversation");

  useEffect(() => {
    voice.setLanguage(activeLanguage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLanguage]);

  useEffect(() => {
    if (!resumeConvId) return;
    conversationsApi
      .get(resumeConvId)
      .then((conv) => {
        voice.setConversationId(conv.id);
        voice.setLanguage(conv.language);
        voice.setLearningMode(conv.learning_mode);
        const lastUser = [...(conv.messages || [])]
          .reverse()
          .find((m) => m.role === "user");
        const lastAssistant = [...(conv.messages || [])]
          .reverse()
          .find((m) => m.role === "assistant");
        if (lastUser) voice.setFinalTranscript(lastUser.content);
        if (lastAssistant) voice.setLatestReply(lastAssistant.content);
      })
      .catch(() => {
        // ignore missing conversation
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeConvId]);

  const stateMeta = VOICE_STATE_META[voice.state];
  const langInfo = getLanguageInfo(voice.language);

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    const query = textInput;
    setTextInput("");
    await voice.submitVoiceQuery(query, { autoSpeak: true });
  };

  const handleOrbClick = () => {
    if (voice.state === "LISTENING") {
      voice.stopListening();
    } else if (voice.state === "SPEAKING") {
      voice.interruptAndListen();
    } else if (voice.state === "IDLE" || voice.state === "ERROR" || voice.state === "INTERRUPTED") {
      voice.startListening();
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#080B14] vyoma-grid-bg text-[#F8FAFC]">
      {/* TOP BAR */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#263248] bg-[#0A0F1B]/90 px-4 py-3 backdrop-blur-md sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#38BDF8]">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          <div>
            <span className="font-display text-sm font-bold tracking-tight">
              VYOMA VOICE TUTOR
            </span>
            <p className="font-mono text-[10px] text-[#64748B]">
              {voice.sttSupported
                ? "BROWSER SPEECH + OPENROUTER ENGINE"
                : "TEXT FALLBACK ACTIVE (SPEECH RECOGNITION UNAVAILABLE)"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <LanguageSelector
            value={voice.language}
            onChange={(l) => voice.setLanguage(l)}
            compact
          />
          <select
            aria-label="Select learning mode"
            value={voice.learningMode}
            onChange={(e) => voice.setLearningMode(e.target.value as LearningMode)}
            className="h-8 rounded-xl border border-[#263248] bg-[#0D1220] px-2.5 font-heading text-xs text-[#F8FAFC] focus:border-[#8B5CF6] focus:outline-none"
          >
            {LEARNING_MODES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
          <Badge variant="cyan" className="hidden sm:inline-flex">
            {langInfo.nativeName}
          </Badge>
          <button
            type="button"
            onClick={() => {
              voice.stopAllAudio();
              navigate("/");
            }}
            aria-label="Close voice mode"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#263248] bg-[#111827] text-[#94A3B8] hover:text-[#F8FAFC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* CENTER: ORB + STATUS + TRANSCRIPT / REPLY */}
      <main className="flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto flex max-w-3xl flex-col items-center">
          <VyomaOrb
            state={voice.state}
            audioLevel={voice.audioLevel}
            size="hero"
            onClick={handleOrbClick}
          />

          <div className="mt-4 flex flex-col items-center text-center gap-2">
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs font-medium tracking-widest ${stateMeta.badgeClass}`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {stateMeta.label}
            </span>
            <p className="max-w-md text-sm text-[#94A3B8]">{stateMeta.guidance}</p>
            {voice.errorMessage && (
              <p className="max-w-md rounded-xl border border-[#FB7185]/40 bg-[#FB7185]/10 px-3.5 py-2 text-xs text-[#FB7185]">
                {voice.errorMessage}
              </p>
            )}
          </div>

          {/* BELOW: Live Transcription, AI Response & Context */}
          <div className="mt-6 w-full space-y-4">
            {(voice.interimTranscript || voice.finalTranscript) && (
              <div className="rounded-2xl border border-[#38BDF8]/30 bg-[#0D1220]/90 p-4">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#38BDF8]">
                  You Asked ({langInfo.name})
                </p>
                <p className="mt-1 text-base text-[#F8FAFC]">
                  {voice.interimTranscript || voice.finalTranscript}
                </p>
              </div>
            )}

            {voice.latestReply && (
              <div className="rounded-2xl border border-[#263248] bg-[#111827]/95 p-5 shadow-vyoma">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#263248] pb-2.5">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#A78BFA]">
                    VYOMA AI · {voice.learningMode}
                  </span>
                  <div className="flex items-center gap-2">
                    {voice.state === "SPEAKING" ? (
                      <>
                        {voice.ttsPaused ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={voice.resumeSpeech}
                          >
                            <Play className="h-3.5 w-3.5" /> Resume
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={voice.pauseSpeech}
                          >
                            <Pause className="h-3.5 w-3.5" /> Pause
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={voice.stopAllAudio}
                        >
                          <Square className="h-3.5 w-3.5" /> Stop
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => voice.speakText(voice.latestReply)}
                        disabled={!voice.ttsSupported}
                      >
                        <Volume2 className="h-3.5 w-3.5" /> Listen
                      </Button>
                    )}

                    {voice.conversationId && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          voice.stopAllAudio();
                          navigate(`/chat/${voice.conversationId}`);
                        }}
                      >
                        <MessageSquare className="h-3.5 w-3.5" /> Open in Chat
                      </Button>
                    )}
                  </div>
                </div>
                <MarkdownRenderer content={voice.latestReply} />
              </div>
            )}
          </div>
        </div>
      </main>

      {/* BOTTOM: Large Mic Control + Stop + Text Input Fallback + Session Controls */}
      <footer className="border-t border-[#263248] bg-[#0A0F1B]/95 px-4 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl flex-col gap-3">
          <div className="flex items-center justify-center gap-3">
            {voice.state === "LISTENING" ? (
              <Button
                size="lg"
                variant="danger"
                onClick={voice.stopListening}
                className="h-12 px-8 rounded-full"
              >
                <MicOff className="h-5 w-5" /> Stop & Send
              </Button>
            ) : voice.state === "SPEAKING" ? (
              <Button
                size="lg"
                onClick={voice.interruptAndListen}
                className="h-12 px-8 rounded-full"
              >
                <Mic className="h-5 w-5" /> Interrupt & Speak
              </Button>
            ) : (
              <Button
                size="lg"
                onClick={voice.startListening}
                disabled={voice.state === "THINKING" || voice.state === "TRANSCRIBING"}
                className="h-12 px-8 rounded-full"
              >
                <Mic className="h-5 w-5" /> Tap to Speak
              </Button>
            )}

            <Button
              size="lg"
              variant="secondary"
              onClick={voice.stopAllAudio}
              title="Stop voice session"
              className="rounded-full"
            >
              <Square className="h-4 w-4" /> Stop
            </Button>

            <Button
              size="lg"
              variant="ghost"
              onClick={() => {
                voice.stopAllAudio();
                voice.setConversationId(null);
                voice.resetSession();
              }}
              title="Start new conversation"
              className="rounded-full"
            >
              <RotateCcw className="h-4 w-4" />
              <span className="hidden sm:inline">New Session</span>
            </Button>
          </div>

          {/* Text Input Fallback */}
          <form onSubmit={handleTextSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={`Or type your question in ${langInfo.name}...`}
              className="h-10 flex-1 rounded-xl border border-[#263248] bg-[#080B14] px-3.5 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#8B5CF6] focus:outline-none"
            />
            <Button
              type="submit"
              variant="secondary"
              disabled={!textInput.trim() || voice.state === "THINKING"}
            >
              <Send className="h-4 w-4" /> Send
            </Button>
          </form>
        </div>
      </footer>
    </div>
  );
};
