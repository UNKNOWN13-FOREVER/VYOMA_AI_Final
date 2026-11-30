import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Menu, Search, Mic, Settings, LogOut, Bell } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { LanguageSelector } from "@/components/common";

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenMobileMenu }) => {
  const navigate = useNavigate();
  const { user, activeLanguage, setActiveLanguage, updatePreferences, logout } =
    useAuthStore();
  const [searchQuery, setSearchQuery] = useState("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    navigate(`/history?q=${encodeURIComponent(searchQuery.trim())}`);
    setSearchQuery("");
  };

  const handleLanguageChange = async (lang: typeof activeLanguage) => {
    setActiveLanguage(lang);
    try {
      await updatePreferences({ preferred_language: lang });
    } catch {
      // local state already updated
    }
  };

  const initials = (user?.full_name || "S")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[#263248] bg-[#080B14]/85 px-4 backdrop-blur-md lg:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="rounded-xl border border-[#263248] bg-[#111827] p-2 text-[#94A3B8] hover:text-[#F8FAFC] lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <form onSubmit={handleSearch} className="hidden sm:block relative w-64 md:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search conversations..."
            className="h-9 w-full rounded-xl border border-[#263248] bg-[#0D1220] pl-9 pr-3 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#8B5CF6] focus:outline-none"
          />
        </form>
      </div>

      <div className="flex items-center gap-2.5">
        <LanguageSelector
          value={activeLanguage}
          onChange={handleLanguageChange}
          compact
          className="hidden md:inline-flex"
        />

        <button
          type="button"
          onClick={() => navigate("/voice")}
          className="inline-flex h-9 items-center gap-2 rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 font-heading text-xs font-medium text-[#38BDF8] hover:bg-[#38BDF8]/20 transition-colors"
        >
          <Mic className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Voice Mode</span>
        </button>

        <button
          type="button"
          onClick={() => navigate("/progress")}
          title="Learning Progress"
          aria-label="Learning Progress"
          className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#263248] bg-[#111827] text-[#94A3B8] hover:text-[#F8FAFC]"
        >
          <Bell className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => navigate("/settings")}
          title="Settings"
          aria-label="Settings"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#263248] bg-[#111827] text-[#94A3B8] hover:text-[#F8FAFC]"
        >
          <Settings className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2 rounded-xl border border-[#263248] bg-[#111827] py-1 pl-1.5 pr-2.5">
          <div
            className="flex h-7 w-7 items-center justify-center rounded-lg font-heading text-xs font-bold text-white"
            style={{ backgroundColor: user?.avatar_color || "#8B5CF6" }}
          >
            {initials}
          </div>
          <span className="hidden xl:inline max-w-[120px] truncate font-heading text-xs font-medium text-[#F8FAFC]">
            {user?.full_name}
          </span>
          <button
            type="button"
            onClick={() => logout()}
            title="Sign out"
            aria-label="Sign out"
            className="ml-1 text-[#64748B] hover:text-[#FB7185]"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
};
