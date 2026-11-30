import { useCallback, useEffect, useRef } from "react";
import { aiApi } from "@/services/api";
import {
  AudioLevelMonitor,
  BrowserSpeechRecognitionAdapter,
  BrowserSpeechSynthesisAdapter,
} from "@/services/voice";
import { useAuthStore } from "@/store/authStore";
import { useVoiceStore } from "@/store/voiceStore";
import { LanguageCode, LearningMode } from "@/types";

const sttAdapter = new BrowserSpeechRecognitionAdapter();
const ttsAdapter = new BrowserSpeechSynthesisAdapter();
const audioMonitor = new AudioLevelMonitor();

export function useVoiceAgent() {
  const voiceStore = useVoiceStore();
  const userPrefs = useAuthStore((s) => s.user?.preferences);
  const transcriptRef = useRef("");
  const submittedRef = useRef(false);

  const sttSupported = sttAdapter.isSupported();
  const ttsSupported = ttsAdapter.isSupported();

  const speakText = useCallback(
    (text: string, langOverride?: LanguageCode) => {
      if (!ttsSupported) return;
      const lang = langOverride ?? useVoiceStore.getState().language;
      useVoiceStore.getState().setState("SPEAKING");
      useVoiceStore.getState().setTtsPaused(false);
      ttsAdapter.speak(text, {
        language: lang,
        voiceName: userPrefs?.voice_name,
        rate: userPrefs?.speech_rate ?? 1.0,
        pitch: userPrefs?.speech_pitch ?? 1.0,
        onStart: () => useVoiceStore.getState().setState("SPEAKING"),
        onPause: () => useVoiceStore.getState().setTtsPaused(true),
        onResume: () => useVoiceStore.getState().setTtsPaused(false),
        onEnd: () => {
          const current = useVoiceStore.getState().state;
          if (current === "SPEAKING") {
            useVoiceStore.getState().setState("IDLE");
            useVoiceStore.getState().setTtsPaused(false);
          }
        },
        onError: (msg) => {
          useVoiceStore.getState().setError(msg);
        },
      });
    },
    [ttsSupported, userPrefs?.speech_pitch, userPrefs?.speech_rate, userPrefs?.voice_name]
  );

  const submitVoiceQuery = useCallback(
    async (
      queryText: string,
      options?: {
        language?: LanguageCode;
        learningMode?: LearningMode;
        conversationId?: string | null;
        autoSpeak?: boolean;
      }
    ) => {
      const cleaned = queryText.trim();
      if (!cleaned) {
        useVoiceStore.getState().setState("IDLE");
        return null;
      }

      const store = useVoiceStore.getState();
      const lang = options?.language ?? store.language;
      const mode = options?.learningMode ?? store.learningMode;
      const convId = options?.conversationId ?? store.conversationId;

      store.setFinalTranscript(cleaned);
      store.setInterimTranscript("");
      store.setState("THINKING");

      try {
        const res = await aiApi.voiceTurn({
          message: cleaned,
          conversation_id: convId,
          language: lang,
          learning_mode: mode,
          depth: userPrefs?.explanation_depth ?? "balanced",
          input_mode: "voice",
          model_id: userPrefs?.preferred_model,
        });

        store.setConversationId(res.conversation_id);
        store.setLatestReply(res.reply);

        const shouldSpeak =
          options?.autoSpeak ?? (userPrefs?.auto_speak_responses ?? true);
        if (shouldSpeak && ttsSupported) {
          speakText(res.reply, lang);
        } else {
          store.setState("IDLE");
        }
        return res;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to reach VYOMA AI.";
        store.setError(msg);
        return null;
      }
    },
    [
      speakText,
      ttsSupported,
      userPrefs?.auto_speak_responses,
      userPrefs?.explanation_depth,
      userPrefs?.preferred_model,
    ]
  );

  const startListening = useCallback(async () => {
    const store = useVoiceStore.getState();
    // Interruption support: if AI is currently speaking, stop playback cleanly first
    if (store.state === "SPEAKING") {
      ttsAdapter.stop();
      store.interrupt();
    }

    if (!sttSupported) {
      store.setError(
        "Browser speech recognition is unavailable here. Use the text box below to ask VYOMA."
      );
      return;
    }

    transcriptRef.current = "";
    submittedRef.current = false;
    store.setInterimTranscript("");
    store.setFinalTranscript("");
    store.setError(null);
    store.setState("LISTENING");

    audioMonitor.start((level) => {
      useVoiceStore.getState().setAudioLevel(level);
    });

    sttAdapter.start(store.language, {
      onInterimResult: (text) => {
        transcriptRef.current = text;
        useVoiceStore.getState().setInterimTranscript(text);
      },
      onFinalResult: (text) => {
        transcriptRef.current = text;
        useVoiceStore.getState().setFinalTranscript(text);
      },
      onError: (msg) => {
        audioMonitor.stop();
        useVoiceStore.getState().setAudioLevel(0);
        useVoiceStore.getState().setError(msg);
      },
      onEnd: () => {
        audioMonitor.stop();
        useVoiceStore.getState().setAudioLevel(0);
        const finalText = transcriptRef.current.trim();
        if (finalText && !submittedRef.current) {
          submittedRef.current = true;
          useVoiceStore.getState().setState("TRANSCRIBING");
          submitVoiceQuery(finalText, { autoSpeak: true });
        } else if (useVoiceStore.getState().state === "LISTENING") {
          useVoiceStore.getState().setState("IDLE");
        }
      },
    });
  }, [sttSupported, submitVoiceQuery]);

  const stopListening = useCallback(() => {
    audioMonitor.stop();
    useVoiceStore.getState().setAudioLevel(0);
    sttAdapter.stop();
    const finalText = transcriptRef.current.trim();
    if (finalText && !submittedRef.current) {
      submittedRef.current = true;
      useVoiceStore.getState().setState("TRANSCRIBING");
      submitVoiceQuery(finalText, { autoSpeak: true });
    } else if (!finalText) {
      useVoiceStore.getState().setState("IDLE");
    }
  }, [submitVoiceQuery]);

  const interruptAndListen = useCallback(() => {
    ttsAdapter.stop();
    useVoiceStore.getState().interrupt();
    setTimeout(() => {
      startListening();
    }, 120);
  }, [startListening]);

  const stopAllAudio = useCallback(() => {
    audioMonitor.stop();
    sttAdapter.abort();
    ttsAdapter.stop();
    useVoiceStore.getState().setAudioLevel(0);
    useVoiceStore.getState().setTtsPaused(false);
    useVoiceStore.getState().setState("IDLE");
  }, []);

  const pauseSpeech = useCallback(() => {
    ttsAdapter.pause();
    useVoiceStore.getState().setTtsPaused(true);
  }, []);

  const resumeSpeech = useCallback(() => {
    ttsAdapter.resume();
    useVoiceStore.getState().setTtsPaused(false);
  }, []);

  useEffect(() => {
    return () => {
      audioMonitor.stop();
      sttAdapter.abort();
    };
  }, []);

  return {
    ...voiceStore,
    sttSupported,
    ttsSupported,
    availableVoices: ttsAdapter.getVoices(voiceStore.language),
    startListening,
    stopListening,
    interruptAndListen,
    stopAllAudio,
    speakText,
    pauseSpeech,
    resumeSpeech,
    submitVoiceQuery,
  };
}
