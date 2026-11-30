import { describe, expect, it, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthPage } from "@/pages/AuthPage";
import { AppRoutes } from "@/App";
import { useAuthStore } from "@/store/authStore";

function renderWithProviders(ui: React.ReactElement, initialEntries = ["/"]) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe("Authentication, Form Validation & Protected Routing", () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      activeLanguage: "en",
    });
  });

  it("redirects unauthenticated users from protected routes to /login", () => {
    renderWithProviders(<AppRoutes />, ["/practice"]);
    expect(screen.getByText(/sign in to vyoma/i)).toBeInTheDocument();
  });

  it("validates and submits login form errors cleanly", async () => {
    const loginMock = vi
      .fn()
      .mockRejectedValue(new Error("Invalid email or password."));
    useAuthStore.setState({ login: loginMock });

    renderWithProviders(<AuthPage mode="login" />, ["/login"]);

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "student@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: "wrongpass" },
    });
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Invalid email or password."
      );
    });
  });

  it("renders registration form with preferred language selector", () => {
    renderWithProviders(<AuthPage mode="register" />, ["/register"]);
    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/select learning language/i)).toBeInTheDocument();
    const passInput = screen.getByLabelText(/password/i) as HTMLInputElement;
    expect(passInput.minLength).toBe(8);
  });

  it("renders authenticated shell and navigation links", () => {
    useAuthStore.setState({
      isAuthenticated: true,
      isLoading: false,
      user: {
        id: "u1",
        email: "aarav@vyoma.ai",
        full_name: "Aarav Patel",
        role: "student",
        avatar_color: "#8B5CF6",
        is_active: true,
        created_at: new Date().toISOString(),
        preferences: {
          preferred_language: "gu",
          preferred_model: "google/gemini-2.0-flash-001",
          explanation_depth: "balanced",
          voice_enabled: true,
          voice_name: null,
          speech_rate: 1.0,
          speech_pitch: 1.0,
          auto_speak_responses: true,
          reduced_motion: false,
        },
      },
      activeLanguage: "gu",
    });

    renderWithProviders(<AppRoutes />, ["/settings"]);
    expect(screen.getByText("Practice Arena")).toBeInTheDocument();
    expect(screen.getByText("Learning Progress")).toBeInTheDocument();
    expect(screen.getByText("Chat History")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Aarav Patel")).toBeInTheDocument();
  });
});
