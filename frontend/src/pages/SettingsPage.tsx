import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  User as UserIcon,
  Volume2,
  Sparkles,
  Shield,
  Check,
  LogOut,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Input,
  LanguageSelector,
  Select,
} from "@/components/common";
import { aiApi, authApi, userApi } from "@/services/api";
import { BrowserSpeechSynthesisAdapter } from "@/services/voice";
import { VoiceOption } from "@/services/voice/types";
import { useAuthStore } from "@/store/authStore";
import { useToastStore } from "@/store/toastStore";
import { ExplanationDepth, LanguageCode } from "@/types";
import { DEPTH_OPTIONS } from "@/utils/constants";

const AVATAR_COLORS = [
  "#8B5CF6",
  "#38BDF8",
  "#34D399",
  "#6366F1",
  "#FBBF24",
  "#FB7185",
];

const ttsPreview = new BrowserSpeechSynthesisAdapter();

export const SettingsPage: React.FC = () => {
  const { user, refreshUser, updatePreferences, logout } = useAuthStore();
  const pushToast = useToastStore((s) => s.push);

  const [fullName, setFullName] = useState(user?.full_name || "");
  const [avatarColor, setAvatarColor] = useState(
    user?.avatar_color || "#8B5CF6"
  );
  const [savingProfile, setSavingProfile] = useState(false);

  const [language, setLanguage] = useState<LanguageCode>(
    user?.preferences?.preferred_language || "en"
  );
  const [preferredModel, setPreferredModel] = useState(
    user?.preferences?.preferred_model || ""
  );
  const [depth, setDepth] = useState<ExplanationDepth>(
    user?.preferences?.explanation_depth || "balanced"
  );
  const [voiceEnabled, setVoiceEnabled] = useState(
    user?.preferences?.voice_enabled ?? true
  );
  const [autoSpeak, setAutoSpeak] = useState(
    user?.preferences?.auto_speak_responses ?? true
  );
  const [voiceName, setVoiceName] = useState(
    user?.preferences?.voice_name || ""
  );
  const [speechRate, setSpeechRate] = useState(
    user?.preferences?.speech_rate ?? 1.0
  );
  const [speechPitch, setSpeechPitch] = useState(
    user?.preferences?.speech_pitch ?? 1.0
  );
  const [reducedMotion, setReducedMotion] = useState(
    user?.preferences?.reduced_motion ?? false
  );
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [voices, setVoices] = useState<VoiceOption[]>([]);

  const { data: aiStatus } = useQuery({
    queryKey: ["ai-status"],
    queryFn: aiApi.status,
  });

  useEffect(() => {
    const loadVoices = () => {
      setVoices(ttsPreview.getVoices(language));
    };
    loadVoices();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, [language]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await userApi.updateProfile({
        full_name: fullName.trim(),
        avatar_color: avatarColor,
      });
      await refreshUser();
      pushToast({ type: "success", title: "Profile updated" });
    } catch (err) {
      pushToast({
        type: "error",
        title: "Could not update profile",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      await updatePreferences({
        preferred_language: language,
        preferred_model: preferredModel || undefined,
        explanation_depth: depth,
        voice_enabled: voiceEnabled,
        auto_speak_responses: autoSpeak,
        voice_name: voiceName || null,
        speech_rate: speechRate,
        speech_pitch: speechPitch,
        reduced_motion: reducedMotion,
      });
      pushToast({ type: "success", title: "Learning & voice preferences saved" });
    } catch (err) {
      pushToast({
        type: "error",
        title: "Could not save preferences",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      await authApi.changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      pushToast({ type: "success", title: "Password updated successfully" });
    } catch (err) {
      pushToast({
        type: "error",
        title: "Password change failed",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleTestVoice = () => {
    if (!ttsPreview.isSupported()) {
      pushToast({
        type: "info",
        title: "Speech synthesis is unavailable in this browser",
      });
      return;
    }
    ttsPreview.speak(
      "Hello! I am VYOMA AI, your voice-first learning companion.",
      {
        language,
        voiceName: voiceName || null,
        rate: speechRate,
        pitch: speechPitch,
      }
    );
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">
            Settings
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Manage your profile, multilingual AI tutor defaults, voice engine,
            and account security.
          </p>
        </div>
        <Button variant="danger" size="sm" onClick={() => logout()}>
          <LogOut className="h-4 w-4" /> Sign Out
        </Button>
      </div>

      {/* Profile */}
      <Card className="p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <UserIcon className="h-5 w-5 text-[#A78BFA]" />
          <h2 className="font-heading text-lg font-semibold text-[#F8FAFC]">
            Student Profile
          </h2>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              minLength={2}
            />
            <Input
              label="Email Address"
              value={user?.email || ""}
              disabled
              className="opacity-70"
            />
          </div>

          <div className="space-y-1.5">
            <span className="block font-heading text-xs font-medium text-[#94A3B8]">
              Avatar Accent Color
            </span>
            <div className="flex items-center gap-2.5">
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setAvatarColor(c)}
                  aria-label={`Select color ${c}`}
                  className={`flex h-8 w-8 items-center justify-center rounded-full border-2 transition-transform ${
                    avatarColor === c
                      ? "border-white scale-110"
                      : "border-transparent"
                  }`}
                  style={{ backgroundColor: c }}
                >
                  {avatarColor === c && <Check className="h-4 w-4 text-white" />}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" loading={savingProfile}>
              Save Profile
            </Button>
          </div>
        </form>
      </Card>

      {/* AI & Voice Preferences */}
      <Card className="p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-[#38BDF8]" />
            <h2 className="font-heading text-lg font-semibold text-[#F8FAFC]">
              AI Tutor & Voice Engine
            </h2>
          </div>
          {aiStatus && (
            <Badge variant={aiStatus.configured ? "success" : "warning"}>
              {aiStatus.configured
                ? `OPENROUTER READY`
                : "OPENROUTER_API_KEY NOT SET"}
            </Badge>
          )}
        </div>

        <form onSubmit={handleSavePreferences} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block font-heading text-xs font-medium tracking-wide text-[#94A3B8]">
                Preferred Language
              </label>
              <LanguageSelector
                value={language}
                onChange={setLanguage}
                className="w-full"
              />
            </div>

            <Select
              label="Explanation Depth"
              value={depth}
              onChange={(e) => setDepth(e.target.value as ExplanationDepth)}
            >
              {DEPTH_OPTIONS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </Select>
          </div>

          <Select
            label="Preferred AI Model (via OpenRouter)"
            value={preferredModel}
            onChange={(e) => setPreferredModel(e.target.value)}
          >
            {(aiStatus?.available_models ?? []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.provider})
              </option>
            ))}
            {(!aiStatus || aiStatus.available_models.length === 0) && (
              <option value={preferredModel || "google/gemini-2.0-flash-001"}>
                {preferredModel || "google/gemini-2.0-flash-001"}
              </option>
            )}
          </Select>

          <div className="border-t border-[#263248] pt-4 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Volume2 className="h-4 w-4 text-[#38BDF8]" />
                <span className="font-heading text-sm font-semibold text-[#F8FAFC]">
                  Voice Synthesis Settings
                </span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleTestVoice}
              >
                Test Voice
              </Button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Browser Speech Voice"
                value={voiceName}
                onChange={(e) => setVoiceName(e.target.value)}
              >
                <option value="">Automatic (match language)</option>
                {voices.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </Select>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block font-heading text-xs font-medium text-[#94A3B8]">
                    Speed ({speechRate.toFixed(1)}x)
                  </label>
                  <input
                    type="range"
                    min={0.6}
                    max={1.6}
                    step={0.1}
                    value={speechRate}
                    onChange={(e) => setSpeechRate(Number(e.target.value))}
                    className="w-full accent-[#8B5CF6]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block font-heading text-xs font-medium text-[#94A3B8]">
                    Pitch ({speechPitch.toFixed(1)})
                  </label>
                  <input
                    type="range"
                    min={0.6}
                    max={1.6}
                    step={0.1}
                    value={speechPitch}
                    onChange={(e) => setSpeechPitch(Number(e.target.value))}
                    className="w-full accent-[#38BDF8]"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="flex items-center gap-2.5 rounded-xl border border-[#263248] bg-[#0D1220] p-3 text-xs text-[#F8FAFC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={voiceEnabled}
                  onChange={(e) => setVoiceEnabled(e.target.checked)}
                  className="accent-[#8B5CF6]"
                />
                Enable voice controls
              </label>
              <label className="flex items-center gap-2.5 rounded-xl border border-[#263248] bg-[#0D1220] p-3 text-xs text-[#F8FAFC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSpeak}
                  onChange={(e) => setAutoSpeak(e.target.checked)}
                  className="accent-[#38BDF8]"
                />
                Auto-speak tutor replies
              </label>
              <label className="flex items-center gap-2.5 rounded-xl border border-[#263248] bg-[#0D1220] p-3 text-xs text-[#F8FAFC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={reducedMotion}
                  onChange={(e) => setReducedMotion(e.target.checked)}
                  className="accent-[#8B5CF6]"
                />
                Reduced motion
              </label>
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" loading={savingPrefs}>
              Save Preferences
            </Button>
          </div>
        </form>
      </Card>

      {/* Password & Security */}
      <Card className="p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <Shield className="h-5 w-5 text-[#34D399]" />
          <h2 className="font-heading text-lg font-semibold text-[#F8FAFC]">
            Security & Password
          </h2>
        </div>

        <form onSubmit={handleChangePassword} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Current Password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
            <Input
              label="New Password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={8}
              placeholder="At least 8 characters"
              required
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="secondary" loading={savingPassword}>
              Update Password
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};
