import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Animated,
  ActivityIndicator,
  Platform,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/api";
import { Audio } from "expo-av";
import { ChevronLeft, ChevronRight, Mic, Square, CheckCircle } from "lucide-react-native";
import { ASSESSMENT_QUESTIONS } from "./new-assessment";

const NAVY = "#0A0F1E";
const CARD_BG = "#131929";
const PRIMARY = "#4F8EF7";
const TEXT_PRIMARY = "#F0F4FF";
const TEXT_SECONDARY = "#8A9BBF";
const BORDER = "rgba(255,255,255,0.08)";
const DANGER = "#FF6B6B";

type RecordingState = "idle" | "recording" | "stopped" | "processing";
type ProcessingStep = "uploading" | "transcribing" | "analyzing" | null;

const IS_WEB = Platform.OS === "web";

function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export default function RecordScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();

  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [recordingState, setRecordingState] = useState<RecordingState>("idle");
  const [processingStep, setProcessingStep] = useState<ProcessingStep>(null);
  const [recordingDurationMs, setRecordingDurationMs] = useState(0);
  const [totalDurationMs, setTotalDurationMs] = useState(0);
  const [recordedUri, setRecordedUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Prevents double-tap races while the recorder is initializing on iOS
  const isInitializingRef = useRef(false);
  const recordingRef = useRef<Audio.Recording | null>(null);
  const durationTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const pulseLoop = useRef<Animated.CompositeAnimation | null>(null);
  const progressAnim = useRef(new Animated.Value(0)).current;
  const questionAnim = useRef(new Animated.Value(1)).current;
  const outerPulseAnim = useRef(new Animated.Value(1)).current;
  const outerPulseLoop = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    return () => {
      if (durationTimerRef.current) clearInterval(durationTimerRef.current);
      recordingRef.current?.stopAndUnloadAsync().catch(() => {});
      pulseLoop.current?.stop();
      outerPulseLoop.current?.stop();
    };
  }, []);

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: (currentQuestion + 1) / ASSESSMENT_QUESTIONS.length,
      duration: 400,
      useNativeDriver: false,
    }).start();
  }, [currentQuestion]);

  const animateQuestionChange = (direction: "next" | "prev", callback: () => void) => {
    const toValue = direction === "next" ? 0 : 0;
    Animated.timing(questionAnim, { toValue: 0.92, duration: 120, useNativeDriver: true }).start(() => {
      callback();
      Animated.spring(questionAnim, { toValue: 1, useNativeDriver: true, tension: 180, friction: 12 }).start();
    });
  };

  const startPulse = () => {
    pulseLoop.current = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.18, duration: 700, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
      ])
    );
    pulseLoop.current.start();

    outerPulseLoop.current = Animated.loop(
      Animated.sequence([
        Animated.timing(outerPulseAnim, { toValue: 1.6, duration: 1000, useNativeDriver: true }),
        Animated.timing(outerPulseAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
      ])
    );
    outerPulseLoop.current.start();
  };

  const stopPulse = () => {
    pulseLoop.current?.stop();
    outerPulseLoop.current?.stop();
    Animated.timing(pulseAnim, { toValue: 1, duration: 150, useNativeDriver: true }).start();
    Animated.timing(outerPulseAnim, { toValue: 1, duration: 150, useNativeDriver: true }).start();
  };

  const handleStartRecording = async () => {
    if (IS_WEB) {
      Alert.alert("Not supported", "Recording is only available on the mobile app.");
      return;
    }

    // Guard: block double-tap while the audio system is initializing (common iOS race)
    if (isInitializingRef.current) {
      console.log("[Recording] Already initializing — ignoring duplicate tap");
      return;
    }
    if (recordingState === "recording") {
      console.log("[Recording] Already recording — ignoring tap");
      return;
    }

    isInitializingRef.current = true;

    try {
      // Clean up any stale recorder left over from a prior session (iOS will reject
      // prepareToRecordAsync if the previous Recording object was never fully unloaded)
      if (recordingRef.current) {
        console.log("[Recording] Cleaning up stale recorder from prior session...");
        try {
          await recordingRef.current.stopAndUnloadAsync();
        } catch (cleanupErr) {
          // Expected if the recorder was already stopped; safe to ignore
          console.log("[Recording] Stale recorder cleanup (expected):", cleanupErr);
        }
        recordingRef.current = null;
      }

      // Check / request microphone permission
      console.log("[Recording] Requesting microphone permission...");
      const { status, canAskAgain } = await Audio.requestPermissionsAsync();
      console.log("[Recording] Permission status:", status, "canAskAgain:", canAskAgain);

      if (status !== "granted") {
        const msg = canAskAgain
          ? "Microphone access is needed to record audio."
          : "Microphone access was denied. Please enable it in Settings → Privacy → Microphone.";
        Alert.alert("Permission Required", msg);
        return;
      }

      // Set iOS audio mode so the session routes through the recording chain
      console.log("[Recording] Setting audio mode for iOS recording...");
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      console.log("[Recording] Audio mode set successfully");

      // Create and prepare a fresh recorder every time (never reuse a used instance)
      console.log("[Recording] Creating and preparing recorder...");
      setRecordingDurationMs(0);
      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      console.log("[Recording] Recorder prepared — starting...");

      await recording.startAsync();
      console.log("[Recording] Recording started successfully");

      recordingRef.current = recording;
      setRecordingState("recording");
      startPulse();

      durationTimerRef.current = setInterval(() => {
        setRecordingDurationMs((prev) => prev + 100);
      }, 100);
    } catch (err) {
      console.error("[Recording] Failed to start recording:", err);

      // Reset audio mode so playback works normally after the failure
      try {
        await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true });
      } catch (resetErr) {
        console.error("[Recording] Audio mode reset failed:", resetErr);
      }

      // Unload any partially-initialized recorder
      if (recordingRef.current) {
        try { await recordingRef.current.stopAndUnloadAsync(); } catch {}
        recordingRef.current = null;
      }

      // Surface a specific message based on the underlying cause
      const msg = err instanceof Error ? err.message.toLowerCase() : "";
      if (msg.includes("permission") || msg.includes("not authorized")) {
        Alert.alert("Microphone Blocked", "Please enable microphone access in Settings → Privacy → Microphone.");
      } else if (msg.includes("busy") || msg.includes("already in use") || msg.includes("another recording")) {
        Alert.alert("Microphone Busy", "Another app is using the microphone. Close other apps and try again.");
      } else {
        Alert.alert("Recording Failed", "Could not start recording. Please try again.");
      }

      setRecordingState("idle");
    } finally {
      // Always release the initializing lock so the button becomes tappable again
      isInitializingRef.current = false;
    }
  };

  const handleStopRecording = async () => {
    try {
      if (durationTimerRef.current) {
        clearInterval(durationTimerRef.current);
        durationTimerRef.current = null;
      }
      stopPulse();

      const recording = recordingRef.current;
      if (!recording) return;

      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      recordingRef.current = null;
      setRecordingState("stopped");
      setTotalDurationMs((prev) => prev + recordingDurationMs);

      if (uri) {
        setRecordedUri(uri);
        await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true });
      }
    } catch {
      Alert.alert("Error", "Could not stop recording. Please try again.");
      setRecordingState("idle");
    }
  };

  const submitMutation = useMutation({
    mutationFn: async (uri: string) => {
      setProcessingStep("uploading");
      const formData = new FormData();
      formData.append("audio", {
        uri,
        name: `attachment-assessment-${id}.m4a`,
        type: "audio/m4a",
      } as any);
      await api.upload(`/api/attachment/${id}/upload`, formData);

      setProcessingStep("transcribing");
      await api.post(`/api/attachment/${id}/transcribe`);

      setProcessingStep("analyzing");
      await api.post(`/api/attachment/${id}/analyze`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attachment-assessments"] });
      queryClient.invalidateQueries({ queryKey: ["attachment", id] });
      router.replace({ pathname: "/(app)/attachment-flow/[id]/result" as any, params: { id } });
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Something went wrong.";
      setError(message);
      setRecordingState("stopped");
      setProcessingStep(null);
    },
  });

  const handleSubmit = () => {
    if (!recordedUri) return;
    setRecordingState("processing");
    submitMutation.mutate(recordedUri);
  };

  const handleReRecord = async () => {
    setRecordedUri(null);
    setRecordingState("idle");
    setRecordingDurationMs(0);
    setTotalDurationMs(0);
  };

  const question = ASSESSMENT_QUESTIONS[currentQuestion];
  const isProcessing = recordingState === "processing";

  const processingLabel =
    processingStep === "uploading"
      ? "Uploading your recording..."
      : processingStep === "transcribing"
      ? "Transcribing your responses..."
      : processingStep === "analyzing"
      ? "Analyzing your attachment patterns..."
      : "Processing...";

  return (
    <LinearGradient colors={[NAVY, "#0D1526", "#0A1220"]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]} testID="record-screen">
        {/* Header */}
        <View
          style={{
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: 12,
            maxWidth: 440,
            width: "100%",
            alignSelf: "center",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 }}>
            <Pressable
              onPress={() => router.back()}
              testID="back-button"
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                backgroundColor: CARD_BG,
                borderWidth: 1,
                borderColor: BORDER,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ChevronLeft size={20} color={TEXT_SECONDARY} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 18, fontWeight: "700", color: TEXT_PRIMARY }}>Record Responses</Text>
              <Text style={{ fontSize: 13, color: TEXT_SECONDARY, marginTop: 1 }}>
                Question {currentQuestion + 1} of {ASSESSMENT_QUESTIONS.length}
              </Text>
            </View>
            {recordedUri && recordingState === "stopped" ? (
              <View
                style={{
                  backgroundColor: "rgba(82,217,160,0.15)",
                  borderRadius: 12,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderWidth: 1,
                  borderColor: "rgba(82,217,160,0.3)",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <CheckCircle size={13} color="#52D9A0" />
                <Text style={{ fontSize: 12, fontWeight: "600", color: "#52D9A0" }}>Recorded</Text>
              </View>
            ) : null}
          </View>

          {/* Progress bar */}
          <View style={{ height: 4, backgroundColor: "rgba(255,255,255,0.06)", borderRadius: 2, overflow: "hidden" }}>
            <Animated.View
              style={{
                height: "100%",
                borderRadius: 2,
                backgroundColor: PRIMARY,
                width: progressAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: ["0%", "100%"],
                }),
              }}
            />
          </View>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingBottom: 40,
            maxWidth: 440,
            width: "100%",
            alignSelf: "center",
          }}
          showsVerticalScrollIndicator={false}
        >
          {/* Question card */}
          <Animated.View
            style={{
              transform: [{ scale: questionAnim }],
              backgroundColor: CARD_BG,
              borderRadius: 24,
              padding: 24,
              marginBottom: 24,
              borderWidth: 1,
              borderColor: BORDER,
            }}
          >
            <View
              style={{
                backgroundColor: "rgba(79,142,247,0.12)",
                borderRadius: 12,
                paddingHorizontal: 12,
                paddingVertical: 6,
                alignSelf: "flex-start",
                marginBottom: 16,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: "700", color: PRIMARY, letterSpacing: 0.5 }}>
                Question {question.number}
              </Text>
            </View>
            <Text style={{ fontSize: 19, fontWeight: "700", color: TEXT_PRIMARY, lineHeight: 28, marginBottom: 12 }}>
              "{question.prompt}"
            </Text>
            <Text style={{ fontSize: 14, color: TEXT_SECONDARY, lineHeight: 22, fontStyle: "italic" }}>
              {question.context}
            </Text>
          </Animated.View>

          {/* Navigation between questions */}
          <View style={{ flexDirection: "row", gap: 10, marginBottom: 32 }}>
            <Pressable
              testID="prev-question-button"
              onPress={() => animateQuestionChange("prev", () => setCurrentQuestion((q) => Math.max(0, q - 1)))}
              disabled={currentQuestion === 0}
              style={{
                flex: 1,
                paddingVertical: 13,
                borderRadius: 14,
                backgroundColor: CARD_BG,
                borderWidth: 1,
                borderColor: BORDER,
                alignItems: "center",
                flexDirection: "row",
                justifyContent: "center",
                gap: 6,
                opacity: currentQuestion === 0 ? 0.35 : 1,
              }}
            >
              <ChevronLeft size={16} color={TEXT_SECONDARY} />
              <Text style={{ fontSize: 14, fontWeight: "600", color: TEXT_SECONDARY }}>Previous</Text>
            </Pressable>
            <Pressable
              testID="next-question-button"
              onPress={() =>
                animateQuestionChange("next", () =>
                  setCurrentQuestion((q) => Math.min(ASSESSMENT_QUESTIONS.length - 1, q + 1))
                )
              }
              disabled={currentQuestion === ASSESSMENT_QUESTIONS.length - 1}
              style={{
                flex: 1,
                paddingVertical: 13,
                borderRadius: 14,
                backgroundColor: CARD_BG,
                borderWidth: 1,
                borderColor: BORDER,
                alignItems: "center",
                flexDirection: "row",
                justifyContent: "center",
                gap: 6,
                opacity: currentQuestion === ASSESSMENT_QUESTIONS.length - 1 ? 0.35 : 1,
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: "600", color: TEXT_SECONDARY }}>Next</Text>
              <ChevronRight size={16} color={TEXT_SECONDARY} />
            </Pressable>
          </View>

          {/* Recording controls */}
          {isProcessing ? (
            <View
              style={{
                backgroundColor: CARD_BG,
                borderRadius: 24,
                padding: 40,
                alignItems: "center",
                gap: 16,
                borderWidth: 1,
                borderColor: BORDER,
              }}
              testID="processing-state"
            >
              <ActivityIndicator color={PRIMARY} size="large" />
              <Text style={{ fontSize: 16, fontWeight: "600", color: TEXT_PRIMARY, textAlign: "center" }}>
                {processingLabel}
              </Text>
              <Text style={{ fontSize: 13, color: TEXT_SECONDARY, textAlign: "center" }}>
                This may take a minute...
              </Text>
            </View>
          ) : recordingState === "idle" ? (
            <View style={{ alignItems: "center", gap: 20 }}>
              {/* Outer pulse ring */}
              <View style={{ alignItems: "center", justifyContent: "center", width: 160, height: 160 }}>
                <Pressable
                  testID="record-button"
                  onPress={handleStartRecording}
                  style={{
                    width: 120,
                    height: 120,
                    borderRadius: 60,
                    backgroundColor: DANGER,
                    alignItems: "center",
                    justifyContent: "center",
                    shadowColor: DANGER,
                    shadowOffset: { width: 0, height: 0 },
                    shadowOpacity: 0.5,
                    shadowRadius: 24,
                    elevation: 10,
                  }}
                >
                  <Mic size={48} color="white" />
                </Pressable>
              </View>
              <Text style={{ fontSize: 15, color: TEXT_SECONDARY }}>Tap to start recording</Text>
              <Text style={{ fontSize: 12, color: TEXT_SECONDARY, opacity: 0.6, textAlign: "center", paddingHorizontal: 20 }}>
                Record all your answers in one continuous session — narrate your thoughts for each question
              </Text>
            </View>
          ) : recordingState === "recording" ? (
            <View style={{ alignItems: "center", gap: 20 }}>
              {/* Animated pulsing record button */}
              <View style={{ alignItems: "center", justifyContent: "center", width: 200, height: 200 }}>
                <Animated.View
                  style={{
                    position: "absolute",
                    width: 160,
                    height: 160,
                    borderRadius: 80,
                    backgroundColor: DANGER + "20",
                    transform: [{ scale: outerPulseAnim }],
                  }}
                />
                <Animated.View
                  style={{
                    width: 120,
                    height: 120,
                    borderRadius: 60,
                    backgroundColor: DANGER,
                    alignItems: "center",
                    justifyContent: "center",
                    transform: [{ scale: pulseAnim }],
                    shadowColor: DANGER,
                    shadowOffset: { width: 0, height: 0 },
                    shadowOpacity: 0.6,
                    shadowRadius: 30,
                    elevation: 12,
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 3,
                    }}
                  >
                    {[0, 1, 2, 3].map((i) => (
                      <View
                        key={i}
                        style={{
                          width: 3,
                          height: 16 + (i % 2 === 0 ? 6 : 0),
                          backgroundColor: "white",
                          borderRadius: 2,
                          opacity: 0.9,
                        }}
                      />
                    ))}
                  </View>
                </Animated.View>
              </View>

              <Text
                style={{
                  fontSize: 48,
                  fontWeight: "700",
                  color: TEXT_PRIMARY,
                  letterSpacing: -2,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {formatDuration(recordingDurationMs)}
              </Text>

              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: DANGER,
                  }}
                />
                <Text style={{ fontSize: 14, fontWeight: "600", color: DANGER, letterSpacing: 0.5 }}>
                  Recording...
                </Text>
              </View>

              <Pressable
                testID="stop-button"
                onPress={handleStopRecording}
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: 36,
                  backgroundColor: "rgba(255,107,107,0.15)",
                  borderWidth: 2,
                  borderColor: DANGER,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Square size={28} color={DANGER} fill={DANGER} />
              </Pressable>
              <Text style={{ fontSize: 13, color: TEXT_SECONDARY }}>Tap to stop</Text>
            </View>
          ) : recordingState === "stopped" ? (
            <View style={{ gap: 14 }}>
              {error ? (
                <View
                  style={{
                    backgroundColor: "rgba(255,107,107,0.12)",
                    borderRadius: 14,
                    padding: 14,
                    borderWidth: 1,
                    borderColor: "rgba(255,107,107,0.3)",
                  }}
                >
                  <Text style={{ color: DANGER, fontSize: 14 }}>{error}</Text>
                </View>
              ) : null}

              {/* Recording summary */}
              <View
                style={{
                  backgroundColor: "rgba(82,217,160,0.08)",
                  borderRadius: 18,
                  padding: 20,
                  borderWidth: 1,
                  borderColor: "rgba(82,217,160,0.25)",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <CheckCircle size={32} color="#52D9A0" />
                <Text style={{ fontSize: 18, fontWeight: "700", color: "#52D9A0" }}>Recording Complete</Text>
                <Text style={{ fontSize: 14, color: TEXT_SECONDARY }}>
                  Duration: {formatDuration(totalDurationMs + recordingDurationMs)}
                </Text>
                <Text
                  style={{
                    fontSize: 13,
                    color: TEXT_SECONDARY,
                    textAlign: "center",
                    lineHeight: 20,
                    marginTop: 4,
                  }}
                >
                  Ready to analyze your attachment style. This may take a couple minutes.
                </Text>
              </View>

              <Pressable
                testID="submit-recording-button"
                onPress={handleSubmit}
                style={{ borderRadius: 50, overflow: "hidden" }}
              >
                <LinearGradient
                  colors={["#FF6B9D", "#FF8C61"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{
                    paddingVertical: 17,
                    alignItems: "center",
                    flexDirection: "row",
                    justifyContent: "center",
                    gap: 10,
                  }}
                >
                  <CheckCircle size={20} color="white" />
                  <Text style={{ color: "white", fontSize: 17, fontWeight: "700" }}>Analyze My Responses</Text>
                </LinearGradient>
              </Pressable>

              <Pressable
                testID="rerecord-button"
                onPress={handleReRecord}
                style={{
                  paddingVertical: 14,
                  borderRadius: 50,
                  borderWidth: 1,
                  borderColor: "rgba(255,107,107,0.3)",
                  alignItems: "center",
                  backgroundColor: "rgba(255,107,107,0.07)",
                }}
              >
                <Text style={{ fontSize: 15, fontWeight: "600", color: DANGER }}>Re-record</Text>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
