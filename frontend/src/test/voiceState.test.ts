import { describe, expect, it, beforeEach } from "vitest";
import { useVoiceStore } from "@/store/voiceStore";

describe("Voice Agent State Machine", () => {
  beforeEach(() => {
    useVoiceStore.getState().resetSession();
    useVoiceStore.getState().setConversationId(null);
  });

  it("transitions smoothly through all 7 voice states", () => {
    const store = useVoiceStore.getState();
    expect(store.state).toBe("IDLE");

    store.setState("LISTENING");
    expect(useVoiceStore.getState().state).toBe("LISTENING");

    store.setInterimTranscript("What is photosynthesis");
    expect(useVoiceStore.getState().interimTranscript).toBe("What is photosynthesis");

    store.setState("TRANSCRIBING");
    expect(useVoiceStore.getState().state).toBe("TRANSCRIBING");

    store.setState("THINKING");
    expect(useVoiceStore.getState().state).toBe("THINKING");

    store.setState("SPEAKING");
    expect(useVoiceStore.getState().state).toBe("SPEAKING");

    store.interrupt();
    expect(useVoiceStore.getState().state).toBe("INTERRUPTED");
    expect(useVoiceStore.getState().ttsPaused).toBe(false);

    store.setError("Microphone permission denied.");
    expect(useVoiceStore.getState().state).toBe("ERROR");
    expect(useVoiceStore.getState().errorMessage).toBe("Microphone permission denied.");

    store.resetSession();
    expect(useVoiceStore.getState().state).toBe("IDLE");
    expect(useVoiceStore.getState().errorMessage).toBeNull();
  });

  it("supports changing language and learning mode", () => {
    const store = useVoiceStore.getState();
    store.setLanguage("gu");
    store.setLearningMode("STEP_BY_STEP");
    expect(useVoiceStore.getState().language).toBe("gu");
    expect(useVoiceStore.getState().learningMode).toBe("STEP_BY_STEP");
  });
});
