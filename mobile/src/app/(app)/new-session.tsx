import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Animated,
  Platform,
  Modal,
  Dimensions,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/api";
import type { AppSession } from "@/types/session";
import type { AttachmentAssessment } from "@/types/attachment";
import { RELATIONSHIP_TYPE_ICONS, RELATIONSHIP_TYPE_LABELS } from "@/types/attachment";
import * as DocumentPicker from "expo-document-picker";
import { Audio } from "expo-av";
import {
  ChevronLeft,
  ChevronRight,
  Upload,
  FileAudio,
  Mic,
  Square,
  Play,
  Pause,
  FileText,
  MessageSquare,
  NotebookPen,
  X,
  CheckCircle,
  AlertCircle,
  Info,
  Lightbulb,
  Sparkles,
  ArrowRight,
  Link,
} from "lucide-react-native";

const IS_WEB = Platform.OS === "web";

const NAVY = "#0A0F1E";
const CARD_BG = "#131929";
const PRIMARY = "#4F8EF7";
const TEXT_PRIMARY = "#F0F4FF";
const TEXT_SECONDARY = "#8A9BBF";
const BORDER = "rgba(255,255,255,0.08)";
const INPUT_BG = "rgba(255,255,255,0.05)";
const DANGER = "#FF6B6B";
const ACCENT_GREEN = "#52D9A0";
const ACCENT_AMBER = "#F5A623";

type SessionType = "recorded_consent" | "personal_notes";
type AudioTab = "record" | "upload" | "transcript";
type RecordingState = "idle" | "recording" | "stopped";

type EvaluationResult = {
  overallQuality: "good" | "needs_improvement" | "limited";
  suggestions: Array<{
    type: string;
    message: string;
    example?: string;
  }>;
  strengths: string[];
  missingDimensions: string[];
  rewrittenExamples?: Array<{
    original: string;
    improved: string;
    reason: string;
  }>;
};

function sanitizeTitle(s: string): string {
  return (
    s
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "recording"
  );
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function QualityBadge({ quality }: { quality: EvaluationResult["overallQuality"] }) {
  const config = {
    good: { label: "Good", color: ACCENT_GREEN, bg: "rgba(82,217,160,0.15)", icon: CheckCircle },
    needs_improvement: { label: "Needs Improvement", color: ACCENT_AMBER, bg: "rgba(245,166,35,0.15)", icon: AlertCircle },
    limited: { label: "Limited", color: DANGER, bg: "rgba(255,107,107,0.15)", icon: AlertCircle },
  };
  const c = config[quality];
  const Icon = c.icon;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        backgroundColor: c.bg,
        borderRadius: 20,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderWidth: 1,
        borderColor: c.color + "40",
        alignSelf: "flex-start",
      }}
    >
      <Icon size={16} color={c.color} />
      <Text style={{ fontSize: 14, fontWeight: "700", color: c.color }}>{c.label}</Text>
    </View>
  );
}

export default function NewSession() {
  const queryClient = useQueryClient();

  const { data: attachmentAssessments } = useQuery({
    queryKey: ["attachment-assessments"],
    queryFn: () => api.get<AttachmentAssessment[]>("/api/attachment"),
  });

  const analyzedAssessments = (attachmentAssessments ?? []).filter(
    (a) => a.status === "ANALYZED"
  );

  // --- Session type selection ---
  const [sessionType, setSessionType] = useState<SessionType | null>(null);
  const formRevealAnim = useRef(new Animated.Value(0)).current;

  // --- Basic fields ---
  const [title, setTitle] = useState("");
  const [sessionDate, setSessionDate] = useState(new Date().toISOString().split("T")[0]);
  const [datePickerDate, setDatePickerDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    uri: string;
    mimeType?: string;
    file?: File;
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // --- Audio tab state ---
  const [audioTab, setAudioTab] = useState<AudioTab>(IS_WEB ? "upload" : "record");

  // --- Transcript state ---
  const [transcriptText, setTranscriptText] = useState("");
  const [transcriptFile, setTranscriptFile] = useState<{ name: string; uri: string } | null>(null);

  // --- Recording state ---
  const [recordingState, setRecordingState] = useState<RecordingState>("idle");
  const [recordingDurationMs, setRecordingDurationMs] = useState(0);
  const recordingRef = useRef<Audio.Recording | null>(null);
  const durationTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // --- Playback state ---
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackDurationMs, setPlaybackDurationMs] = useState(0);

  // --- Attachment assessment ---
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string | null>(null);
  const [showAssessmentPicker, setShowAssessmentPicker] = useState(false);

  // --- Evaluation state ---
  const [evaluating, setEvaluating] = useState(false);
  const [evaluationResult, setEvaluationResult] = useState<EvaluationResult | null>(null);
  const [showEvaluationModal, setShowEvaluationModal] = useState(false);

  // --- Animations ---
  const submitScale = useRef(new Animated.Value(1)).current;
  const filePickerAnim = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const pulseLoop = useRef<Animated.CompositeAnimation | null>(null);
  const evaluateBtnScale = useRef(new Animated.Value(1)).current;

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (durationTimerRef.current) clearInterval(durationTimerRef.current);
      if (recordingRef.current) {
        recordingRef.current.stopAndUnloadAsync().catch(() => {});
      }
      if (sound) {
        sound.unloadAsync().catch(() => {});
      }
      pulseLoop.current?.stop();
    };
  }, [sound]);

  // Animate form in when session type is selected
  const handleSelectSessionType = (type: SessionType) => {
    setSessionType(type);
    setTranscriptText("");
    setTranscriptFile(null);
    setSelectedFile(null);
    setError(null);
    setConsentConfirmed(false);
    Animated.spring(formRevealAnim, {
      toValue: 1,
      useNativeDriver: true,
      tension: 80,
      friction: 12,
    }).start();
  };

  // --- Pulse animation ---
  const startPulse = () => {
    pulseLoop.current = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.12, duration: 700, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
      ])
    );
    pulseLoop.current.start();
  };

  const stopPulse = () => {
    pulseLoop.current?.stop();
    Animated.timing(pulseAnim, { toValue: 1, duration: 150, useNativeDriver: true }).start();
  };

  // --- Recording ---
  const handleStartRecording = async () => {
    if (IS_WEB) return;
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== "granted") return;

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      if (sound) {
        await sound.unloadAsync();
        setSound(null);
        setIsPlaying(false);
      }

      setSelectedFile(null);
      setRecordingDurationMs(0);

      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      await recording.startAsync();
      recordingRef.current = recording;
      setRecordingState("recording");
      startPulse();

      durationTimerRef.current = setInterval(() => {
        setRecordingDurationMs((prev) => prev + 100);
      }, 100);
    } catch {
      setError("Could not start recording. Please try again.");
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

      if (uri) {
        const fileName = `${sanitizeTitle(title || "recording")}_${sessionDate}.m4a`;
        setSelectedFile({ uri, name: fileName, mimeType: "audio/m4a" });
        setPlaybackDurationMs(recordingDurationMs);

        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
        });
      }
    } catch {
      setError("Could not stop recording. Please try again.");
      setRecordingState("idle");
    }
  };

  const handlePlayPause = async () => {
    try {
      if (!selectedFile?.uri) return;

      if (sound) {
        if (isPlaying) {
          await sound.pauseAsync();
          setIsPlaying(false);
        } else {
          await sound.playAsync();
          setIsPlaying(true);
        }
      } else {
        const { sound: newSound } = await Audio.Sound.createAsync(
          { uri: selectedFile.uri },
          { shouldPlay: true },
          (status) => {
            if (!status.isLoaded) return;
            if (status.didJustFinish) {
              setIsPlaying(false);
            }
          }
        );
        setSound(newSound);
        setIsPlaying(true);
      }
    } catch {
      setError("Could not play recording.");
    }
  };

  const handleReRecord = async () => {
    if (sound) {
      await sound.unloadAsync().catch(() => {});
      setSound(null);
      setIsPlaying(false);
    }
    setSelectedFile(null);
    setRecordingState("idle");
    setRecordingDurationMs(0);
    setPlaybackDurationMs(0);
  };

  // --- File pickers ---
  const handlePickFile = async () => {
    Animated.sequence([
      Animated.timing(filePickerAnim, { toValue: 0.97, duration: 80, useNativeDriver: true }),
      Animated.timing(filePickerAnim, { toValue: 1, duration: 80, useNativeDriver: true }),
    ]).start();
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["audio/*", "audio/mpeg", "audio/mp4", "audio/wav", "audio/x-m4a"],
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets[0]) {
        setSelectedFile(result.assets[0]);
      }
    } catch {
      setError("Could not select file. Please try again.");
    }
  };

  const handlePickTextFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["text/plain", "text/*"],
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        const text = await fetch(asset.uri).then((r) => r.text());
        setTranscriptText(text);
        setTranscriptFile({ name: asset.name, uri: asset.uri });
      }
    } catch {
      setError("Could not read file. Please try again.");
    }
  };

  // --- Tab switching ---
  const handleTabSwitch = (tab: AudioTab) => {
    if (recordingState === "recording") return;
    setAudioTab(tab);
    setError(null);
  };

  // --- Personal notes evaluation ---
  const handleEvaluateNotes = async () => {
    if (transcriptText.trim().length < 50) return;
    setEvaluating(true);
    setError(null);
    try {
      const result = await api.post<EvaluationResult>("/api/sessions/evaluate-notes-preview", {
        transcriptText: transcriptText.trim(),
      });
      setEvaluationResult(result);
      setShowEvaluationModal(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to evaluate notes. Please try again.";
      setError(msg);
    } finally {
      setEvaluating(false);
    }
  };

  // --- Submit ---
  const createMutation = useMutation({
    mutationFn: (data: {
      title: string;
      sessionDate: string;
      consentConfirmed: boolean;
      sessionType: string;
      attachmentAssessmentId?: string;
    }) => api.post<AppSession>("/api/sessions", data),
  });

  const handleSubmit = async () => {
    setError(null);
    if (!title.trim()) {
      setError("Please enter a session title.");
      return;
    }
    if (!sessionDate) {
      setError("Please select a date.");
      return;
    }

    if (sessionType === "recorded_consent") {
      if (!consentConfirmed) {
        setError("Please confirm consent before proceeding.");
        return;
      }
      if (audioTab === "transcript") {
        if (!transcriptText.trim()) {
          setError("Please enter or upload a transcript.");
          return;
        }
      } else if (!selectedFile) {
        setError("Please select or record an audio file.");
        return;
      }
    } else {
      // personal_notes — allow audio (record/upload) or text
      if (audioTab === "transcript") {
        if (!transcriptText.trim()) {
          setError("Please write your observations before submitting.");
          return;
        }
      } else if (!selectedFile) {
        setError("Please record or upload an audio note, or switch to the Notes tab to type.");
        return;
      }
    }

    setUploading(true);
    try {
      const session = await createMutation.mutateAsync({
        title: title.trim(),
        sessionDate,
        consentConfirmed: sessionType === "recorded_consent" ? consentConfirmed : true,
        sessionType: sessionType ?? "recorded_consent",
        ...(selectedAssessmentId ? { attachmentAssessmentId: selectedAssessmentId } : {}),
      });
      if (!session?.id) throw new Error("Failed to create session");

      if (audioTab === "transcript") {
        await api.post(`/api/sessions/${session.id}/upload-transcript`, {
          transcriptText: transcriptText.trim(),
        });
      } else {
        const formData = new FormData();
        if (IS_WEB) {
          const nativeFile: File | undefined = (selectedFile as any).file;
          if (nativeFile) {
            formData.append("audio", nativeFile, selectedFile!.name);
          } else {
            const response = await fetch(selectedFile!.uri);
            const blob = await response.blob();
            formData.append("audio", blob, selectedFile!.name);
          }
        } else {
          formData.append("audio", {
            uri: selectedFile!.uri,
            name: selectedFile!.name,
            type: selectedFile!.mimeType ?? "audio/mpeg",
          } as any);
        }
        await api.upload(`/api/sessions/${session.id}/upload`, formData);
      }

      queryClient.invalidateQueries({ queryKey: ["sessions"] });
      router.replace({
        pathname: "/session/[id]" as any,
        params: { id: session.id },
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Something went wrong. Please try again.";
      setError(message);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmitPressIn = () => {
    Animated.spring(submitScale, {
      toValue: 0.97,
      useNativeDriver: true,
      tension: 200,
      friction: 10,
    }).start();
  };
  const handleSubmitPressOut = () => {
    Animated.spring(submitScale, {
      toValue: 1,
      useNativeDriver: true,
      tension: 200,
      friction: 10,
    }).start();
  };

  const formOpacity = formRevealAnim;
  const formTranslateY = formRevealAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [18, 0],
  });

  // --- Evaluation Modal ---
  const EvaluationModal = () => {
    if (!evaluationResult) return null;

    return (
      <Modal
        visible={showEvaluationModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowEvaluationModal(false)}
      >
        <LinearGradient colors={[NAVY, "#0D1526", "#0A1220"]} style={{ flex: 1 }}>
          <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
            {/* Modal Header */}
            <View
              style={{
                paddingHorizontal: 20,
                paddingTop: 12,
                paddingBottom: 16,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                borderBottomWidth: 1,
                borderBottomColor: BORDER,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    backgroundColor: "rgba(79,142,247,0.15)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Sparkles size={18} color={PRIMARY} />
                </View>
                <View>
                  <Text style={{ fontSize: 17, fontWeight: "700", color: TEXT_PRIMARY }}>
                    Notes Analysis
                  </Text>
                  <Text style={{ fontSize: 12, color: TEXT_SECONDARY, marginTop: 1 }}>
                    AI-powered quality review
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => setShowEvaluationModal(false)}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: INPUT_BG,
                  borderWidth: 1,
                  borderColor: BORDER,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <X size={16} color={TEXT_SECONDARY} />
              </Pressable>
            </View>

            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
              showsVerticalScrollIndicator={false}
            >
              {/* Overall Quality */}
              <View
                style={{
                  backgroundColor: CARD_BG,
                  borderRadius: 20,
                  padding: 20,
                  marginBottom: 16,
                  borderWidth: 1,
                  borderColor: BORDER,
                  gap: 12,
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: "600",
                    color: TEXT_SECONDARY,
                    letterSpacing: 0.8,
                    textTransform: "uppercase",
                  }}
                >
                  Overall Quality
                </Text>
                <QualityBadge quality={evaluationResult.overallQuality} />
              </View>

              {/* Strengths */}
              {evaluationResult.strengths.length > 0 ? (
                <View
                  style={{
                    backgroundColor: "rgba(82,217,160,0.06)",
                    borderRadius: 20,
                    padding: 20,
                    marginBottom: 16,
                    borderWidth: 1,
                    borderColor: "rgba(82,217,160,0.2)",
                    gap: 12,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "600",
                      color: ACCENT_GREEN,
                      letterSpacing: 0.8,
                      textTransform: "uppercase",
                    }}
                  >
                    Strengths
                  </Text>
                  {evaluationResult.strengths.map((s, i) => (
                    <View key={i} style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
                      <View
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 10,
                          backgroundColor: "rgba(82,217,160,0.2)",
                          alignItems: "center",
                          justifyContent: "center",
                          marginTop: 1,
                          flexShrink: 0,
                        }}
                      >
                        <Text style={{ fontSize: 10, color: ACCENT_GREEN, fontWeight: "700" }}>✓</Text>
                      </View>
                      <Text style={{ flex: 1, fontSize: 14, color: TEXT_PRIMARY, lineHeight: 20 }}>
                        {s}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {/* Suggestions */}
              {evaluationResult.suggestions.length > 0 ? (
                <View style={{ marginBottom: 16, gap: 10 }}>
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "600",
                      color: TEXT_SECONDARY,
                      letterSpacing: 0.8,
                      textTransform: "uppercase",
                      marginBottom: 4,
                    }}
                  >
                    Suggestions
                  </Text>
                  {evaluationResult.suggestions.map((s, i) => (
                    <View
                      key={i}
                      style={{
                        backgroundColor: "rgba(245,166,35,0.07)",
                        borderRadius: 16,
                        padding: 16,
                        borderWidth: 1,
                        borderColor: "rgba(245,166,35,0.2)",
                        gap: 8,
                      }}
                    >
                      <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
                        <Lightbulb size={16} color={ACCENT_AMBER} style={{ marginTop: 1 }} />
                        <View style={{ flex: 1, gap: 4 }}>
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: "700",
                              color: ACCENT_AMBER,
                              letterSpacing: 0.3,
                              textTransform: "uppercase",
                            }}
                          >
                            {s.type}
                          </Text>
                          <Text style={{ fontSize: 14, color: TEXT_PRIMARY, lineHeight: 20 }}>
                            {s.message}
                          </Text>
                        </View>
                      </View>
                      {s.example ? (
                        <View
                          style={{
                            backgroundColor: "rgba(245,166,35,0.08)",
                            borderRadius: 10,
                            padding: 10,
                            borderLeftWidth: 3,
                            borderLeftColor: ACCENT_AMBER,
                          }}
                        >
                          <Text style={{ fontSize: 13, color: TEXT_SECONDARY, lineHeight: 18, fontStyle: "italic" }}>
                            {s.example}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  ))}
                </View>
              ) : null}

              {/* Missing Dimensions */}
              {evaluationResult.missingDimensions.length > 0 ? (
                <View
                  style={{
                    backgroundColor: CARD_BG,
                    borderRadius: 20,
                    padding: 20,
                    marginBottom: 16,
                    borderWidth: 1,
                    borderColor: BORDER,
                    gap: 12,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "600",
                      color: TEXT_SECONDARY,
                      letterSpacing: 0.8,
                      textTransform: "uppercase",
                    }}
                  >
                    Missing Dimensions
                  </Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    {evaluationResult.missingDimensions.map((d, i) => (
                      <View
                        key={i}
                        style={{
                          backgroundColor: "rgba(79,142,247,0.12)",
                          borderRadius: 20,
                          paddingHorizontal: 12,
                          paddingVertical: 6,
                          borderWidth: 1,
                          borderColor: "rgba(79,142,247,0.25)",
                        }}
                      >
                        <Text style={{ fontSize: 13, color: PRIMARY, fontWeight: "600" }}>{d}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}

              {/* Rewritten Examples */}
              {evaluationResult.rewrittenExamples && evaluationResult.rewrittenExamples.length > 0 ? (
                <View style={{ marginBottom: 16, gap: 10 }}>
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "600",
                      color: TEXT_SECONDARY,
                      letterSpacing: 0.8,
                      textTransform: "uppercase",
                      marginBottom: 4,
                    }}
                  >
                    Phrase Improvements
                  </Text>
                  {evaluationResult.rewrittenExamples.map((ex, i) => (
                    <View
                      key={i}
                      style={{
                        backgroundColor: CARD_BG,
                        borderRadius: 16,
                        padding: 16,
                        borderWidth: 1,
                        borderColor: BORDER,
                        gap: 12,
                      }}
                    >
                      {/* Before */}
                      <View
                        style={{
                          backgroundColor: "rgba(255,107,107,0.08)",
                          borderRadius: 10,
                          padding: 12,
                          borderWidth: 1,
                          borderColor: "rgba(255,107,107,0.2)",
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: "600", color: DANGER, marginBottom: 4, letterSpacing: 0.5 }}>
                          BEFORE
                        </Text>
                        <Text style={{ fontSize: 13, color: TEXT_SECONDARY, lineHeight: 18 }}>{ex.original}</Text>
                      </View>

                      {/* Arrow */}
                      <View style={{ alignItems: "center" }}>
                        <ArrowRight size={16} color={TEXT_SECONDARY} />
                      </View>

                      {/* After */}
                      <View
                        style={{
                          backgroundColor: "rgba(82,217,160,0.08)",
                          borderRadius: 10,
                          padding: 12,
                          borderWidth: 1,
                          borderColor: "rgba(82,217,160,0.2)",
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: "600", color: ACCENT_GREEN, marginBottom: 4, letterSpacing: 0.5 }}>
                          IMPROVED
                        </Text>
                        <Text style={{ fontSize: 13, color: TEXT_PRIMARY, lineHeight: 18 }}>{ex.improved}</Text>
                      </View>

                      {ex.reason ? (
                        <Text style={{ fontSize: 12, color: TEXT_SECONDARY, lineHeight: 17, fontStyle: "italic" }}>
                          {ex.reason}
                        </Text>
                      ) : null}
                    </View>
                  ))}
                </View>
              ) : null}

              {/* Info note */}
              <View
                style={{
                  backgroundColor: "rgba(79,142,247,0.08)",
                  borderRadius: 16,
                  padding: 16,
                  borderWidth: 1,
                  borderColor: "rgba(79,142,247,0.2)",
                  flexDirection: "row",
                  gap: 10,
                  alignItems: "flex-start",
                  marginBottom: 20,
                }}
              >
                <Info size={16} color={PRIMARY} style={{ marginTop: 1 }} />
                <Text style={{ flex: 1, fontSize: 13, color: TEXT_SECONDARY, lineHeight: 19 }}>
                  Consider providing another session to build a more complete picture of this person's attachment style.
                </Text>
              </View>

              {/* Got it button */}
              <Pressable
                onPress={() => setShowEvaluationModal(false)}
                style={{
                  borderRadius: 50,
                  overflow: "hidden",
                }}
              >
                <LinearGradient
                  colors={["#5B9BFF", "#4F8EF7", "#3D7BE8"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{
                    paddingVertical: 16,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ color: "white", fontSize: 16, fontWeight: "700" }}>
                    Got it, continue editing
                  </Text>
                </LinearGradient>
              </Pressable>
            </ScrollView>
          </SafeAreaView>
        </LinearGradient>
      </Modal>
    );
  };

  return (
    <LinearGradient colors={[NAVY, "#0D1526", "#0A1220"]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]} testID="new-session-screen">
        {/* iOS modal handle bar */}
        <View style={{ alignItems: "center", paddingTop: 10, paddingBottom: 2 }}>
          <View
            style={{
              width: 36,
              height: 4,
              borderRadius: 2,
              backgroundColor: "rgba(255,255,255,0.18)",
            }}
          />
        </View>

        {/* iOS modal header: Cancel / Title / Create */}
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            paddingHorizontal: 16,
            paddingTop: 12,
            paddingBottom: 14,
            maxWidth: 440,
            width: "100%",
            alignSelf: "center",
          }}
        >
          <Pressable
            onPress={() => router.back()}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={{ color: PRIMARY, fontSize: 17 }}>Cancel</Text>
          </Pressable>
          <View style={{ alignItems: "center" }}>
            <Text style={{ color: TEXT_PRIMARY, fontSize: 17, fontWeight: "600" }}>
              New Session
            </Text>
            {sessionType !== null ? (
              <Text style={{ color: TEXT_SECONDARY, fontSize: 12, marginTop: 1 }}>
                {sessionType === "recorded_consent"
                  ? "Recorded Conversation"
                  : "Personal Notes"}
              </Text>
            ) : null}
          </View>
          <Pressable
            onPress={sessionType !== null ? handleSubmit : undefined}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            disabled={uploading || sessionType === null}
          >
            <Text
              style={{
                color: uploading || sessionType === null ? TEXT_SECONDARY : PRIMARY,
                fontSize: 17,
                fontWeight: "600",
              }}
            >
              {uploading ? "Creating..." : "Create"}
            </Text>
          </Pressable>
        </View>

        {/* Separator */}
        <View style={{ height: 1, backgroundColor: BORDER, marginBottom: 0 }} />

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingBottom: 40,
            maxWidth: 440,
            width: "100%",
            alignSelf: "center",
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* ─── Step 1: Session Type Selector ─── */}
          <View style={{ marginBottom: 24 }}>
            <Text
              style={{
                fontSize: 12,
                fontWeight: "600",
                color: TEXT_SECONDARY,
                marginBottom: 12,
                letterSpacing: 0.8,
                textTransform: "uppercase",
              }}
            >
              Session Type
            </Text>
            <View style={{ flexDirection: "row", gap: 12 }}>
              {/* Recorded Conversation card */}
              <Pressable
                testID="session-type-recorded"
                onPress={() => handleSelectSessionType("recorded_consent")}
                style={{
                  flex: 1,
                  backgroundColor:
                    sessionType === "recorded_consent"
                      ? "rgba(79,142,247,0.12)"
                      : CARD_BG,
                  borderRadius: 20,
                  padding: 18,
                  borderWidth: sessionType === "recorded_consent" ? 2 : 1,
                  borderColor:
                    sessionType === "recorded_consent" ? PRIMARY : BORDER,
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <View
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 16,
                    backgroundColor:
                      sessionType === "recorded_consent"
                        ? "rgba(79,142,247,0.2)"
                        : "rgba(138,155,191,0.1)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <MessageSquare
                    size={24}
                    color={sessionType === "recorded_consent" ? PRIMARY : TEXT_SECONDARY}
                  />
                </View>
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: "700",
                    color:
                      sessionType === "recorded_consent" ? PRIMARY : TEXT_PRIMARY,
                    textAlign: "center",
                    lineHeight: 18,
                  }}
                >
                  Recorded Conversation
                </Text>
                <Text
                  style={{
                    fontSize: 11,
                    color: TEXT_SECONDARY,
                    textAlign: "center",
                    lineHeight: 15,
                  }}
                >
                  A real conversation with their knowledge and consent
                </Text>
              </Pressable>

              {/* Personal Notes card */}
              <Pressable
                testID="session-type-personal-notes"
                onPress={() => handleSelectSessionType("personal_notes")}
                style={{
                  flex: 1,
                  backgroundColor:
                    sessionType === "personal_notes"
                      ? "rgba(82,217,160,0.08)"
                      : CARD_BG,
                  borderRadius: 20,
                  padding: 18,
                  borderWidth: sessionType === "personal_notes" ? 2 : 1,
                  borderColor:
                    sessionType === "personal_notes" ? ACCENT_GREEN : BORDER,
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <View
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 16,
                    backgroundColor:
                      sessionType === "personal_notes"
                        ? "rgba(82,217,160,0.2)"
                        : "rgba(138,155,191,0.1)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <NotebookPen
                    size={24}
                    color={sessionType === "personal_notes" ? ACCENT_GREEN : TEXT_SECONDARY}
                  />
                </View>
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: "700",
                    color:
                      sessionType === "personal_notes" ? ACCENT_GREEN : TEXT_PRIMARY,
                    textAlign: "center",
                    lineHeight: 18,
                  }}
                >
                  Personal Notes
                </Text>
                <Text
                  style={{
                    fontSize: 11,
                    color: TEXT_SECONDARY,
                    textAlign: "center",
                    lineHeight: 15,
                  }}
                >
                  My observations and thoughts about this person
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Separator when type chosen */}
          {sessionType !== null ? (
            <View
              style={{
                height: 1,
                backgroundColor: BORDER,
                marginBottom: 24,
              }}
            />
          ) : null}

          {/* ─── Step 2: Rest of the form (animated in) ─── */}
          {sessionType !== null ? (
            <Animated.View
              style={{ opacity: formOpacity, transform: [{ translateY: formTranslateY }] }}
            >
              {/* Error banner */}
              {error ? (
                <View
                  style={{
                    backgroundColor: "rgba(255,107,107,0.12)",
                    borderRadius: 12,
                    padding: 14,
                    marginBottom: 20,
                    borderWidth: 1,
                    borderColor: "rgba(255,107,107,0.3)",
                  }}
                >
                  <Text style={{ color: DANGER, fontSize: 14, lineHeight: 20 }}>{error}</Text>
                </View>
              ) : null}

              {/* Title */}
              <View
                style={{
                  backgroundColor: CARD_BG,
                  borderRadius: 24,
                  padding: 24,
                  borderWidth: 1,
                  borderColor: BORDER,
                  marginBottom: 16,
                }}
              >
                <View style={{ marginBottom: 20 }}>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "600",
                      color: TEXT_SECONDARY,
                      marginBottom: 8,
                      letterSpacing: 0.8,
                      textTransform: "uppercase",
                    }}
                  >
                    Session Title
                  </Text>
                  <TextInput
                    value={title}
                    onChangeText={setTitle}
                    placeholder={
                      sessionType === "personal_notes"
                        ? "e.g. Observations about Jordan"
                        : "e.g. Coffee date with Jordan"
                    }
                    placeholderTextColor="rgba(138,155,191,0.4)"
                    testID="title-input"
                    style={{
                      backgroundColor: INPUT_BG,
                      borderRadius: 14,
                      padding: 16,
                      fontSize: 16,
                      color: TEXT_PRIMARY,
                      borderWidth: 1,
                      borderColor: BORDER,
                    }}
                  />
                </View>

                {/* Date */}
                <View style={{ marginBottom: 0 }}>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "600",
                      color: TEXT_SECONDARY,
                      marginBottom: 8,
                      letterSpacing: 0.8,
                      textTransform: "uppercase",
                    }}
                  >
                    {sessionType === "personal_notes" ? "Date" : "Date of Recording"}
                  </Text>
                  <Pressable
                    onPress={() => setShowDatePicker(true)}
                    style={{
                      backgroundColor: INPUT_BG,
                      borderRadius: 14,
                      padding: 16,
                      borderWidth: 1,
                      borderColor: BORDER,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <Text style={{ fontSize: 16, color: TEXT_PRIMARY }}>
                      {datePickerDate.toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })}
                    </Text>
                    <Text style={{ fontSize: 18, color: TEXT_SECONDARY }}>📅</Text>
                  </Pressable>
                </View>
              </View>

              {/* Date Picker Modal (iOS) */}
              {IS_WEB ? null : Platform.OS === "ios" ? (
                <Modal
                  visible={showDatePicker}
                  transparent
                  animationType="slide"
                  onRequestClose={() => setShowDatePicker(false)}
                >
                  <Pressable
                    style={{
                      flex: 1,
                      backgroundColor: "rgba(0,0,0,0.5)",
                      justifyContent: "flex-end",
                    }}
                    onPress={() => setShowDatePicker(false)}
                  >
                    <Pressable onPress={(e) => e.stopPropagation()}>
                      <View
                        style={{
                          backgroundColor: "#131929",
                          borderTopLeftRadius: 24,
                          borderTopRightRadius: 24,
                          padding: 20,
                          borderTopWidth: 1,
                          borderColor: BORDER,
                        }}
                      >
                        <View
                          style={{
                            flexDirection: "row",
                            justifyContent: "space-between",
                            alignItems: "center",
                            marginBottom: 8,
                          }}
                        >
                          <Text style={{ fontSize: 16, fontWeight: "700", color: TEXT_PRIMARY }}>
                            Select Date
                          </Text>
                          <Pressable
                            onPress={() => setShowDatePicker(false)}
                            style={{
                              paddingHorizontal: 16,
                              paddingVertical: 8,
                              backgroundColor: PRIMARY,
                              borderRadius: 10,
                            }}
                          >
                            <Text style={{ color: "white", fontWeight: "600", fontSize: 14 }}>
                              Done
                            </Text>
                          </Pressable>
                        </View>
                        <DateTimePicker
                          value={datePickerDate}
                          mode="date"
                          display="spinner"
                          maximumDate={new Date()}
                          onChange={(_event, date) => {
                            if (date) {
                              setDatePickerDate(date);
                              setSessionDate(date.toISOString().split("T")[0]);
                            }
                          }}
                          textColor={TEXT_PRIMARY}
                          style={{ height: 200 }}
                        />
                      </View>
                    </Pressable>
                  </Pressable>
                </Modal>
              ) : showDatePicker ? (
                <DateTimePicker
                  value={datePickerDate}
                  mode="date"
                  display="default"
                  maximumDate={new Date()}
                  onChange={(_event, date) => {
                    setShowDatePicker(false);
                    if (date) {
                      setDatePickerDate(date);
                      setSessionDate(date.toISOString().split("T")[0]);
                    }
                  }}
                />
              ) : null}

              {/* ─── Input section (conditional on session type) ─── */}
              <View
                style={{
                  backgroundColor: CARD_BG,
                  borderRadius: 24,
                  padding: 24,
                  borderWidth: 1,
                  borderColor: BORDER,
                  marginBottom: 16,
                }}
              >
                {/* Section label */}
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "600",
                    color: TEXT_SECONDARY,
                    marginBottom: 16,
                    letterSpacing: 0.8,
                    textTransform: "uppercase",
                  }}
                >
                  {sessionType === "personal_notes" ? "Your Notes" : "Audio"}
                </Text>

                {/* ── Input tabs — shared between both session types ── */}
                {sessionType === "personal_notes" ? (
                  <View style={{ marginBottom: 8 }}>
                    <Text style={{ fontSize: 13, color: TEXT_SECONDARY, marginBottom: 12, lineHeight: 20 }}>
                      Record a voice memo, upload an audio note, or type your observations. The more specific, the better.
                    </Text>
                  </View>
                ) : null}

                {/* ── Tabs — shared between both session types ── */}
                <View testID="recorded-session-content">
                    {/* Tab switcher */}
                    {IS_WEB ? (
                      <View
                        style={{
                          flexDirection: "row",
                          backgroundColor: "rgba(255,255,255,0.04)",
                          borderRadius: 14,
                          padding: 4,
                          marginBottom: 16,
                          borderWidth: 1,
                          borderColor: BORDER,
                        }}
                      >
                        <Pressable
                          testID="tab-upload"
                          onPress={() => handleTabSwitch("upload")}
                          style={{
                            flex: 1,
                            paddingVertical: 10,
                            borderRadius: 11,
                            alignItems: "center",
                            flexDirection: "row",
                            justifyContent: "center",
                            gap: 6,
                            backgroundColor: audioTab === "upload" ? PRIMARY : "transparent",
                          }}
                        >
                          <Upload size={15} color={audioTab === "upload" ? "white" : TEXT_SECONDARY} />
                          <Text
                            style={{
                              fontSize: 14,
                              fontWeight: "600",
                              color: audioTab === "upload" ? "white" : TEXT_SECONDARY,
                            }}
                          >
                            Upload
                          </Text>
                        </Pressable>
                        <Pressable
                          testID="tab-transcript"
                          onPress={() => handleTabSwitch("transcript")}
                          style={{
                            flex: 1,
                            paddingVertical: 10,
                            borderRadius: 11,
                            alignItems: "center",
                            flexDirection: "row",
                            justifyContent: "center",
                            gap: 6,
                            backgroundColor: audioTab === "transcript" ? PRIMARY : "transparent",
                          }}
                        >
                          <FileText size={15} color={audioTab === "transcript" ? "white" : TEXT_SECONDARY} />
                          <Text
                            style={{
                              fontSize: 14,
                              fontWeight: "600",
                              color: audioTab === "transcript" ? "white" : TEXT_SECONDARY,
                            }}
                          >
                            Transcript
                          </Text>
                        </Pressable>
                      </View>
                    ) : (
                      <View
                        style={{
                          flexDirection: "row",
                          backgroundColor: "rgba(255,255,255,0.04)",
                          borderRadius: 14,
                          padding: 4,
                          marginBottom: 16,
                          borderWidth: 1,
                          borderColor: BORDER,
                        }}
                      >
                        <Pressable
                          testID="tab-record"
                          onPress={() => handleTabSwitch("record")}
                          style={{
                            flex: 1,
                            paddingVertical: 10,
                            borderRadius: 11,
                            alignItems: "center",
                            flexDirection: "row",
                            justifyContent: "center",
                            gap: 6,
                            backgroundColor: audioTab === "record" ? PRIMARY : "transparent",
                          }}
                        >
                          <Mic size={15} color={audioTab === "record" ? "white" : TEXT_SECONDARY} />
                          <Text
                            style={{
                              fontSize: 14,
                              fontWeight: "600",
                              color: audioTab === "record" ? "white" : TEXT_SECONDARY,
                            }}
                          >
                            Record
                          </Text>
                        </Pressable>
                        <Pressable
                          testID="tab-upload"
                          onPress={() => handleTabSwitch("upload")}
                          style={{
                            flex: 1,
                            paddingVertical: 10,
                            borderRadius: 11,
                            alignItems: "center",
                            flexDirection: "row",
                            justifyContent: "center",
                            gap: 6,
                            backgroundColor: audioTab === "upload" ? PRIMARY : "transparent",
                          }}
                        >
                          <Upload size={15} color={audioTab === "upload" ? "white" : TEXT_SECONDARY} />
                          <Text
                            style={{
                              fontSize: 14,
                              fontWeight: "600",
                              color: audioTab === "upload" ? "white" : TEXT_SECONDARY,
                            }}
                          >
                            Upload
                          </Text>
                        </Pressable>
                        <Pressable
                          testID="tab-transcript"
                          onPress={() => handleTabSwitch("transcript")}
                          style={{
                            flex: 1,
                            paddingVertical: 10,
                            borderRadius: 11,
                            alignItems: "center",
                            flexDirection: "row",
                            justifyContent: "center",
                            gap: 6,
                            backgroundColor: audioTab === "transcript" ? PRIMARY : "transparent",
                          }}
                        >
                          <FileText size={15} color={audioTab === "transcript" ? "white" : TEXT_SECONDARY} />
                          <Text
                            style={{
                              fontSize: 14,
                              fontWeight: "600",
                              color: audioTab === "transcript" ? "white" : TEXT_SECONDARY,
                            }}
                          >
                            Transcript
                          </Text>
                        </Pressable>
                      </View>
                    )}

                    {/* Record Tab */}
                    {audioTab === "record" ? (
                      <View testID="record-tab-content">
                        {recordingState === "idle" ? (
                          <View style={{ alignItems: "center", paddingVertical: 32, gap: 16 }}>
                            <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                              <Pressable
                                testID="record-button"
                                onPress={handleStartRecording}
                                style={{
                                  width: 88,
                                  height: 88,
                                  borderRadius: 44,
                                  backgroundColor: DANGER,
                                  alignItems: "center",
                                  justifyContent: "center",
                                  shadowColor: DANGER,
                                  shadowOffset: { width: 0, height: 0 },
                                  shadowOpacity: 0.5,
                                  shadowRadius: 20,
                                  elevation: 8,
                                }}
                              >
                                <Mic size={36} color="white" />
                              </Pressable>
                            </Animated.View>
                            <Text style={{ fontSize: 14, color: TEXT_SECONDARY }}>
                              Tap to start recording
                            </Text>
                          </View>
                        ) : recordingState === "recording" ? (
                          <View style={{ alignItems: "center", paddingVertical: 28, gap: 20 }}>
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                              <Animated.View
                                style={{
                                  width: 10,
                                  height: 10,
                                  borderRadius: 5,
                                  backgroundColor: DANGER,
                                  transform: [{ scale: pulseAnim }],
                                }}
                              />
                              <Text
                                style={{
                                  fontSize: 14,
                                  fontWeight: "600",
                                  color: DANGER,
                                  letterSpacing: 0.5,
                                }}
                              >
                                Recording...
                              </Text>
                            </View>
                            <Text
                              style={{
                                fontSize: 42,
                                fontWeight: "700",
                                color: TEXT_PRIMARY,
                                letterSpacing: -1,
                                fontVariant: ["tabular-nums"],
                              }}
                            >
                              {formatDuration(recordingDurationMs)}
                            </Text>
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
                        ) : (
                          <View style={{ gap: 12 }}>
                            <View
                              style={{
                                backgroundColor: "rgba(82,217,160,0.08)",
                                borderRadius: 14,
                                padding: 16,
                                borderWidth: 1,
                                borderColor: "rgba(82,217,160,0.25)",
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 12,
                              }}
                            >
                              <View
                                style={{
                                  width: 44,
                                  height: 44,
                                  borderRadius: 12,
                                  backgroundColor: "rgba(82,217,160,0.15)",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  flexShrink: 0,
                                }}
                              >
                                <FileAudio size={20} color={ACCENT_GREEN} />
                              </View>
                              <View style={{ flex: 1, gap: 2 }}>
                                <Text
                                  style={{ fontSize: 13, fontWeight: "600", color: ACCENT_GREEN }}
                                  numberOfLines={1}
                                >
                                  {selectedFile?.name ?? "recording.m4a"}
                                </Text>
                                <Text style={{ fontSize: 12, color: TEXT_SECONDARY }}>
                                  {formatDuration(playbackDurationMs)}
                                </Text>
                              </View>
                              <Pressable
                                testID="playback-button"
                                onPress={handlePlayPause}
                                style={{
                                  width: 44,
                                  height: 44,
                                  borderRadius: 22,
                                  backgroundColor: PRIMARY,
                                  alignItems: "center",
                                  justifyContent: "center",
                                }}
                              >
                                {isPlaying ? (
                                  <Pause size={18} color="white" fill="white" />
                                ) : (
                                  <Play size={18} color="white" fill="white" />
                                )}
                              </Pressable>
                            </View>
                            <Pressable
                              testID="rerecord-button"
                              onPress={handleReRecord}
                              style={{
                                paddingVertical: 10,
                                borderRadius: 12,
                                borderWidth: 1,
                                borderColor: "rgba(255,107,107,0.3)",
                                alignItems: "center",
                                backgroundColor: "rgba(255,107,107,0.07)",
                              }}
                            >
                              <Text style={{ fontSize: 13, fontWeight: "600", color: DANGER }}>
                                Re-record
                              </Text>
                            </Pressable>
                          </View>
                        )}
                      </View>
                    ) : null}

                    {/* Upload Tab */}
                    {audioTab === "upload" ? (
                      <View testID="upload-tab-content">
                        <Animated.View style={{ transform: [{ scale: filePickerAnim }] }}>
                          <Pressable
                            testID="file-picker-button"
                            onPress={handlePickFile}
                            style={{
                              borderRadius: 16,
                              padding: 24,
                              borderWidth: 1.5,
                              borderColor: selectedFile ? "rgba(82,217,160,0.4)" : BORDER,
                              borderStyle: "dashed",
                              alignItems: "center",
                              backgroundColor: selectedFile ? "rgba(82,217,160,0.06)" : INPUT_BG,
                              gap: 10,
                            }}
                          >
                            {selectedFile ? (
                              <>
                                <View
                                  style={{
                                    width: 48,
                                    height: 48,
                                    borderRadius: 14,
                                    backgroundColor: "rgba(82,217,160,0.15)",
                                    alignItems: "center",
                                    justifyContent: "center",
                                  }}
                                >
                                  <FileAudio size={22} color={ACCENT_GREEN} />
                                </View>
                                <Text
                                  style={{
                                    fontSize: 15,
                                    fontWeight: "600",
                                    color: ACCENT_GREEN,
                                    textAlign: "center",
                                  }}
                                >
                                  {selectedFile.name}
                                </Text>
                                <Text style={{ fontSize: 12, color: TEXT_SECONDARY }}>
                                  Tap to change
                                </Text>
                              </>
                            ) : (
                              <>
                                <View
                                  style={{
                                    width: 48,
                                    height: 48,
                                    borderRadius: 14,
                                    backgroundColor: "rgba(138,155,191,0.1)",
                                    alignItems: "center",
                                    justifyContent: "center",
                                  }}
                                >
                                  <Upload size={22} color={TEXT_SECONDARY} />
                                </View>
                                <Text
                                  style={{
                                    fontSize: 15,
                                    fontWeight: "600",
                                    color: TEXT_PRIMARY,
                                  }}
                                >
                                  Choose audio file
                                </Text>
                                <Text style={{ fontSize: 12, color: TEXT_SECONDARY }}>
                                  MP3, M4A, WAV supported
                                </Text>
                              </>
                            )}
                          </Pressable>
                        </Animated.View>
                      </View>
                    ) : null}

                    {/* Transcript Tab */}
                    {audioTab === "transcript" ? (
                      <View testID="transcript-tab-content">
                        <Text
                          style={{
                            fontSize: 13,
                            color: TEXT_SECONDARY,
                            marginBottom: 12,
                            lineHeight: 20,
                          }}
                        >
                          {sessionType === "personal_notes"
                            ? "Write your observations about this person — how they communicate, behave, and respond in different situations."
                            : "Paste the transcript of your conversation, or pick a .txt file."}
                        </Text>

                        {/* File badge */}
                        {transcriptFile ? (
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 6,
                              marginBottom: 8,
                              backgroundColor: "rgba(79,142,247,0.1)",
                              borderRadius: 8,
                              paddingHorizontal: 10,
                              paddingVertical: 5,
                              alignSelf: "flex-start",
                              borderWidth: 1,
                              borderColor: "rgba(79,142,247,0.25)",
                            }}
                          >
                            <FileText size={12} color={PRIMARY} />
                            <Text
                              style={{ fontSize: 12, color: PRIMARY, fontWeight: "600" }}
                              numberOfLines={1}
                            >
                              {transcriptFile.name}
                            </Text>
                            <Pressable
                              onPress={() => {
                                setTranscriptFile(null);
                                setTranscriptText("");
                              }}
                            >
                              <X size={12} color={PRIMARY} />
                            </Pressable>
                          </View>
                        ) : null}

                        {/* Transcript text area with clear button */}
                        <View style={{ position: "relative", marginBottom: 12 }}>
                          <TextInput
                            testID="transcript-input"
                            value={transcriptText}
                            onChangeText={setTranscriptText}
                            placeholder={sessionType === "personal_notes" ? "Write your observations here..." : "Paste transcript here..."}
                            placeholderTextColor="rgba(138,155,191,0.4)"
                            multiline
                            style={{
                              backgroundColor: INPUT_BG,
                              borderRadius: 14,
                              padding: 16,
                              paddingRight: transcriptText ? 44 : 16,
                              fontSize: 15,
                              color: TEXT_PRIMARY,
                              borderWidth: 1,
                              borderColor: BORDER,
                              height: Dimensions.get("window").height * 0.35,
                              textAlignVertical: "top",
                              lineHeight: 22,
                            }}
                          />
                          {transcriptText ? (
                            <Pressable
                              onPress={() => setTranscriptText("")}
                              style={{
                                position: "absolute",
                                top: 12,
                                right: 12,
                                width: 24,
                                height: 24,
                                borderRadius: 12,
                                backgroundColor: "rgba(138,155,191,0.2)",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <X size={12} color={TEXT_SECONDARY} />
                            </Pressable>
                          ) : null}
                        </View>

                        <Pressable
                          testID="pick-text-file-button"
                          onPress={handlePickTextFile}
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 8,
                            padding: 12,
                            borderRadius: 12,
                            borderWidth: 1,
                            borderColor: BORDER,
                            backgroundColor: INPUT_BG,
                          }}
                        >
                          <FileText size={16} color={TEXT_SECONDARY} />
                          <Text style={{ color: TEXT_SECONDARY, fontSize: 13 }}>
                            {transcriptFile ? transcriptFile.name : "Pick a .txt file"}
                          </Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </View>

                {/* ── Evaluate button — personal notes only ── */}
                {sessionType === "personal_notes" ? (
                  <View style={{ marginTop: 12 }}>
                    {audioTab !== "record" && transcriptText.trim().length > 0 && transcriptText.trim().length < 50 ? (
                      <Text style={{ fontSize: 12, color: TEXT_SECONDARY, marginBottom: 10 }}>
                        {50 - transcriptText.trim().length} more characters needed to evaluate
                      </Text>
                    ) : null}
                    {audioTab !== "record" && transcriptText.trim().length >= 50 ? (
                      <Animated.View style={{ transform: [{ scale: evaluateBtnScale }] }}>
                        <Pressable
                          testID="evaluate-notes-button"
                          onPress={handleEvaluateNotes}
                          disabled={evaluating}
                          onPressIn={() =>
                            Animated.spring(evaluateBtnScale, { toValue: 0.97, useNativeDriver: true, tension: 200, friction: 10 }).start()
                          }
                          onPressOut={() =>
                            Animated.spring(evaluateBtnScale, { toValue: 1, useNativeDriver: true, tension: 200, friction: 10 }).start()
                          }
                          style={{
                            borderRadius: 14,
                            borderWidth: 1.5,
                            borderColor: "rgba(82,217,160,0.4)",
                            backgroundColor: "rgba(82,217,160,0.08)",
                            paddingVertical: 13,
                            alignItems: "center",
                            flexDirection: "row",
                            justifyContent: "center",
                            gap: 8,
                          }}
                        >
                          {evaluating ? (
                            <>
                              <ActivityIndicator size="small" color={ACCENT_GREEN} />
                              <Text style={{ fontSize: 15, fontWeight: "600", color: ACCENT_GREEN }}>
                                Analyzing your notes...
                              </Text>
                            </>
                          ) : (
                            <>
                              <Sparkles size={16} color={ACCENT_GREEN} />
                              <Text style={{ fontSize: 15, fontWeight: "600", color: ACCENT_GREEN }}>
                                Evaluate My Notes
                              </Text>
                            </>
                          )}
                        </Pressable>
                      </Animated.View>
                    ) : null}
                    {audioTab === "record" && selectedFile ? (
                      <Animated.View style={{ transform: [{ scale: evaluateBtnScale }] }}>
                        <Pressable
                          testID="evaluate-notes-button-audio"
                          onPress={handleEvaluateNotes}
                          disabled={evaluating}
                          onPressIn={() =>
                            Animated.spring(evaluateBtnScale, { toValue: 0.97, useNativeDriver: true, tension: 200, friction: 10 }).start()
                          }
                          onPressOut={() =>
                            Animated.spring(evaluateBtnScale, { toValue: 1, useNativeDriver: true, tension: 200, friction: 10 }).start()
                          }
                          style={{
                            borderRadius: 14,
                            borderWidth: 1.5,
                            borderColor: "rgba(82,217,160,0.4)",
                            backgroundColor: "rgba(82,217,160,0.08)",
                            paddingVertical: 13,
                            alignItems: "center",
                            flexDirection: "row",
                            justifyContent: "center",
                            gap: 8,
                          }}
                        >
                          {evaluating ? (
                            <>
                              <ActivityIndicator size="small" color={ACCENT_GREEN} />
                              <Text style={{ fontSize: 15, fontWeight: "600", color: ACCENT_GREEN }}>
                                Analyzing your notes...
                              </Text>
                            </>
                          ) : (
                            <>
                              <Sparkles size={16} color={ACCENT_GREEN} />
                              <Text style={{ fontSize: 15, fontWeight: "600", color: ACCENT_GREEN }}>
                                Evaluate My Notes
                              </Text>
                            </>
                          )}
                        </Pressable>
                      </Animated.View>
                    ) : null}
                  </View>
                ) : null}
              </View>

              {/* Attachment Context */}
              <View
                style={{
                  backgroundColor: CARD_BG,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: BORDER,
                  marginBottom: 16,
                  overflow: "hidden",
                }}
              >
                <Pressable
                  testID="attachment-context-row"
                  onPress={() => {
                    if (analyzedAssessments.length > 0) {
                      setShowAssessmentPicker(!showAssessmentPicker);
                    }
                  }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    paddingHorizontal: 16,
                    paddingVertical: 14,
                    gap: 12,
                    opacity: analyzedAssessments.length === 0 ? 0.5 : 1,
                  }}
                >
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      backgroundColor: selectedAssessmentId
                        ? "rgba(79,142,247,0.2)"
                        : "rgba(138,155,191,0.1)",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <Link size={18} color={selectedAssessmentId ? PRIMARY : TEXT_SECONDARY} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: "600", color: TEXT_PRIMARY }}>
                      Link Attachment Assessment
                    </Text>
                    <Text style={{ fontSize: 12, color: TEXT_SECONDARY, marginTop: 2 }}>
                      {analyzedAssessments.length === 0
                        ? "Complete an assessment first"
                        : selectedAssessmentId
                        ? (() => {
                            const a = analyzedAssessments.find((x) => x.id === selectedAssessmentId);
                            return a
                              ? (a.relationshipType
                                  ? `${RELATIONSHIP_TYPE_ICONS[a.relationshipType]} ${RELATIONSHIP_TYPE_LABELS[a.relationshipType]} · ${a.attachmentStyle ?? ""}`
                                  : a.title)
                              : "Selected";
                          })()
                        : "Personalise your debrief analysis"}
                    </Text>
                  </View>
                  <ChevronRight
                    size={16}
                    color={TEXT_SECONDARY}
                    style={{ transform: [{ rotate: showAssessmentPicker ? "90deg" : "0deg" }] }}
                  />
                </Pressable>

                {showAssessmentPicker && analyzedAssessments.length > 0 ? (
                  <View
                    style={{
                      borderTopWidth: 1,
                      borderTopColor: BORDER,
                    }}
                  >
                    {/* None option */}
                    <Pressable
                      testID="assessment-option-none"
                      onPress={() => {
                        setSelectedAssessmentId(null);
                        setShowAssessmentPicker(false);
                      }}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        paddingHorizontal: 16,
                        paddingVertical: 12,
                        gap: 12,
                        backgroundColor:
                          selectedAssessmentId === null
                            ? "rgba(79,142,247,0.08)"
                            : "transparent",
                      }}
                    >
                      <View
                        style={{
                          width: 30,
                          height: 30,
                          borderRadius: 15,
                          backgroundColor: "rgba(138,155,191,0.1)",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Text style={{ fontSize: 14, color: TEXT_SECONDARY }}>—</Text>
                      </View>
                      <Text
                        style={{
                          fontSize: 14,
                          color: selectedAssessmentId === null ? PRIMARY : TEXT_SECONDARY,
                          fontWeight: selectedAssessmentId === null ? "600" : "400",
                        }}
                      >
                        None
                      </Text>
                    </Pressable>

                    {analyzedAssessments.map((assessment, index) => (
                      <React.Fragment key={assessment.id}>
                        <View
                          style={{
                            height: 1,
                            backgroundColor: BORDER,
                            marginLeft: 58,
                          }}
                        />
                        <Pressable
                          testID={`assessment-option-${assessment.id}`}
                          onPress={() => {
                            setSelectedAssessmentId(assessment.id);
                            setShowAssessmentPicker(false);
                          }}
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            paddingHorizontal: 16,
                            paddingVertical: 12,
                            gap: 12,
                            backgroundColor:
                              selectedAssessmentId === assessment.id
                                ? "rgba(79,142,247,0.08)"
                                : "transparent",
                          }}
                        >
                          <View
                            style={{
                              width: 30,
                              height: 30,
                              borderRadius: 15,
                              backgroundColor: "rgba(79,142,247,0.12)",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <Text style={{ fontSize: 16 }}>
                              {assessment.relationshipType
                                ? RELATIONSHIP_TYPE_ICONS[assessment.relationshipType]
                                : "🧠"}
                            </Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text
                              style={{
                                fontSize: 14,
                                fontWeight: "600",
                                color:
                                  selectedAssessmentId === assessment.id ? PRIMARY : TEXT_PRIMARY,
                              }}
                              numberOfLines={1}
                            >
                              {assessment.relationshipType
                                ? RELATIONSHIP_TYPE_LABELS[assessment.relationshipType]
                                : assessment.title}
                            </Text>
                            {assessment.attachmentStyle ? (
                              <Text style={{ fontSize: 12, color: TEXT_SECONDARY, marginTop: 1 }}>
                                {assessment.attachmentStyle.charAt(0).toUpperCase() +
                                  assessment.attachmentStyle.slice(1)}
                              </Text>
                            ) : null}
                          </View>
                          {selectedAssessmentId === assessment.id ? (
                            <Text style={{ fontSize: 14, color: PRIMARY, fontWeight: "700" }}>✓</Text>
                          ) : null}
                        </Pressable>
                      </React.Fragment>
                    ))}
                  </View>
                ) : null}
              </View>

              {/* Consent — only for recorded sessions */}
              {sessionType === "recorded_consent" ? (
                <Pressable
                  testID="consent-checkbox"
                  onPress={() => setConsentConfirmed(!consentConfirmed)}
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-start",
                    gap: 14,
                    backgroundColor: consentConfirmed ? "rgba(82,217,160,0.08)" : INPUT_BG,
                    borderRadius: 14,
                    padding: 16,
                    marginBottom: 24,
                    borderWidth: 1,
                    borderColor: consentConfirmed ? "rgba(82,217,160,0.3)" : BORDER,
                  }}
                >
                  <View
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 6,
                      backgroundColor: consentConfirmed ? ACCENT_GREEN : "transparent",
                      borderWidth: 2,
                      borderColor: consentConfirmed ? ACCENT_GREEN : "rgba(138,155,191,0.3)",
                      alignItems: "center",
                      justifyContent: "center",
                      marginTop: 1,
                      flexShrink: 0,
                    }}
                  >
                    {consentConfirmed ? (
                      <Text style={{ color: "#0A0F1E", fontSize: 12, fontWeight: "800" }}>✓</Text>
                    ) : null}
                  </View>
                  <Text style={{ flex: 1, fontSize: 13, color: TEXT_SECONDARY, lineHeight: 20 }}>
                    I confirm all parties in this recording have consented to being recorded and to
                    having this conversation analyzed.
                  </Text>
                </Pressable>
              ) : (
                <View style={{ marginBottom: 24 }} />
              )}

              {/* Submit button */}
              <Animated.View style={{ transform: [{ scale: submitScale }] }}>
                <Pressable
                  testID="submit-button"
                  onPress={handleSubmit}
                  onPressIn={handleSubmitPressIn}
                  onPressOut={handleSubmitPressOut}
                  disabled={uploading}
                  style={{ borderRadius: 50, overflow: "hidden" }}
                >
                  <LinearGradient
                    colors={
                      uploading
                        ? ["#3a6bbf", "#3a6bbf"]
                        : ["#5B9BFF", "#4F8EF7", "#3D7BE8"]
                    }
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
                    {uploading ? (
                      <>
                        <ActivityIndicator color="white" size="small" />
                        <Text style={{ color: "white", fontSize: 17, fontWeight: "700" }}>
                          {sessionType === "personal_notes" ? "Saving..." : "Uploading..."}
                        </Text>
                      </>
                    ) : (
                      <Text
                        style={{
                          color: "white",
                          fontSize: 17,
                          fontWeight: "700",
                          letterSpacing: 0.3,
                        }}
                      >
                        {sessionType === "personal_notes"
                          ? "Save Personal Notes"
                          : "Create Session"}
                      </Text>
                    )}
                  </LinearGradient>
                </Pressable>
              </Animated.View>
            </Animated.View>
          ) : null}

          <Text
            style={{
              color: "rgba(138,155,191,0.35)",
              fontSize: 11,
              textAlign: "center",
              marginTop: 24,
              lineHeight: 16,
              paddingHorizontal: 16,
            }}
          >
            Blue Orchard Insights provides reflective insights only and does not diagnose or classify
            individuals.
          </Text>
        </ScrollView>
      </SafeAreaView>

      {/* Evaluation Modal */}
      <EvaluationModal />
    </LinearGradient>
  );
}
