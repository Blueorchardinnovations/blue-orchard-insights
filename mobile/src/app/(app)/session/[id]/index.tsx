import React, { useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
  Dimensions,
  Modal,
  TextInput,
  KeyboardAvoidingView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/api";
import type { AppSession, SessionStatus } from "@/types/session";
import type { Prospect, ProspectAnalysis, AttachmentStyleKey, CompatibilityRating } from "@/types/prospect";
import * as DocumentPicker from "expo-document-picker";
import { ChevronLeft, MessageSquare, BookOpen, Zap, Upload, User, X, ChevronRight, UserPlus, Copy, Check, Pencil } from "lucide-react-native";
import * as ExpoClipboard from "expo-clipboard";

const IS_WEB = Platform.OS === "web";

function formatDate(dateStr: string): string {
  try {
    const [year, month, day] = dateStr.split("T")[0].split("-").map(Number);
    const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
    return `${months[(month ?? 1) - 1]} ${day}, ${year}`;
  } catch {
    return dateStr;
  }
}

const NAVY = "#0A0F1E";
const CARD_BG = "#131929";
const PRIMARY = "#4F8EF7";
const TEXT_PRIMARY = "#F0F4FF";
const TEXT_SECONDARY = "#8A9BBF";
const BORDER = "rgba(255,255,255,0.08)";
const ACCENT_GREEN = "#52D9A0";
const ACCENT_AMBER = "#F5C842";
const DANGER = "#FF6B6B";
const ACCENT_ROSE = "#F78FB3";

const MODAL_STYLE_CONFIG: Record<AttachmentStyleKey, { label: string; color: string }> = {
  secure: { label: "Secure", color: "#52D9A0" },
  anxious: { label: "Anxious", color: "#F5C842" },
  avoidant: { label: "Avoidant", color: "#4F8EF7" },
  disorganized: { label: "Disorganized", color: "#FF6B6B" },
};

const MODAL_COMPAT_CONFIG: Record<CompatibilityRating, { label: string; color: string }> = {
  high: { label: "High match", color: "#52D9A0" },
  moderate: { label: "Moderate match", color: "#4F8EF7" },
  cautious: { label: "Proceed with care", color: "#F5C842" },
  challenging: { label: "Challenging", color: "#FF6B6B" },
};

const STYLE_ORDER_MODAL: AttachmentStyleKey[] = ["secure", "anxious", "avoidant", "disorganized"];

function ProspectModalItem({
  prospect,
  onPress,
  isPending,
}: {
  prospect: Prospect;
  onPress: () => void;
  isPending: boolean;
}) {
  const latestAssessment = prospect.assessments?.[0] ?? null;
  const isDone = latestAssessment?.status === "DONE";

  let analysis: ProspectAnalysis | null = null;
  if (isDone && latestAssessment?.analysisJson) {
    try { analysis = JSON.parse(latestAssessment.analysisJson) as ProspectAnalysis; } catch { /* empty */ }
  }

  const primaryStyle = latestAssessment?.attachmentStyle ?? null;
  const styleCfg = primaryStyle ? MODAL_STYLE_CONFIG[primaryStyle] : null;
  const compatRating = analysis?.compatibility?.rating ?? null;
  const compatScore = analysis?.compatibility?.score ?? null;
  const compatCfg = compatRating ? MODAL_COMPAT_CONFIG[compatRating] : null;

  const initials = prospect.name.split(" ").slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase();

  return (
    <Pressable
      testID={`prospect-item-${prospect.id}`}
      onPress={onPress}
      disabled={isPending}
      style={{
        backgroundColor: CARD_BG,
        borderRadius: 16,
        padding: 14,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: isDone && styleCfg ? `${styleCfg.color}22` : BORDER,
        opacity: isPending ? 0.6 : 1,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{
          width: 40, height: 40, borderRadius: 12,
          backgroundColor: styleCfg ? `${styleCfg.color}18` : "rgba(247,143,179,0.15)",
          alignItems: "center", justifyContent: "center", flexShrink: 0,
        }}>
          <Text style={{ fontSize: 15, fontWeight: "800", color: styleCfg?.color ?? ACCENT_ROSE }}>
            {initials}
          </Text>
        </View>

        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: "700", color: TEXT_PRIMARY }} numberOfLines={1}>
            {prospect.nickname ?? prospect.name}
          </Text>
          {prospect.nickname ? (
            <Text style={{ fontSize: 12, color: TEXT_SECONDARY }}>{prospect.name}</Text>
          ) : null}

          <View style={{ flexDirection: "row", gap: 5, marginTop: 4, flexWrap: "wrap" }}>
            {styleCfg && primaryStyle ? (
              <View style={{
                flexDirection: "row", alignItems: "center", gap: 3,
                backgroundColor: `${styleCfg.color}18`, borderRadius: 6,
                paddingHorizontal: 7, paddingVertical: 2,
              }}>
                <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: styleCfg.color }} />
                <Text style={{ fontSize: 11, color: styleCfg.color, fontWeight: "600" }}>
                  {styleCfg.label} · {latestAssessment?.certaintyPct ?? 0}% certain
                </Text>
              </View>
            ) : null}
            {compatCfg && compatScore !== null ? (
              <View style={{
                backgroundColor: `${compatCfg.color}18`, borderRadius: 6,
                paddingHorizontal: 7, paddingVertical: 2,
              }}>
                <Text style={{ fontSize: 11, color: compatCfg.color, fontWeight: "600" }}>
                  {compatCfg.label} · {compatScore}/100
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        {isPending
          ? <ActivityIndicator size="small" color={PRIMARY} />
          : <ChevronRight size={16} color={TEXT_SECONDARY} />}
      </View>

      {/* Style breakdown bars */}
      {isDone && analysis?.style_breakdown && primaryStyle ? (
        <View style={{ marginTop: 10, gap: 4 }}>
          {STYLE_ORDER_MODAL.map((key) => {
            const cfg = MODAL_STYLE_CONFIG[key];
            const pct = analysis!.style_breakdown[key] ?? 0;
            const isPrimary = key === primaryStyle;
            return (
              <View key={key} style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                <Text style={{ fontSize: 10, fontWeight: isPrimary ? "700" : "400", color: isPrimary ? cfg.color : TEXT_SECONDARY, width: 72 }}>
                  {cfg.label}
                </Text>
                <View style={{ flex: 1, height: 4, backgroundColor: "rgba(255,255,255,0.06)", borderRadius: 2, overflow: "hidden" }}>
                  <View style={{ height: 4, width: `${pct}%`, backgroundColor: isPrimary ? cfg.color : `${cfg.color}44`, borderRadius: 2 }} />
                </View>
                <Text style={{ fontSize: 10, fontWeight: isPrimary ? "700" : "400", color: isPrimary ? cfg.color : TEXT_SECONDARY, width: 28, textAlign: "right" }}>
                  {pct}%
                </Text>
              </View>
            );
          })}
        </View>
      ) : null}
    </Pressable>
  );
}

const STATUS_CONFIG: Record<SessionStatus, { label: string; color: string; bg: string }> = {
  CREATED: { label: "Created", color: TEXT_SECONDARY, bg: "rgba(138,155,191,0.12)" },
  UPLOADED: { label: "Audio Uploaded", color: PRIMARY, bg: "rgba(79,142,247,0.12)" },
  TRANSCRIBING: { label: "Transcribing...", color: ACCENT_AMBER, bg: "rgba(245,200,66,0.12)" },
  TRANSCRIBED: { label: "Transcribed", color: ACCENT_GREEN, bg: "rgba(82,217,160,0.12)" },
  COMPLETE: { label: "Complete", color: ACCENT_GREEN, bg: "rgba(82,217,160,0.12)" },
  ERROR: { label: "Error", color: DANGER, bg: "rgba(255,107,107,0.12)" },
};

export default function SessionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [linkModalVisible, setLinkModalVisible] = useState(false);
  const [transcriptCopied, setTranscriptCopied] = useState<boolean>(false);
  const [showTranscriptEditor, setShowTranscriptEditor] = useState(false);
  const [editTranscriptText, setEditTranscriptText] = useState("");

  const { data: session, isLoading } = useQuery({
    queryKey: ["session", id],
    queryFn: () => api.get<AppSession>(`/api/sessions/${id}`),
    refetchInterval: (query) => {
      const data = query.state.data as AppSession | undefined;
      return data?.status === "TRANSCRIBING" ? 3000 : false;
    },
  });

  const { data: prospects } = useQuery({
    queryKey: ["prospects"],
    queryFn: () => api.get<Prospect[]>("/api/prospects"),
    enabled: linkModalVisible,
  });

  const linkProspectMutation = useMutation({
    mutationFn: (prospectId: string) =>
      api.patch(`/api/prospects/${prospectId}/link-session`, { sessionId: id }),
    onSuccess: (_data, prospectId) => {
      queryClient.invalidateQueries({ queryKey: ["session", id] });
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
      queryClient.invalidateQueries({ queryKey: ["prospects"] });
      queryClient.invalidateQueries({ queryKey: ["prospect", prospectId] });
      setLinkModalVisible(false);
    },
  });

  const unlinkProspectMutation = useMutation({
    mutationFn: (prospectId: string) =>
      api.patch(`/api/prospects/${prospectId}/unlink-session`, { sessionId: id }),
    onSuccess: (_data, prospectId) => {
      queryClient.invalidateQueries({ queryKey: ["session", id] });
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
      queryClient.invalidateQueries({ queryKey: ["prospects"] });
      queryClient.invalidateQueries({ queryKey: ["prospect", prospectId] });
    },
  });

  const transcribeMutation = useMutation({
    mutationFn: () => api.post(`/api/sessions/${id}/transcribe`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["session", id] });
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
    },
  });

  const updateTranscriptMutation = useMutation({
    mutationFn: (text: string) =>
      api.patch(`/api/sessions/${id}/transcript`, { transcriptText: text }),
    onSuccess: () => {
      setShowTranscriptEditor(false);
      queryClient.invalidateQueries({ queryKey: ["session", id] });
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
    },
  });

  const statusConfig = STATUS_CONFIG[session?.status ?? "CREATED"];
  const hasTranscript = !!session?.transcript;
  const hasAudio = !!session?.audioUrl;
  const isTranscribing = session?.status === "TRANSCRIBING" || transcribeMutation.isPending;
  const linkedProspect = session?.prospect ?? null;

  const handleUploadAudio = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["audio/*", "audio/mpeg", "audio/mp4", "audio/wav", "audio/x-m4a"],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets[0]) return;

      const asset = result.assets[0];
      setUploadingAudio(true);

      const formData = new FormData();
      if (IS_WEB) {
        const nativeFile: File | undefined = (asset as any).file;
        if (nativeFile) {
          formData.append("audio", nativeFile, asset.name);
        } else {
          const response = await globalThis.fetch(asset.uri);
          const blob = await response.blob();
          formData.append("audio", blob, asset.name);
        }
      } else {
        formData.append("audio", {
          uri: asset.uri,
          name: asset.name,
          type: asset.mimeType ?? "audio/mpeg",
        } as any);
      }

      await api.upload(`/api/sessions/${id}/upload`, formData);
      queryClient.invalidateQueries({ queryKey: ["session", id] });
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
    } catch (e) {
      Alert.alert("Upload Failed", "Could not upload audio. Please try again.");
    } finally {
      setUploadingAudio(false);
    }
  };

  if (isLoading) {
    return (
      <LinearGradient colors={[NAVY, "#0D1526"]} style={{ flex: 1 }}>
        <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]} testID="session-detail-screen">
          <View testID="loading-indicator" style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <ActivityIndicator color={PRIMARY} size="large" />
          </View>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  if (!session) {
    return (
      <LinearGradient colors={[NAVY, "#0D1526"]} style={{ flex: 1 }}>
        <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: TEXT_SECONDARY, fontSize: 16 }}>Session not found</Text>
          </View>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={[NAVY, "#0D1526", "#0A1220"]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]} testID="session-detail-screen">
        {/* Header */}
        <View style={{
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: 8,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          maxWidth: 440,
          width: "100%",
          alignSelf: "center",
        }}>
          <Pressable
            onPress={() => router.back()}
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
          <Text style={{ fontSize: 14, color: TEXT_SECONDARY, fontWeight: "500" }}>All Sessions</Text>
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
          {/* Title section */}
          <View style={{ marginTop: 8, marginBottom: 16 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 }}>
              <View
                style={{
                  backgroundColor: statusConfig.bg,
                  borderRadius: 20,
                  paddingHorizontal: 12,
                  paddingVertical: 5,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: statusConfig.color }} />
                <Text style={{ color: statusConfig.color, fontSize: 12, fontWeight: "600" }}>{statusConfig.label}</Text>
              </View>
            </View>
            <Text style={{ fontSize: 28, fontWeight: "800", color: TEXT_PRIMARY, letterSpacing: -0.5, lineHeight: 34, marginBottom: 8 }}>
              {session.title}
            </Text>
            <Text style={{ fontSize: 14, color: TEXT_SECONDARY }}>
              {formatDate(session.sessionDate)}
            </Text>
          </View>

          {/* Prospect link section */}
          {linkedProspect ? (
            <View style={{ marginBottom: 20 }}>
              <Pressable
                testID="linked-prospect-pill"
                onPress={() => router.push({ pathname: "/(app)/prospects/[id]" as any, params: { id: linkedProspect.id } })}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  backgroundColor: "rgba(247,143,179,0.12)",
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: "rgba(247,143,179,0.25)",
                  paddingVertical: 10,
                  paddingLeft: 14,
                  paddingRight: 10,
                  alignSelf: "flex-start",
                  maxWidth: "100%",
                }}
              >
                <View style={{
                  width: 28,
                  height: 28,
                  borderRadius: 8,
                  backgroundColor: "rgba(247,143,179,0.2)",
                  alignItems: "center",
                  justifyContent: "center",
                }}>
                  <User size={14} color={ACCENT_ROSE} />
                </View>
                <View style={{ flexShrink: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: "700", color: ACCENT_ROSE }} numberOfLines={1}>
                    {linkedProspect.nickname ?? linkedProspect.name}
                  </Text>
                  {linkedProspect.nickname ? (
                    <Text style={{ fontSize: 11, color: "rgba(247,143,179,0.65)" }} numberOfLines={1}>
                      {linkedProspect.name}
                    </Text>
                  ) : null}
                </View>
                <ChevronRight size={14} color="rgba(247,143,179,0.5)" style={{ marginLeft: 2 }} />
                <Pressable
                  testID="unlink-prospect-button"
                  onPress={() => unlinkProspectMutation.mutate(linkedProspect.id)}
                  disabled={unlinkProspectMutation.isPending}
                  hitSlop={8}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 6,
                    backgroundColor: "rgba(247,143,179,0.15)",
                    alignItems: "center",
                    justifyContent: "center",
                    marginLeft: 4,
                  }}
                >
                  {unlinkProspectMutation.isPending ? (
                    <ActivityIndicator size="small" color={ACCENT_ROSE} />
                  ) : (
                    <X size={12} color={ACCENT_ROSE} />
                  )}
                </Pressable>
              </Pressable>
            </View>
          ) : (
            <Pressable
              testID="link-prospect-button"
              onPress={() => setLinkModalVisible(true)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                borderRadius: 14,
                borderWidth: 1,
                borderStyle: "dashed",
                borderColor: "rgba(138,155,191,0.3)",
                paddingVertical: 10,
                paddingHorizontal: 14,
                marginBottom: 20,
                alignSelf: "flex-start",
              }}
            >
              <View style={{
                width: 26,
                height: 26,
                borderRadius: 8,
                backgroundColor: "rgba(138,155,191,0.1)",
                alignItems: "center",
                justifyContent: "center",
              }}>
                <UserPlus size={13} color={TEXT_SECONDARY} />
              </View>
              <Text style={{ fontSize: 13, color: TEXT_SECONDARY, fontWeight: "500" }}>Add to a profile</Text>
            </Pressable>
          )}

          {/* Upload audio — shown when no audio uploaded yet */}
          {!hasAudio && !hasTranscript ? (
            <Pressable
              testID="upload-audio-button"
              onPress={handleUploadAudio}
              disabled={uploadingAudio}
              style={{
                borderRadius: 20,
                overflow: "hidden",
                marginBottom: 12,
                opacity: uploadingAudio ? 0.6 : 1,
              }}
            >
              <LinearGradient
                colors={["#1e2a3a", "#1a2535"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{ padding: 18, flexDirection: "row", alignItems: "center", gap: 14, borderWidth: 1, borderColor: "rgba(79,142,247,0.25)", borderRadius: 20 }}
              >
                <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: "rgba(79,142,247,0.15)", alignItems: "center", justifyContent: "center" }}>
                  {uploadingAudio ? <ActivityIndicator color={PRIMARY} size="small" /> : <Upload size={20} color={PRIMARY} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 16, fontWeight: "700", color: TEXT_PRIMARY, marginBottom: 2 }}>
                    {uploadingAudio ? "Uploading..." : "Upload Audio"}
                  </Text>
                  <Text style={{ fontSize: 13, color: TEXT_SECONDARY }}>
                    Choose an MP3, M4A, or WAV file
                  </Text>
                </View>
              </LinearGradient>
            </Pressable>
          ) : null}

          {/* Transcribe action */}
          {!hasTranscript ? (
            <Pressable
              testID="transcribe-button"
              onPress={() => transcribeMutation.mutate()}
              disabled={!hasAudio || isTranscribing}
              style={{
                borderRadius: 20,
                overflow: "hidden",
                marginBottom: 12,
                opacity: (!hasAudio || isTranscribing) ? 0.6 : 1,
              }}
            >
              <LinearGradient
                colors={(hasAudio && !isTranscribing) ? ["#5B9BFF", "#4F8EF7", "#3D7BE8"] : ["#1e2a3a", "#1e2a3a"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{ padding: 18, flexDirection: "row", alignItems: "center", gap: 14 }}
              >
                <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" }}>
                  {isTranscribing ? <ActivityIndicator color="white" size="small" /> : <Zap size={20} color="white" />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 16, fontWeight: "700", color: "white", marginBottom: 2 }}>
                    {isTranscribing ? "Transcribing..." : "Transcribe Audio"}
                  </Text>
                  <Text style={{ fontSize: 13, color: "rgba(255,255,255,0.7)" }}>
                    {!hasAudio ? "Upload audio first" : isTranscribing ? "Processing your recording" : "Convert audio to text"}
                  </Text>
                </View>
              </LinearGradient>
            </Pressable>
          ) : null}

          {/* Action cards grid */}
          <View style={{ flexDirection: "row", gap: 12, marginBottom: 20 }}>
            <Pressable
              testID="questions-button"
              onPress={() => router.push({ pathname: "/(app)/session/[id]/questions" as any, params: { id } })}
              disabled={!hasTranscript}
              style={{
                flex: 1,
                backgroundColor: CARD_BG,
                borderRadius: 18,
                padding: 18,
                borderWidth: 1,
                borderColor: hasTranscript ? "rgba(79,142,247,0.25)" : BORDER,
                opacity: hasTranscript ? 1 : 0.45,
                alignItems: "flex-start",
              }}
            >
              <View style={{
                width: 38,
                height: 38,
                borderRadius: 11,
                backgroundColor: "rgba(79,142,247,0.15)",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 12,
              }}>
                <MessageSquare size={18} color={PRIMARY} />
              </View>
              <Text style={{ fontSize: 14, fontWeight: "700", color: TEXT_PRIMARY, marginBottom: 4 }}>
                {session.suggestions ? "View" : "Generate"}
              </Text>
              <Text style={{ fontSize: 13, color: PRIMARY, fontWeight: "600" }}>Questions</Text>
              {!hasTranscript ? (
                <Text style={{ fontSize: 11, color: TEXT_SECONDARY, marginTop: 6 }}>Needs transcript</Text>
              ) : null}
            </Pressable>

            <Pressable
              testID="debrief-button"
              onPress={() => router.push({ pathname: "/(app)/session/[id]/debrief" as any, params: { id } })}
              disabled={!hasTranscript}
              style={{
                flex: 1,
                backgroundColor: CARD_BG,
                borderRadius: 18,
                padding: 18,
                borderWidth: 1,
                borderColor: hasTranscript ? "rgba(245,200,66,0.25)" : BORDER,
                opacity: hasTranscript ? 1 : 0.45,
                alignItems: "flex-start",
              }}
            >
              <View style={{
                width: 38,
                height: 38,
                borderRadius: 11,
                backgroundColor: "rgba(245,200,66,0.15)",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 12,
              }}>
                <BookOpen size={18} color={ACCENT_AMBER} />
              </View>
              <Text style={{ fontSize: 14, fontWeight: "700", color: TEXT_PRIMARY, marginBottom: 4 }}>
                {session.debrief ? "View" : "Generate"}
              </Text>
              <Text style={{ fontSize: 13, color: ACCENT_AMBER, fontWeight: "600" }}>Debrief</Text>
              {!hasTranscript ? (
                <Text style={{ fontSize: 11, color: TEXT_SECONDARY, marginTop: 6 }}>Needs transcript</Text>
              ) : null}
            </Pressable>
          </View>

          {/* Transcript */}
          {hasTranscript && session.transcript ? (
            <View style={{
              backgroundColor: CARD_BG,
              borderRadius: 20,
              padding: 20,
              borderWidth: 1,
              borderColor: BORDER,
              marginBottom: 16,
            }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <View style={{ width: 4, height: 18, borderRadius: 2, backgroundColor: PRIMARY }} />
                  <Text style={{ fontSize: 16, fontWeight: "700", color: TEXT_PRIMARY }}>Transcript</Text>
                </View>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Pressable
                    testID="edit-transcript-button"
                    onPress={() => {
                      setEditTranscriptText(session.transcript?.transcriptText ?? "");
                      setShowTranscriptEditor(true);
                    }}
                    style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: "rgba(79,142,247,0.1)", borderWidth: 1, borderColor: "rgba(79,142,247,0.3)" }}
                  >
                    <Pencil size={12} color={PRIMARY} />
                    <Text style={{ fontSize: 12, fontWeight: "600", color: PRIMARY }}>Edit</Text>
                  </Pressable>
                  <Pressable
                    testID="copy-transcript-button"
                    onPress={async () => {
                      if (session.transcript?.transcriptText) {
                        await ExpoClipboard.setStringAsync(session.transcript.transcriptText);
                        setTranscriptCopied(true);
                        setTimeout(() => setTranscriptCopied(false), 2000);
                      }
                    }}
                    style={({ pressed }) => ({
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                      paddingVertical: 6,
                      paddingHorizontal: 10,
                      borderRadius: 10,
                      backgroundColor: transcriptCopied
                        ? "rgba(82,217,160,0.15)"
                        : pressed
                        ? "rgba(79,142,247,0.15)"
                        : "rgba(79,142,247,0.08)",
                      borderWidth: 1,
                      borderColor: transcriptCopied
                        ? "rgba(82,217,160,0.3)"
                        : "rgba(79,142,247,0.2)",
                    })}
                  >
                    {transcriptCopied ? (
                      <Check size={14} color={ACCENT_GREEN} />
                    ) : (
                      <Copy size={14} color={PRIMARY} />
                    )}
                    <Text style={{
                      fontSize: 12,
                      fontWeight: "600",
                      color: transcriptCopied ? ACCENT_GREEN : PRIMARY,
                    }}>
                      {transcriptCopied ? "Copied!" : "Copy"}
                    </Text>
                  </Pressable>
                </View>
              </View>
              <ScrollView
                style={{
                  height: Dimensions.get("window").height * 0.45,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: BORDER,
                  backgroundColor: "rgba(255,255,255,0.03)",
                }}
                contentContainerStyle={{ padding: 4 }}
                showsVerticalScrollIndicator={true}
                nestedScrollEnabled={true}
              >
                <Text style={{ fontSize: 14, color: TEXT_SECONDARY, lineHeight: 24 }}>
                  {session.transcript.transcriptText}
                </Text>
              </ScrollView>
            </View>
          ) : null}

          {/* Error state */}
          {session.status === "ERROR" ? (
            <View style={{
              backgroundColor: "rgba(255,107,107,0.08)",
              borderRadius: 18,
              padding: 20,
              borderWidth: 1,
              borderColor: "rgba(255,107,107,0.2)",
              marginBottom: 16,
            }}>
              <Text style={{ fontSize: 16, fontWeight: "700", color: DANGER, marginBottom: 8 }}>Processing Error</Text>
              <Text style={{ fontSize: 14, color: TEXT_SECONDARY, lineHeight: 20, marginBottom: 16 }}>
                Something went wrong. You can try transcribing again.
              </Text>
              <Pressable
                onPress={() => transcribeMutation.mutate()}
                style={{ borderRadius: 50, overflow: "hidden", alignSelf: "flex-start" }}
              >
                <LinearGradient
                  colors={["#FF8A8A", "#FF6B6B"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{ paddingVertical: 12, paddingHorizontal: 22 }}
                >
                  <Text style={{ color: "white", fontWeight: "700", fontSize: 14 }}>Try Again</Text>
                </LinearGradient>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>

      {/* Transcript editor modal */}
      <Modal visible={showTranscriptEditor} animationType="slide" presentationStyle="pageSheet">
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1, backgroundColor: NAVY }}>
          <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
            <View style={{ paddingHorizontal: 20, paddingVertical: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: BORDER }}>
              <Pressable onPress={() => setShowTranscriptEditor(false)} style={{ paddingVertical: 4, paddingHorizontal: 2 }}>
                <Text style={{ fontSize: 16, color: TEXT_SECONDARY }}>Cancel</Text>
              </Pressable>
              <Text style={{ fontSize: 16, fontWeight: "700", color: TEXT_PRIMARY }}>Edit Transcript</Text>
              <Pressable
                testID="save-transcript-button"
                onPress={() => updateTranscriptMutation.mutate(editTranscriptText)}
                disabled={updateTranscriptMutation.isPending || !editTranscriptText.trim()}
                style={{ paddingVertical: 4, paddingHorizontal: 2 }}
              >
                {updateTranscriptMutation.isPending ? (
                  <ActivityIndicator color={PRIMARY} size="small" />
                ) : (
                  <Text style={{ fontSize: 16, fontWeight: "700", color: editTranscriptText.trim() ? PRIMARY : TEXT_SECONDARY }}>Save</Text>
                )}
              </Pressable>
            </View>
            <Text style={{ fontSize: 12, color: TEXT_SECONDARY, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4 }}>
              Correct any transcription errors below. After saving, suggestions and debrief will be cleared and can be regenerated.
            </Text>
            <ScrollView style={{ flex: 1 }} keyboardDismissMode="interactive">
              <TextInput
                testID="transcript-text-input"
                multiline
                value={editTranscriptText}
                onChangeText={setEditTranscriptText}
                style={{
                  flex: 1,
                  fontSize: 14,
                  color: TEXT_PRIMARY,
                  lineHeight: 22,
                  padding: 20,
                  minHeight: 400,
                  textAlignVertical: "top",
                }}
                autoFocus
                scrollEnabled={false}
              />
            </ScrollView>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </Modal>

      {/* Link Prospect Modal */}
      <Modal
        visible={linkModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setLinkModalVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: NAVY }}>
          {/* Modal header */}
          <View style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 20,
            paddingTop: 20,
            paddingBottom: 16,
            borderBottomWidth: 1,
            borderBottomColor: BORDER,
          }}>
            <Text style={{ fontSize: 18, fontWeight: "700", color: TEXT_PRIMARY }}>Link to a Person</Text>
            <Pressable
              testID="close-link-modal-button"
              onPress={() => setLinkModalVisible(false)}
              style={{
                width: 32,
                height: 32,
                borderRadius: 10,
                backgroundColor: CARD_BG,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X size={16} color={TEXT_SECONDARY} />
            </Pressable>
          </View>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40 }}
            showsVerticalScrollIndicator={false}
          >
            {prospects === undefined ? (
              <View style={{ paddingVertical: 40, alignItems: "center" }}>
                <ActivityIndicator color={PRIMARY} size="large" />
              </View>
            ) : prospects.length === 0 ? (
              <View style={{ paddingVertical: 32, alignItems: "center", gap: 12 }}>
                <View style={{
                  width: 52,
                  height: 52,
                  borderRadius: 16,
                  backgroundColor: "rgba(138,155,191,0.1)",
                  alignItems: "center",
                  justifyContent: "center",
                }}>
                  <User size={24} color={TEXT_SECONDARY} />
                </View>
                <Text style={{ fontSize: 15, color: TEXT_SECONDARY, textAlign: "center" }}>
                  No profiles yet
                </Text>
              </View>
            ) : (
              prospects.map((prospect) => (
                <ProspectModalItem
                  key={prospect.id}
                  prospect={prospect}
                  onPress={() => linkProspectMutation.mutate(prospect.id)}
                  isPending={linkProspectMutation.isPending}
                />
              ))
            )}

            {/* Create new profile option */}
            <Pressable
              testID="create-new-profile-button"
              onPress={() => {
                setLinkModalVisible(false);
                router.push("/(app)/prospects" as any);
              }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 14,
                borderRadius: 16,
                padding: 16,
                marginTop: 4,
                borderWidth: 1,
                borderStyle: "dashed",
                borderColor: "rgba(79,142,247,0.3)",
              }}
            >
              <View style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                backgroundColor: "rgba(79,142,247,0.1)",
                alignItems: "center",
                justifyContent: "center",
              }}>
                <UserPlus size={20} color={PRIMARY} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: "600", color: PRIMARY }}>Create new profile</Text>
                <Text style={{ fontSize: 12, color: TEXT_SECONDARY, marginTop: 1 }}>Add a new person</Text>
              </View>
              <ChevronRight size={16} color={PRIMARY} />
            </Pressable>
          </ScrollView>
        </View>
      </Modal>
    </LinearGradient>
  );
}
