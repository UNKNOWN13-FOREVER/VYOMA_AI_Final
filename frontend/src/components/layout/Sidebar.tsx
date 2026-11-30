import React from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Mic,
  MessageSquare,
  FolderOpen,
  BookOpen,
  FileText,
  Target,
  BarChart3,
  History,
  Settings,
  X,
  Sparkles,
} from "lucide-react";
import { cn } from "@/utils/cn";

export const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/voice", label: "AI Voice Tutor", icon: Mic, highlight: true },
  { to: "/chat", label: "AI Chat", icon: MessageSquare },
  { to: "/workspace", label: "Workspace", icon: FolderOpen },
  { to: "/subjects", label: "My Subjects", icon: BookOpen },
  { to: "/notes", label: "Study Notes", icon: FileText },
  { to: "/practice", label: "Practice Arena", icon: Target },
  { to: "/progress", label: "Learning Progress", icon: BarChart3 },
  { to: "/history", label: "Chat History", icon: History },
  { to: "/settings", label: "Settings", icon: Settings },
];

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  mobileOpen,
  onCloseMobile,
}) => {
  const navContent = (
    <div className="flex h-full flex-col bg-[#0A0F1B] border-r border-[#263248]">
      {/* Brand */}
      <div className="flex h-16 items-center justify-between px-5 border-b border-[#263248]">
        <NavLink
          to="/"
          onClick={onCloseMobile}
          className="flex items-center gap-3 group"
        >
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#38BDF8] p-[1px] shadow-[0_0_24px_-6px_rgba(139,92,246,0.7)]">
            <div className="flex h-full w-full items-center justify-center rounded-[11px] bg-[#0A0F1B]">
              <Sparkles className="h-4 w-4 text-[#38BDF8]" />
            </div>
          </div>
          <div>
            <span className="font-display text-base font-bold tracking-tight text-[#F8FAFC]">
              VYOMA <span className="text-[#A78BFA]">AI</span>
            </span>
            <p className="font-mono text-[9px] tracking-[0.18em] text-[#64748B]">
              AGENTIC MINDS
            </p>
          </div>
        </NavLink>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#172033] lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Nav Items */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 font-heading text-sm font-medium transition-all duration-150",
                  isActive
                    ? "bg-gradient-to-r from-[#8B5CF6]/20 to-[#38BDF8]/10 text-[#F8FAFC] border border-[#8B5CF6]/40 shadow-[0_4px_18px_-8px_rgba(139,92,246,0.5)]"
                    : "text-[#94A3B8] hover:bg-[#111827] hover:text-[#F8FAFC] border border-transparent"
                )
              }
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  item.highlight ? "text-[#38BDF8]" : ""
                )}
              />
              <span className="truncate">{item.label}</span>
              {item.highlight && (
                <span className="ml-auto rounded-full bg-[#38BDF8]/15 px-1.5 py-0.5 font-mono text-[9px] text-[#38BDF8]">
                  VOICE
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Tagline Footer */}
      <div className="border-t border-[#263248] p-4">
        <div className="rounded-xl border border-[#263248] bg-[#111827]/70 p-3">
          <p className="font-mono text-[10px] tracking-[0.15em] text-[#A78BFA]">
            SPEAK. EXPLORE. UNDERSTAND.
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            Voice-first multilingual learning without barriers.
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {navContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            onClick={onCloseMobile}
            className="fixed inset-0 bg-[#080B14]/80 backdrop-blur-sm"
          />
          <div className="relative z-10 h-full w-72 max-w-[85vw]">
            {navContent}
          </div>
        </div>
      )}
    </>
  );
};
