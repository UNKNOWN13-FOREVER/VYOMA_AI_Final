import {
  AIStatus,
  AuthResponse,
  ConversationItem,
  DocumentItem,
  LanguageCode,
  LearningMode,
  PracticeSessionItem,
  ProgressOverview,
  QuizAttemptItem,
  StudyNoteItem,
  Subject,
  Topic,
  User,
  UserPreferences,
} from "@/types";

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || "/api";

const TOKEN_STORAGE_KEY = "vyoma_access_token";
const REFRESH_STORAGE_KEY = "vyoma_refresh_token";

export function getStoredTokens() {
  return {
    accessToken: localStorage.getItem(TOKEN_STORAGE_KEY),
    refreshToken: localStorage.getItem(REFRESH_STORAGE_KEY),
  };
}

export function setStoredTokens(accessToken: string, refreshToken: string) {
  localStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
  localStorage.setItem(REFRESH_STORAGE_KEY, refreshToken);
}

export function clearStoredTokens() {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(REFRESH_STORAGE_KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function tryRefreshToken(): Promise<string | null> {
  const { refreshToken } = getStoredTokens();
  if (!refreshToken) return null;
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!res.ok) {
      clearStoredTokens();
      return null;
    }
    const data: AuthResponse = await res.json();
    setStoredTokens(data.access_token, data.refresh_token);
    return data.access_token;
  } catch {
    return null;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  retryOn401 = true
): Promise<T> {
  const { accessToken } = getStoredTokens();
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401 && retryOn401) {
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      return apiFetch<T>(path, options, false);
    }
  }

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      detail = errBody.detail || detail;
    } catch {
      // ignore parse failure
    }
    throw new ApiError(detail, res.status);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json();
}

export async function streamChatTurn(
  payload: {
    message: string;
    conversation_id?: string | null;
    subject_id?: string | null;
    topic_id?: string | null;
    document_id?: string | null;
    language: LanguageCode;
    learning_mode: LearningMode;
    depth?: string;
    difficulty?: string;
    input_mode?: "text" | "voice";
    model_id?: string | null;
  },
  callbacks: {
    onMeta?: (meta: { conversation_id: string; model: string }) => void;
    onDelta: (delta: string) => void;
    onDone?: (done: { conversation_id: string; assistant_message_id: string; latency_ms: number }) => void;
    onError: (message: string) => void;
  },
  signal?: AbortSignal
) {
  const { accessToken } = getStoredTokens();
  const res = await fetch(`${API_BASE}/ai/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify({ ...payload, stream: true }),
    signal,
  });

  if (!res.ok) {
    let detail = `Streaming failed (${res.status})`;
    try {
      const data = await res.json();
      detail = data.detail || detail;
    } catch {
      // ignore
    }
    callbacks.onError(detail);
    return;
  }

  const reader = res.body?.getReader();
  if (!reader) {
    callbacks.onError("Streaming response unavailable.");
    return;
  }

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith("data:")) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr) continue;
      try {
        const evt = JSON.parse(jsonStr);
        if (evt.type === "meta") callbacks.onMeta?.(evt);
        else if (evt.type === "delta") callbacks.onDelta(evt.content || "");
        else if (evt.type === "done") callbacks.onDone?.(evt);
        else if (evt.type === "error") callbacks.onError(evt.detail || "AI error");
      } catch {
        // ignore partial chunk
      }
    }
  }
}

export const authApi = {
  register: (data: {
    email: string;
    full_name: string;
    password: string;
    preferred_language: LanguageCode;
  }) => apiFetch<AuthResponse>("/auth/register", { method: "POST", body: JSON.stringify(data) }, false),
  login: (data: { email: string; password: string }) =>
    apiFetch<AuthResponse>("/auth/login", { method: "POST", body: JSON.stringify(data) }, false),
  me: () => apiFetch<User>("/auth/me"),
  logout: () => apiFetch<{ message: string }>("/auth/logout", { method: "POST" }),
  requestReset: (email: string) =>
    apiFetch<{ message: string; reset_token_preview?: string | null }>(
      "/auth/password-reset/request",
      { method: "POST", body: JSON.stringify({ email }) },
      false
    ),
  confirmReset: (token: string, new_password: string) =>
    apiFetch<{ message: string }>(
      "/auth/password-reset/confirm",
      { method: "POST", body: JSON.stringify({ token, new_password }) },
      false
    ),
  changePassword: (current_password: string, new_password: string) =>
    apiFetch<{ message: string }>("/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ current_password, new_password }),
    }),
};

export const userApi = {
  updateProfile: (data: { full_name?: string; avatar_color?: string }) =>
    apiFetch<User>("/users/profile", { method: "PATCH", body: JSON.stringify(data) }),
  updatePreferences: (data: Partial<UserPreferences>) =>
    apiFetch<UserPreferences>("/users/preferences", {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
};

export const aiApi = {
  status: () => apiFetch<AIStatus>("/ai/status"),
  chat: (payload: Record<string, unknown>) =>
    apiFetch<{
      conversation_id: string;
      user_message_id: string;
      assistant_message_id: string;
      reply: string;
      language: LanguageCode;
      learning_mode: LearningMode;
      model_used: string;
      latency_ms: number;
    }>("/ai/chat", { method: "POST", body: JSON.stringify(payload) }),
  voiceTurn: (payload: Record<string, unknown>) =>
    apiFetch<{
      conversation_id: string;
      user_message_id: string;
      assistant_message_id: string;
      reply: string;
      language: LanguageCode;
      learning_mode: LearningMode;
      model_used: string;
      latency_ms: number;
    }>("/voice/turn", { method: "POST", body: JSON.stringify(payload) }),
};

export const conversationsApi = {
  list: (q?: string) =>
    apiFetch<ConversationItem[]>(
      q ? `/conversations?q=${encodeURIComponent(q)}` : "/conversations"
    ),
  get: (id: string) => apiFetch<ConversationItem>(`/conversations/${id}`),
  create: (data: Partial<ConversationItem>) =>
    apiFetch<ConversationItem>("/conversations", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  update: (id: string, data: Partial<ConversationItem>) =>
    apiFetch<ConversationItem>(`/conversations/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  remove: (id: string) =>
    apiFetch<void>(`/conversations/${id}`, { method: "DELETE" }),
};

export const subjectsApi = {
  list: () => apiFetch<Subject[]>("/subjects"),
  get: (id: string) => apiFetch<Subject>(`/subjects/${id}`),
  create: (data: {
    name: string;
    code?: string;
    description?: string;
    color?: string;
  }) => apiFetch<Subject>("/subjects", { method: "POST", body: JSON.stringify(data) }),
  update: (id: string, data: Partial<Subject>) =>
    apiFetch<Subject>(`/subjects/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  remove: (id: string) => apiFetch<void>(`/subjects/${id}`, { method: "DELETE" }),
  createTopic: (subjectId: string, data: { title: string; description?: string }) =>
    apiFetch<Topic>(`/subjects/${subjectId}/topics`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
  updateTopic: (topicId: string, data: Partial<Topic>) =>
    apiFetch<Topic>(`/topics/${topicId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  removeTopic: (topicId: string) =>
    apiFetch<void>(`/topics/${topicId}`, { method: "DELETE" }),
};

export const documentsApi = {
  list: (q?: string) =>
    apiFetch<DocumentItem[]>(
      q ? `/documents?q=${encodeURIComponent(q)}` : "/documents"
    ),
  get: (id: string) => apiFetch<DocumentItem>(`/documents/${id}`),
  upload: (file: File, subjectId?: string) => {
    const form = new FormData();
    form.append("file", file);
    if (subjectId) form.append("subject_id", subjectId);
    return apiFetch<DocumentItem>("/documents/upload", {
      method: "POST",
      body: form,
    });
  },
  remove: (id: string) => apiFetch<void>(`/documents/${id}`, { method: "DELETE" }),
  ask: (id: string, payload: { question: string; language: LanguageCode; learning_mode: LearningMode }) =>
    apiFetch<{ conversation_id: string; reply: string }>(`/documents/${id}/ask`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export const notesApi = {
  list: (q?: string, subjectId?: string) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (subjectId) params.set("subject_id", subjectId);
    const qs = params.toString();
    return apiFetch<StudyNoteItem[]>(qs ? `/notes?${qs}` : "/notes");
  },
  create: (data: {
    title: string;
    content: string;
    subject_id?: string | null;
    language: LanguageCode;
    tags?: string[];
  }) => apiFetch<StudyNoteItem>("/notes", { method: "POST", body: JSON.stringify(data) }),
  generate: (data: {
    topic: string;
    subject_id?: string | null;
    document_id?: string | null;
    language: LanguageCode;
    depth?: string;
  }) => apiFetch<StudyNoteItem>("/notes/generate", { method: "POST", body: JSON.stringify(data) }),
  update: (id: string, data: Partial<StudyNoteItem>) =>
    apiFetch<StudyNoteItem>(`/notes/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  remove: (id: string) => apiFetch<void>(`/notes/${id}`, { method: "DELETE" }),
};

export const practiceApi = {
  listSessions: () => apiFetch<PracticeSessionItem[]>("/practice/sessions"),
  getSession: (id: string) => apiFetch<PracticeSessionItem>(`/practice/sessions/${id}`),
  getAttempts: (id: string) =>
    apiFetch<QuizAttemptItem[]>(`/practice/sessions/${id}/attempts`),
  createSession: (data: {
    topic_name: string;
    subject_id?: string | null;
    topic_id?: string | null;
    difficulty: string;
    language: LanguageCode;
    question_type: string;
    num_questions: number;
    mode: "text" | "voice";
  }) =>
    apiFetch<PracticeSessionItem>("/practice/sessions", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  submitAnswer: (
    sessionId: string,
    data: {
      question_id: string;
      user_answer: string;
      answer_mode: "text" | "voice";
      time_spent_seconds?: number;
    }
  ) =>
    apiFetch<QuizAttemptItem>(`/practice/sessions/${sessionId}/answer`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
};

export const progressApi = {
  overview: () => apiFetch<ProgressOverview>("/progress/overview"),
};
