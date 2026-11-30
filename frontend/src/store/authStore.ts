import { create } from "zustand";
import {
  authApi,
  clearStoredTokens,
  getStoredTokens,
  setStoredTokens,
  userApi,
} from "@/services/api";
import { LanguageCode, User, UserPreferences } from "@/types";

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  activeLanguage: LanguageCode;
  initialize: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    email: string;
    full_name: string;
    password: string;
    preferred_language: LanguageCode;
  }) => Promise<void>;
  logout: () => Promise<void>;
  setActiveLanguage: (lang: LanguageCode) => void;
  refreshUser: () => Promise<void>;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  activeLanguage: "en",

  initialize: async () => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      set({ user: null, isAuthenticated: false, isLoading: false });
      return;
    }
    try {
      const user = await authApi.me();
      set({
        user,
        isAuthenticated: true,
        isLoading: false,
        activeLanguage: user.preferences?.preferred_language ?? "en",
      });
    } catch {
      clearStoredTokens();
      set({ user: null, isAuthenticated: false, isLoading: false });
    }
  },

  login: async (email, password) => {
    const res = await authApi.login({ email, password });
    setStoredTokens(res.access_token, res.refresh_token);
    set({
      user: res.user,
      isAuthenticated: true,
      isLoading: false,
      activeLanguage: res.user.preferences?.preferred_language ?? "en",
    });
  },

  register: async (payload) => {
    const res = await authApi.register(payload);
    setStoredTokens(res.access_token, res.refresh_token);
    set({
      user: res.user,
      isAuthenticated: true,
      isLoading: false,
      activeLanguage: res.user.preferences?.preferred_language ?? payload.preferred_language,
    });
  },

  logout: async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore network error during logout
    }
    clearStoredTokens();
    set({ user: null, isAuthenticated: false });
  },

  setActiveLanguage: (lang) => set({ activeLanguage: lang }),

  refreshUser: async () => {
    const user = await authApi.me();
    set({
      user,
      activeLanguage: user.preferences?.preferred_language ?? get().activeLanguage,
    });
  },

  updatePreferences: async (patch) => {
    const prefs = await userApi.updatePreferences(patch);
    const current = get().user;
    if (current) {
      set({
        user: { ...current, preferences: prefs },
        activeLanguage: prefs.preferred_language,
      });
    }
  },
}));
