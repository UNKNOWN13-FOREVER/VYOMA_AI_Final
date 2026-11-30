import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Sparkles, ArrowRight, KeyRound, Mail, Lock, User as UserIcon } from "lucide-react";
import { Button, Card, Input, LanguageSelector } from "@/components/common";
import { VyomaOrb } from "@/components/voice/VyomaOrb";
import { authApi } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { useToastStore } from "@/store/toastStore";
import { LanguageCode } from "@/types";

export const AuthPage: React.FC<{ mode: "login" | "register" | "reset" }> = ({
  mode,
}) => {
  const navigate = useNavigate();
  const { login, register } = useAuthStore();
  const pushToast = useToastStore((s) => s.push);

  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetStep, setResetStep] = useState<"request" | "confirm">("request");
  const [previewToken, setPreviewToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === "login") {
        await login(email, password);
        pushToast({ type: "success", title: "Welcome back to VYOMA AI" });
        navigate("/");
      } else if (mode === "register") {
        await register({
          email,
          full_name: fullName,
          password,
          preferred_language: language,
        });
        pushToast({
          type: "success",
          title: "Account created",
          description: "Your personalized learning workspace is ready.",
        });
        navigate("/");
      } else if (resetStep === "request") {
        const res = await authApi.requestReset(email);
        setPreviewToken(res.reset_token_preview ?? null);
        if (res.reset_token_preview) {
          setResetToken(res.reset_token_preview);
        }
        setResetStep("confirm");
        pushToast({
          type: "info",
          title: "Recovery token generated",
          description: res.message,
        });
      } else {
        await authApi.confirmReset(resetToken, newPassword);
        pushToast({
          type: "success",
          title: "Password updated",
          description: "Sign in with your new password.",
        });
        navigate("/login");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080B14] vyoma-grid-bg flex items-center justify-center px-4 py-10">
      <div className="grid w-full max-w-5xl gap-8 lg:grid-cols-2 lg:items-center">
        {/* Brand Showcase */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="hidden lg:flex flex-col items-center text-center p-8"
        >
          <VyomaOrb state="IDLE" size="hero" />
          <div className="mt-8 space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 px-3 py-1 font-mono text-xs text-[#A78BFA]">
              <Sparkles className="h-3.5 w-3.5" />
              AGENTIC MINDS
            </div>
            <h1 className="font-display text-4xl font-bold tracking-tight text-[#F8FAFC]">
              VYOMA AI
            </h1>
            <p className="font-mono text-xs tracking-[0.22em] text-[#38BDF8]">
              SPEAK. EXPLORE. UNDERSTAND.
            </p>
            <p className="max-w-md text-sm leading-relaxed text-[#94A3B8]">
              A voice-first multilingual AI learning companion built to remove
              language barriers and help every student understand deeply.
            </p>
          </div>
        </motion.div>

        {/* Auth Form */}
        <Card elevated className="p-6 sm:p-8">
          <div className="mb-6">
            <div className="flex items-center gap-2 lg:hidden mb-4">
              <Sparkles className="h-5 w-5 text-[#38BDF8]" />
              <span className="font-display text-lg font-bold text-[#F8FAFC]">
                VYOMA AI
              </span>
            </div>
            <h2 className="font-display text-2xl font-bold text-[#F8FAFC]">
              {mode === "login"
                ? "Sign in to VYOMA"
                : mode === "register"
                  ? "Create your study account"
                  : "Reset your password"}
            </h2>
            <p className="mt-1 text-sm text-[#94A3B8]">
              {mode === "login"
                ? "Resume your voice sessions, notes, and learning progress."
                : mode === "register"
                  ? "Learn naturally in English, Hindi, Gujarati, Bengali, Tamil, or Telugu."
                  : "Recover access to your VYOMA AI learning workspace."}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-[#FB7185]/40 bg-[#FB7185]/10 px-3.5 py-2.5 text-sm text-[#FB7185]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <Input
                label="Full Name"
                name="full_name"
                type="text"
                required
                minLength={2}
                placeholder="Aarav Patel"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            )}

            {(mode !== "reset" || resetStep === "request") && (
              <Input
                label="Email Address"
                name="email"
                type="email"
                required
                placeholder="student@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            )}

            {(mode === "login" || mode === "register") && (
              <Input
                label="Password"
                name="password"
                type="password"
                required
                minLength={mode === "register" ? 8 : 1}
                placeholder={
                  mode === "register" ? "At least 8 characters" : "Enter password"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}

            {mode === "register" && (
              <div className="space-y-1.5">
                <label className="block font-heading text-xs font-medium tracking-wide text-[#94A3B8]">
                  Preferred Learning Language
                </label>
                <LanguageSelector
                  value={language}
                  onChange={setLanguage}
                  className="w-full"
                />
              </div>
            )}

            {mode === "reset" && resetStep === "confirm" && (
              <>
                {previewToken && (
                  <div className="rounded-xl border border-[#38BDF8]/35 bg-[#38BDF8]/10 p-3 text-xs text-[#38BDF8]">
                    Development recovery token pre-filled: <code className="font-mono">{previewToken}</code>
                  </div>
                )}
                <Input
                  label="Recovery Token"
                  name="reset_token"
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                />
                <Input
                  label="New Password"
                  name="new_password"
                  type="password"
                  required
                  minLength={8}
                  placeholder="At least 8 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </>
            )}

            <Button
              type="submit"
              size="lg"
              loading={loading}
              className="w-full mt-2"
            >
              {mode === "login" ? (
                <>
                  <Lock className="h-4 w-4" /> Sign In
                </>
              ) : mode === "register" ? (
                <>
                  <UserIcon className="h-4 w-4" /> Create Account
                </>
              ) : resetStep === "request" ? (
                <>
                  <Mail className="h-4 w-4" /> Request Recovery Token
                </>
              ) : (
                <>
                  <KeyRound className="h-4 w-4" /> Confirm New Password
                </>
              )}
              <ArrowRight className="h-4 w-4 ml-1" />
            </Button>
          </form>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#263248] pt-4 text-xs text-[#94A3B8]">
            {mode === "login" ? (
              <>
                <Link to="/forgot-password" className="hover:text-[#38BDF8]">
                  Forgot password?
                </Link>
                <Link to="/register" className="font-medium text-[#A78BFA] hover:underline">
                  Create an account
                </Link>
              </>
            ) : (
              <>
                <span />
                <Link to="/login" className="font-medium text-[#A78BFA] hover:underline">
                  Already have an account? Sign in
                </Link>
              </>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};
