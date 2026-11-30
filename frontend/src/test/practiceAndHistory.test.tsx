import { describe, expect, it, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PracticePage } from "@/pages/PracticePage";
import { HistoryPage } from "@/pages/HistoryPage";
import { practiceApi, subjectsApi, conversationsApi } from "@/services/api";
import { useAuthStore } from "@/store/authStore";

function renderPage(ui: React.ReactElement, route = "/") {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe("Practice Arena & Chat History Interactions", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({ activeLanguage: "en" });
  });

  it("creates a practice session and submits an MCQ answer with instant feedback", async () => {
    vi.spyOn(subjectsApi, "list").mockResolvedValue([]);
    vi.spyOn(practiceApi, "listSessions").mockResolvedValue([]);
    const createdSession = {
      id: "sess-1",
      subject_id: null,
      topic_id: null,
      topic_name: "Newton's Second Law",
      difficulty: "medium" as const,
      language: "en" as const,
      question_type: "mcq",
      mode: "text" as const,
      total_questions: 1,
      correct_answers: 0,
      score_percentage: 0,
      status: "in_progress" as const,
      created_at: new Date().toISOString(),
      completed_at: null,
      questions: [
        {
          id: "q-1",
          question_index: 0,
          question_type: "mcq" as const,
          question_text: "What is the SI unit of force?",
          options_json: ["Newton", "Joule", "Watt", "Pascal"],
        },
      ],
    };

    vi.spyOn(practiceApi, "createSession").mockResolvedValue(createdSession);
    vi.spyOn(practiceApi, "submitAnswer").mockResolvedValue({
      id: "att-1",
      session_id: "sess-1",
      question_id: "q-1",
      user_answer: "Newton",
      answer_mode: "text",
      is_correct: true,
      score: 1,
      feedback: "Exact match! Force is measured in Newtons.",
      time_spent_seconds: 3,
      created_at: new Date().toISOString(),
      correct_answer: "Newton",
      explanation: "1 N = 1 kg·m/s²",
    });
    vi.spyOn(practiceApi, "getSession").mockResolvedValue({
      ...createdSession,
      correct_answers: 1,
      score_percentage: 100,
      status: "completed",
      completed_at: new Date().toISOString(),
    });

    renderPage(<PracticePage />, "/practice");

    fireEvent.change(screen.getByLabelText(/topic name/i), {
      target: { value: "Newton's Second Law" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /start practice session/i })
    );

    await waitFor(() => {
      expect(screen.getByText(/what is the si unit of force/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /newton/i }));
    fireEvent.click(screen.getByRole("button", { name: /submit answer/i }));

    await waitFor(() => {
      expect(screen.getByText(/correct answer!/i)).toBeInTheDocument();
      expect(screen.getByText(/practice complete · 100%/i)).toBeInTheDocument();
    });
  });

  it("filters conversations by channel in Chat History", async () => {
    vi.spyOn(conversationsApi, "list").mockResolvedValue([
      {
        id: "c1",
        subject_id: null,
        topic_id: null,
        document_id: null,
        title: "Voice Thermodynamics",
        language: "en",
        learning_mode: "EXPLAIN",
        model_id: null,
        source_channel: "voice",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        message_count: 4,
        last_message_preview: "Entropy increases in isolated systems.",
      },
      {
        id: "c2",
        subject_id: null,
        topic_id: null,
        document_id: null,
        title: "Algebra Text Chat",
        language: "gu",
        learning_mode: "STEP_BY_STEP",
        model_id: null,
        source_channel: "chat",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        message_count: 2,
        last_message_preview: "Solve x^2 - 5x + 6 = 0",
      },
    ]);

    renderPage(<HistoryPage />, "/history");

    await waitFor(() => {
      expect(screen.getByText("Voice Thermodynamics")).toBeInTheDocument();
      expect(screen.getByText("Algebra Text Chat")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "voice" }));
    expect(screen.getByText("Voice Thermodynamics")).toBeInTheDocument();
    expect(screen.queryByText("Algebra Text Chat")).not.toBeInTheDocument();
  });
});
