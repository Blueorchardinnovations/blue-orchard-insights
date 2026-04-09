import React, { useRef, useEffect, useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Animated,
  ActivityIndicator,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/lib/api/api";
import {
  ChevronLeft,
  Share2,
  CheckCircle,
  AlertTriangle,
  Heart,
  Users,
  Zap,
  TrendingUp,
  Shield,
  Star,
  Trash2,
  RotateCcw,
  Pencil,
} from "lucide-react-native";
import type { AttachmentAssessment, AttachmentAnalysis, AttachmentStyle } from "@/types/attachment";
import type { LinkedProspect } from "@/types/prospect";

const NAVY = "#0A0F1E";
const CARD_BG = "#131929";
const PRIMARY = "#4F8EF7";
const TEXT_PRIMARY = "#F0F4FF";
const TEXT_SECONDARY = "#8A9BBF";
const BORDER = "rgba(255,255,255,0.08)";
const ACCENT_GREEN = "#52D9A0";
const ACCENT_AMBER = "#F5C842";

const STYLE_CONFIG: Record<
  AttachmentStyle,
  { color: string; label: string; tagline: string; gradient: [string, string]; bg: string }
> = {
  secure: {
    color: "#52D9A0",
    label: "Secure",
    tagline: "The Grounded One",
    gradient: ["#52D9A0", "#2BB37E"],
    bg: "rgba(82,217,160,0.1)",
  },
  anxious: {
    color: "#F5C842",
    label: "Anxious",
    tagline: "The Devoted Heart",
    gradient: ["#F5C842", "#D4A020"],
    bg: "rgba(245,200,66,0.1)",
  },
  avoidant: {
    color: "#4F8EF7",
    label: "Avoidant",
    tagline: "The Independent Soul",
    gradient: ["#4F8EF7", "#2A6DD4"],
    bg: "rgba(79,142,247,0.1)",
  },
  disorganized: {
    color: "#C084FC",
    label: "Disorganized",
    tagline: "The Complex Wanderer",
    gradient: ["#C084FC", "#9333EA"],
    bg: "rgba(192,132,252,0.1)",
  },
};

function StyleBlendBar({
  label,
  value,
  color,
  delay,
}: {
  label: string;
  value: number;
  color: string;
  delay: number;
}) {
  const widthAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(widthAnim, {
      toValue: value,
      duration: 900,
      delay,
      useNativeDriver: false,
    }).start();
  }, [value, delay]);

  return (
    <View style={{ marginBottom: 12 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
        <Text style={{ fontSize: 13, fontWeight: "600", color: TEXT_PRIMARY }}>{label}</Text>
        <Text style={{ fontSize: 13, fontWeight: "700", color: color }}>{Math.round(value)}%</Text>
      </View>
      <View
        style={{
          height: 8,
          backgroundColor: "rgba(255,255,255,0.06)",
          borderRadius: 4,
          overflow: "hidden",
        }}
      >
        <Animated.View
          style={{
            height: "100%",
            borderRadius: 4,
            backgroundColor: color,
            width: widthAnim.interpolate({
              inputRange: [0, 100],
              outputRange: ["0%", "100%"],
            }),
          }}
        />
      </View>
    </View>
  );
}

function SectionCard({
  title,
  icon,
  children,
  accentColor,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  accentColor?: string;
}) {
  return (
    <View
      style={{
        backgroundColor: CARD_BG,
        borderRadius: 20,
        padding: 20,
        marginBottom: 14,
        borderWidth: 1,
        borderColor: accentColor ? accentColor + "30" : BORDER,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 16 }}>
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            backgroundColor: accentColor ? accentColor + "18" : "rgba(255,255,255,0.06)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {icon}
        </View>
        <Text style={{ fontSize: 15, fontWeight: "700", color: TEXT_PRIMARY }}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

function BulletItem({ text, color = TEXT_SECONDARY }: { text: string; color?: string }) {
  return (
    <View style={{ flexDirection: "row", gap: 10, marginBottom: 8, alignItems: "flex-start" }}>
      <View
        style={{
          width: 6,
          height: 6,
          borderRadius: 3,
          backgroundColor: color,
          marginTop: 8,
          flexShrink: 0,
        }}
      />
      <Text style={{ flex: 1, fontSize: 14, color: TEXT_SECONDARY, lineHeight: 22 }}>{text}</Text>
    </View>
  );
}

function SubSection({ label, items, color }: { label: string; items: string[]; color: string }) {
  return (
    <View style={{ marginBottom: 16 }}>
      <Text
        style={{
          fontSize: 11,
          fontWeight: "700",
          color: color,
          letterSpacing: 1,
          textTransform: "uppercase",
          marginBottom: 10,
        }}
      >
        {label}
      </Text>
      {items.map((item, i) => (
        <BulletItem key={i} text={item} color={color} />
      ))}
    </View>
  );
}

export default function ResultScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const orbScaleAnim = useRef(new Animated.Value(0.6)).current;
  const [shareToggling, setShareToggling] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [reassessingAll, setReassessingAll] = useState(false);
  const [showTranscriptEditor, setShowTranscriptEditor] = useState(false);
  const [editTranscriptText, setEditTranscriptText] = useState("");

  const { data: assessment, isLoading } = useQuery({
    queryKey: ["attachment", id],
    queryFn: () => api.get<AttachmentAssessment>(`/api/attachment/${id}`),
    enabled: !!id,
    refetchInterval: (query) => {
      const data = query.state.data as AttachmentAssessment | undefined;
      if (!data) return false;
      return data.status !== "ANALYZED" && data.status !== "ERROR" ? 3000 : false;
    },
  });

  const analyzeMutation = useMutation({
    mutationFn: () => api.post(`/api/attachment/${id}/analyze`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attachment", id] });
      queryClient.invalidateQueries({ queryKey: ["attachment-assessments"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.delete(`/api/attachment/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attachment-assessments"] });
      queryClient.invalidateQueries({ queryKey: ["attachment-shared"] });
      router.back();
    },
  });

  const { data: linkedProspects } = useQuery({
    queryKey: ["attachment-linked-prospects", id],
    queryFn: () => api.get<LinkedProspect[]>(`/api/attachment/${id}/linked-prospects`),
    enabled: assessment?.status === "ANALYZED",
  });

  const reassessMutation = useMutation({
    mutationFn: (prospectId: string) => api.post(`/api/prospects/${prospectId}/assess`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["prospects"] });
    },
  });

  const updateTranscriptMutation = useMutation({
    mutationFn: (text: string) =>
      api.patch(`/api/attachment/${id}/transcript`, { transcriptText: text }),
    onSuccess: () => {
      setShowTranscriptEditor(false);
      queryClient.invalidateQueries({ queryKey: ["attachment", id] });
      queryClient.invalidateQueries({ queryKey: ["attachment-assessments"] });
    },
  });

  const handleReassessAll = async () => {
    if (!linkedProspects?.length) return;
    setReassessingAll(true);
    try {
      await Promise.all(linkedProspects.map(p => api.post(`/api/prospects/${p.id}/assess`, {})));
      queryClient.invalidateQueries({ queryKey: ["prospects"] });
    } catch {}
    setReassessingAll(false);
  };

  const analysis: AttachmentAnalysis | null = assessment?.analysisJson
    ? (() => {
        try {
          return JSON.parse(assessment.analysisJson) as AttachmentAnalysis;
        } catch {
          return null;
        }
      })()
    : null;

  const style = assessment?.attachmentStyle ?? analysis?.primary_style ?? null;
  const cfg = style ? STYLE_CONFIG[style] : null;

  useEffect(() => {
    if (cfg) {
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.spring(orbScaleAnim, { toValue: 1, useNativeDriver: true, tension: 80, friction: 8 }),
      ]).start();
    }
  }, [cfg]);

  const shareMutation = useMutation({
    mutationFn: () =>
      api.patch<AttachmentAssessment>(`/api/attachment/${id}/share`, {
        isShared: !assessment?.isShared,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attachment", id] });
      queryClient.invalidateQueries({ queryKey: ["attachment-assessments"] });
      queryClient.invalidateQueries({ queryKey: ["attachment-shared"] });
    },
    onSettled: () => setShareToggling(false),
  });

  const handleShareToggle = () => {
    setShareToggling(true);
    shareMutation.mutate();
  };

  if (isLoading) {
    return (
      <LinearGradient colors={[NAVY, "#0D1526"]} style={{ flex: 1 }}>
        <SafeAreaView style={{ flex: 1, alignItems: "center", justifyContent: "center" }} edges={["top", "bottom"]}>
          <ActivityIndicator color={PRIMARY} size="large" testID="loading-indicator" />
        </SafeAreaView>
      </LinearGradient>
    );
  }

  if (!assessment || !analysis || !cfg || !style) {
    const canRetry = assessment?.status === "TRANSCRIBED" || assessment?.status === "ANALYZING";
    return (
      <LinearGradient colors={[NAVY, "#0D1526"]} style={{ flex: 1 }}>
        <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
          <View style={{ paddingHorizontal: 20, paddingTop: 16, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Pressable onPress={() => router.back()} style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: CARD_BG, borderWidth: 1, borderColor: BORDER, alignItems: "center", justifyContent: "center" }}>
              <ChevronLeft size={20} color={TEXT_SECONDARY} />
            </Pressable>
            <Pressable
              testID="delete-pending-assessment-button"
              onPress={() => setShowDeleteConfirm(true)}
              style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: "rgba(255,107,107,0.08)", borderWidth: 1, borderColor: "rgba(255,107,107,0.25)", alignItems: "center", justifyContent: "center" }}
            >
              <Trash2 size={18} color="#FF6B6B" />
            </Pressable>
          </View>
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32 }}>
            <ActivityIndicator color={ACCENT_AMBER} size="large" style={{ marginBottom: 20 }} testID="analysis-pending-spinner" />
            <Text style={{ fontSize: 18, fontWeight: "700", color: TEXT_PRIMARY, textAlign: "center", marginBottom: 8 }}>
              Analysis not ready yet
            </Text>
            <Text style={{ fontSize: 14, color: TEXT_SECONDARY, textAlign: "center", marginBottom: 28 }}>
              Your assessment is still being processed. Check back in a moment.
            </Text>
            {canRetry ? (
              <Pressable
                testID="retry-analysis-button"
                onPress={() => analyzeMutation.mutate()}
                disabled={analyzeMutation.isPending}
                style={{
                  backgroundColor: ACCENT_AMBER + "18",
                  borderRadius: 50,
                  borderWidth: 1,
                  borderColor: ACCENT_AMBER + "50",
                  paddingVertical: 14,
                  paddingHorizontal: 32,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                {analyzeMutation.isPending ? (
                  <ActivityIndicator color={ACCENT_AMBER} size="small" />
                ) : null}
                <Text style={{ fontSize: 15, fontWeight: "700", color: ACCENT_AMBER }}>
                  {analyzeMutation.isPending ? "Retrying…" : "Retry Analysis"}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </SafeAreaView>

        {/* Delete confirmation modal */}
        <Modal visible={showDeleteConfirm} transparent animationType="fade">
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.7)", alignItems: "center", justifyContent: "center", paddingHorizontal: 32 }}>
            <View style={{ backgroundColor: CARD_BG, borderRadius: 24, padding: 28, width: "100%", borderWidth: 1, borderColor: "rgba(255,107,107,0.3)" }}>
              <View style={{ alignItems: "center", marginBottom: 20 }}>
                <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: "rgba(255,107,107,0.12)", borderWidth: 1, borderColor: "rgba(255,107,107,0.4)", alignItems: "center", justifyContent: "center", marginBottom: 14 }}>
                  <Trash2 size={22} color="#FF6B6B" />
                </View>
                <Text style={{ fontSize: 18, fontWeight: "700", color: TEXT_PRIMARY, textAlign: "center", marginBottom: 8 }}>Delete Assessment?</Text>
                <Text style={{ fontSize: 14, color: TEXT_SECONDARY, textAlign: "center", lineHeight: 22 }}>
                  This will permanently remove this assessment and stop processing.
                </Text>
              </View>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <Pressable
                  onPress={() => setShowDeleteConfirm(false)}
                  style={{ flex: 1, paddingVertical: 14, borderRadius: 14, borderWidth: 1, borderColor: BORDER, alignItems: "center" }}
                >
                  <Text style={{ fontSize: 15, fontWeight: "600", color: TEXT_SECONDARY }}>Cancel</Text>
                </Pressable>
                <Pressable
                  testID="confirm-delete-pending-button"
                  onPress={() => { setShowDeleteConfirm(false); deleteMutation.mutate(); }}
                  disabled={deleteMutation.isPending}
                  style={{ flex: 1, paddingVertical: 14, borderRadius: 14, backgroundColor: "rgba(255,107,107,0.15)", borderWidth: 1, borderColor: "rgba(255,107,107,0.4)", alignItems: "center" }}
                >
                  {deleteMutation.isPending ? (
                    <ActivityIndicator color="#FF6B6B" size="small" />
                  ) : (
                    <Text style={{ fontSize: 15, fontWeight: "700", color: "#FF6B6B" }}>Delete</Text>
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      </LinearGradient>
    );
  }

  const breakdown = analysis.style_breakdown;
  const breakdownEntries: { key: AttachmentStyle; value: number }[] = (
    [
      { key: "secure" as AttachmentStyle, value: breakdown.secure },
      { key: "anxious" as AttachmentStyle, value: breakdown.anxious },
      { key: "avoidant" as AttachmentStyle, value: breakdown.avoidant },
      { key: "disorganized" as AttachmentStyle, value: breakdown.disorganized },
    ] as { key: AttachmentStyle; value: number }[]
  ).sort((a, b) => b.value - a.value);

  // Safely look up configs — the AI-generated JSON can return unexpected or
  // missing values for these style keys. Treating them as nullable prevents
  // a TypeError (undefined.color) that would crash the whole screen.
  const bestMatchCfg = analysis.compatibility?.best_match
    ? (STYLE_CONFIG[analysis.compatibility.best_match] ?? null)
    : null;
  const mismatchCfg = analysis.compatibility?.mismatch_warning?.style
    ? (STYLE_CONFIG[analysis.compatibility.mismatch_warning.style] ?? null)
    : null;

  return (
    <LinearGradient colors={[NAVY, "#0D1526", "#0A1220"]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]} testID="result-screen">
        {/* Header */}
        <View
          style={{
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: 8,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            maxWidth: 440,
            width: "100%",
            alignSelf: "center",
          }}
        >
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

          <Text style={{ fontSize: 16, fontWeight: "700", color: TEXT_PRIMARY }}>Your Attachment Style</Text>

          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable
              testID="share-toggle-button"
              onPress={handleShareToggle}
              disabled={shareToggling}
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                backgroundColor: assessment.isShared ? cfg.color + "22" : CARD_BG,
                borderWidth: 1,
                borderColor: assessment.isShared ? cfg.color + "50" : BORDER,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {shareToggling ? (
                <ActivityIndicator color={cfg.color} size="small" />
              ) : (
                <Share2 size={18} color={assessment.isShared ? cfg.color : TEXT_SECONDARY} />
              )}
            </Pressable>
            <Pressable
              testID="delete-assessment-button"
              onPress={() => setShowDeleteConfirm(true)}
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                backgroundColor: "rgba(255,107,107,0.08)",
                borderWidth: 1,
                borderColor: "rgba(255,107,107,0.25)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Trash2 size={18} color="#FF6B6B" />
            </Pressable>
          </View>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingBottom: 60,
            maxWidth: 440,
            width: "100%",
            alignSelf: "center",
          }}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero Style Card */}
          <Animated.View style={{ opacity: fadeAnim, marginBottom: 20 }}>
            <View style={{ borderRadius: 28, overflow: "hidden" }}>
              <LinearGradient
                colors={[cfg.color + "28", cfg.color + "08", CARD_BG]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  padding: 28,
                  borderWidth: 1,
                  borderColor: cfg.color + "50",
                  borderRadius: 28,
                }}
              >
                <View style={{ alignItems: "center", gap: 16 }}>
                  {/* Big Orb */}
                  <Animated.View
                    style={{
                      transform: [{ scale: orbScaleAnim }],
                      width: 120,
                      height: 120,
                      borderRadius: 60,
                      backgroundColor: cfg.color + "18",
                      borderWidth: 2,
                      borderColor: cfg.color + "60",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <LinearGradient
                      colors={cfg.gradient}
                      style={{
                        width: 76,
                        height: 76,
                        borderRadius: 38,
                      }}
                    />
                  </Animated.View>

                  <View style={{ alignItems: "center", gap: 4 }}>
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: "700",
                        color: cfg.color,
                        letterSpacing: 2,
                        textTransform: "uppercase",
                      }}
                    >
                      Primary Style
                    </Text>
                    <Text
                      style={{
                        fontSize: 38,
                        fontWeight: "900",
                        color: TEXT_PRIMARY,
                        letterSpacing: -1.5,
                      }}
                    >
                      {cfg.label}
                    </Text>
                    <Text style={{ fontSize: 16, color: cfg.color, fontWeight: "600" }}>{cfg.tagline}</Text>
                  </View>

                  {/* Dominant % */}
                  <View
                    style={{
                      backgroundColor: cfg.color + "18",
                      borderRadius: 20,
                      paddingHorizontal: 20,
                      paddingVertical: 8,
                      borderWidth: 1,
                      borderColor: cfg.color + "40",
                    }}
                  >
                    <Text style={{ fontSize: 22, fontWeight: "800", color: cfg.color }}>
                      {Math.round(breakdown[style])}%
                    </Text>
                  </View>
                </View>
              </LinearGradient>
            </View>
          </Animated.View>

          {/* Summary */}
          <View
            style={{
              backgroundColor: CARD_BG,
              borderRadius: 20,
              padding: 20,
              marginBottom: 14,
              borderWidth: 1,
              borderColor: BORDER,
            }}
          >
            <Text style={{ fontSize: 15, color: TEXT_SECONDARY, lineHeight: 26 }}>{analysis.summary}</Text>
          </View>

          {/* Transcript */}
          {assessment.transcriptText ? (
            <View style={{ marginBottom: 14 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                <Text style={{ fontSize: 13, fontWeight: "700", color: TEXT_SECONDARY, letterSpacing: 0.8, textTransform: "uppercase" }}>
                  Transcript
                </Text>
                <Pressable
                  testID="edit-transcript-button"
                  onPress={() => {
                    setEditTranscriptText(assessment.transcriptText ?? "");
                    setShowTranscriptEditor(true);
                  }}
                  style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: "rgba(79,142,247,0.1)", borderWidth: 1, borderColor: "rgba(79,142,247,0.3)" }}
                >
                  <Pencil size={12} color={PRIMARY} />
                  <Text style={{ fontSize: 12, fontWeight: "600", color: PRIMARY }}>Edit</Text>
                </Pressable>
              </View>
              <View style={{ backgroundColor: CARD_BG, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: BORDER, maxHeight: 120, overflow: "hidden" }}>
                <Text style={{ fontSize: 13, color: TEXT_SECONDARY, lineHeight: 21 }} numberOfLines={4}>
                  {assessment.transcriptText}
                </Text>
              </View>
            </View>
          ) : null}

          {/* Style Blend */}
          <SectionCard
            title="Style Blend"
            icon={<TrendingUp size={18} color={PRIMARY} />}
            accentColor={PRIMARY}
          >
            {breakdownEntries.map((entry, i) => (
              <StyleBlendBar
                key={entry.key}
                label={STYLE_CONFIG[entry.key].label}
                value={entry.value}
                color={STYLE_CONFIG[entry.key].color}
                delay={i * 100}
              />
            ))}
          </SectionCard>

          {/* Strengths */}
          <SectionCard
            title="Your Strengths"
            icon={<CheckCircle size={18} color={ACCENT_GREEN} />}
            accentColor={ACCENT_GREEN}
          >
            {analysis.strengths.map((s, i) => (
              <BulletItem key={i} text={s} color={ACCENT_GREEN} />
            ))}
          </SectionCard>

          {/* Growth Areas */}
          <SectionCard
            title="Growth Areas"
            icon={<AlertTriangle size={18} color={ACCENT_AMBER} />}
            accentColor={ACCENT_AMBER}
          >
            {analysis.growth_areas.map((s, i) => (
              <BulletItem key={i} text={s} color={ACCENT_AMBER} />
            ))}
          </SectionCard>

          {/* In Relationships */}
          <SectionCard
            title="In Relationships"
            icon={<Heart size={18} color="#FF6B9D" />}
            accentColor="#FF6B9D"
          >
            <SubSection
              label="You Tend To"
              items={analysis.in_relationships.you_tend_to}
              color={cfg.color}
            />
            <SubSection
              label="You Need"
              items={analysis.in_relationships.you_need}
              color={ACCENT_GREEN}
            />
            <SubSection
              label="Watch For"
              items={analysis.in_relationships.watch_for}
              color={ACCENT_AMBER}
            />
          </SectionCard>

          {/* Compatibility — only rendered when both style configs resolved safely */}
          {bestMatchCfg && mismatchCfg ? (
          <SectionCard
            title="Compatibility"
            icon={<Users size={18} color="#C084FC" />}
            accentColor="#C084FC"
          >
            {/* Best match */}
            <View
              style={{
                backgroundColor: bestMatchCfg.color + "12",
                borderRadius: 14,
                padding: 16,
                marginBottom: 14,
                borderWidth: 1,
                borderColor: bestMatchCfg.color + "30",
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 }}>
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    backgroundColor: bestMatchCfg.color + "25",
                    borderWidth: 1.5,
                    borderColor: bestMatchCfg.color + "60",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <View
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: 9,
                      backgroundColor: bestMatchCfg.color,
                    }}
                  />
                </View>
                <View>
                  <Text style={{ fontSize: 11, fontWeight: "700", color: ACCENT_GREEN, letterSpacing: 0.8 }}>
                    BEST MATCH
                  </Text>
                  <Text style={{ fontSize: 15, fontWeight: "700", color: TEXT_PRIMARY }}>
                    {bestMatchCfg.label} — {bestMatchCfg.tagline}
                  </Text>
                </View>
              </View>
              <Text style={{ fontSize: 13, color: TEXT_SECONDARY, lineHeight: 20 }}>
                {analysis.compatibility.best_match_reason}
              </Text>
            </View>

            {/* Mismatch warning */}
            <View
              style={{
                backgroundColor: "rgba(255,107,107,0.08)",
                borderRadius: 14,
                padding: 16,
                borderWidth: 1,
                borderColor: "rgba(255,107,107,0.25)",
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 }}>
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    backgroundColor: mismatchCfg.color + "20",
                    borderWidth: 1.5,
                    borderColor: mismatchCfg.color + "50",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <View
                    style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: mismatchCfg.color }}
                  />
                </View>
                <View>
                  <Text style={{ fontSize: 11, fontWeight: "700", color: "#FF6B6B", letterSpacing: 0.8 }}>
                    HANDLE WITH CARE
                  </Text>
                  <Text style={{ fontSize: 15, fontWeight: "700", color: TEXT_PRIMARY }}>
                    {mismatchCfg.label} — {mismatchCfg.tagline}
                  </Text>
                </View>
              </View>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "600",
                  color: TEXT_SECONDARY,
                  letterSpacing: 0.5,
                  textTransform: "uppercase",
                  marginBottom: 8,
                }}
              >
                Challenges
              </Text>
              {analysis.compatibility.mismatch_warning.challenges.map((c, i) => (
                <BulletItem key={i} text={c} color="#FF6B6B" />
              ))}
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "600",
                  color: TEXT_SECONDARY,
                  letterSpacing: 0.5,
                  textTransform: "uppercase",
                  marginBottom: 8,
                  marginTop: 10,
                }}
              >
                How to Navigate
              </Text>
              {analysis.compatibility.mismatch_warning.how_to_navigate.map((c, i) => (
                <BulletItem key={i} text={c} color={ACCENT_GREEN} />
              ))}
            </View>
          </SectionCard>
          ) : null}

          {/* Healing Focus */}
          <SectionCard
            title="Your Healing Focus"
            icon={<Zap size={18} color={ACCENT_AMBER} />}
            accentColor={ACCENT_AMBER}
          >
            {analysis.healing_focus.map((f, i) => (
              <BulletItem key={i} text={f} color={ACCENT_AMBER} />
            ))}
          </SectionCard>

          {/* Connected Profiles */}
          {linkedProspects && linkedProspects.length > 0 ? (
            <SectionCard
              title="Connected Profiles"
              icon={<Users size={18} color={PRIMARY} />}
              accentColor={PRIMARY}
            >
              <Text style={{ fontSize: 13, color: TEXT_SECONDARY, lineHeight: 20, marginBottom: 16 }}>
                These profiles were last analyzed using your current attachment style. Reassess them to update their compatibility insight with your latest result.
              </Text>
              {linkedProspects.length > 1 ? (
                <Pressable
                  testID="reassess-all-button"
                  onPress={handleReassessAll}
                  disabled={reassessingAll}
                  style={{
                    flexDirection: "row", alignItems: "center", justifyContent: "center",
                    gap: 8, paddingVertical: 12, borderRadius: 12,
                    backgroundColor: PRIMARY + "15", borderWidth: 1, borderColor: PRIMARY + "40",
                    marginBottom: 14,
                  }}
                >
                  {reassessingAll ? (
                    <ActivityIndicator color={PRIMARY} size="small" />
                  ) : (
                    <RotateCcw size={15} color={PRIMARY} />
                  )}
                  <Text style={{ fontSize: 14, fontWeight: "700", color: PRIMARY }}>
                    {reassessingAll ? "Reassessing…" : "Reassess All Profiles"}
                  </Text>
                </Pressable>
              ) : null}
              {linkedProspects.map((prospect, index) => {
                const prospectAssessment = prospect.assessments[0];
                const styleKey = prospectAssessment?.attachmentStyle as AttachmentStyle | undefined;
                const styleCfg = styleKey ? STYLE_CONFIG[styleKey] : null;
                return (
                  <React.Fragment key={prospect.id}>
                    {index > 0 ? <View style={{ height: 1, backgroundColor: BORDER, marginVertical: 10 }} /> : null}
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                      <View style={{
                        width: 40, height: 40, borderRadius: 20,
                        backgroundColor: styleCfg ? styleCfg.color + "20" : "rgba(255,255,255,0.06)",
                        borderWidth: 1.5,
                        borderColor: styleCfg ? styleCfg.color + "50" : BORDER,
                        alignItems: "center", justifyContent: "center", flexShrink: 0,
                      }}>
                        <Text style={{ fontSize: 14, fontWeight: "700", color: styleCfg ? styleCfg.color : TEXT_SECONDARY }}>
                          {prospect.name.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 14, fontWeight: "600", color: TEXT_PRIMARY }}>{prospect.name}</Text>
                        {styleCfg ? (
                          <Text style={{ fontSize: 11, color: styleCfg.color, fontWeight: "600", marginTop: 1 }}>
                            {styleCfg.label}{prospectAssessment?.certaintyPct != null ? ` · ${prospectAssessment.certaintyPct}% certainty` : ""}
                          </Text>
                        ) : (
                          <Text style={{ fontSize: 11, color: TEXT_SECONDARY, marginTop: 1 }}>No analysis yet</Text>
                        )}
                      </View>
                      <Pressable
                        testID={`reassess-prospect-${prospect.id}`}
                        onPress={() => reassessMutation.mutate(prospect.id)}
                        disabled={reassessMutation.isPending}
                        style={{
                          flexDirection: "row", alignItems: "center", gap: 5,
                          paddingHorizontal: 12, paddingVertical: 7,
                          borderRadius: 10, backgroundColor: PRIMARY + "15",
                          borderWidth: 1, borderColor: PRIMARY + "40",
                        }}
                      >
                        <RotateCcw size={12} color={PRIMARY} />
                        <Text style={{ fontSize: 12, fontWeight: "700", color: PRIMARY }}>Reassess</Text>
                      </Pressable>
                    </View>
                  </React.Fragment>
                );
              })}
            </SectionCard>
          ) : null}

          {/* Affirmation Card — hero payoff */}
          <View style={{ borderRadius: 24, overflow: "hidden", marginBottom: 24 }}>
            <LinearGradient
              colors={["#1f1035", "#0f1f3a", "#0a1520"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                padding: 28,
                borderWidth: 1,
                borderColor: cfg.color + "40",
                borderRadius: 24,
              }}
            >
              <View style={{ alignItems: "center", marginBottom: 18 }}>
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    backgroundColor: cfg.color + "20",
                    borderWidth: 1.5,
                    borderColor: cfg.color + "50",
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: 12,
                  }}
                >
                  <Star size={20} color={cfg.color} fill={cfg.color} />
                </View>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: "700",
                    color: cfg.color,
                    letterSpacing: 1.5,
                    textTransform: "uppercase",
                  }}
                >
                  Your Affirmation
                </Text>
              </View>
              <Text
                style={{
                  fontSize: 18,
                  fontWeight: "600",
                  color: TEXT_PRIMARY,
                  lineHeight: 30,
                  textAlign: "center",
                  letterSpacing: 0.2,
                  fontStyle: "italic",
                }}
              >
                "{analysis.affirmation}"
              </Text>
            </LinearGradient>
          </View>

          {/* Community button */}
          <Pressable
            testID="view-community-button"
            onPress={() => router.push("/(app)/attachment" as any)}
            style={{
              paddingVertical: 16,
              borderRadius: 50,
              borderWidth: 1,
              borderColor: BORDER,
              alignItems: "center",
              flexDirection: "row",
              justifyContent: "center",
              gap: 10,
              backgroundColor: CARD_BG,
            }}
          >
            <Users size={18} color={TEXT_SECONDARY} />
            <Text style={{ fontSize: 15, fontWeight: "600", color: TEXT_SECONDARY }}>View Community Profiles</Text>
          </Pressable>

          {/* Share note */}
          <Text
            style={{
              fontSize: 12,
              color: "rgba(138,155,191,0.4)",
              textAlign: "center",
              marginTop: 16,
              lineHeight: 18,
            }}
          >
            {assessment.isShared
              ? "Your profile is visible to the community. Tap the share icon to hide it."
              : "Tap the share icon to share your profile with the community."}
          </Text>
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
              Correct any transcription errors below. After saving, you'll be prompted to re-analyze.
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

      {/* Delete confirmation modal */}
      <Modal visible={showDeleteConfirm} transparent animationType="fade">
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.7)", alignItems: "center", justifyContent: "center", paddingHorizontal: 32 }}>
          <View style={{ backgroundColor: CARD_BG, borderRadius: 24, padding: 28, width: "100%", borderWidth: 1, borderColor: "rgba(255,107,107,0.3)" }}>
            <View style={{ alignItems: "center", marginBottom: 20 }}>
              <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: "rgba(255,107,107,0.12)", borderWidth: 1, borderColor: "rgba(255,107,107,0.4)", alignItems: "center", justifyContent: "center", marginBottom: 14 }}>
                <Trash2 size={22} color="#FF6B6B" />
              </View>
              <Text style={{ fontSize: 18, fontWeight: "700", color: TEXT_PRIMARY, textAlign: "center", marginBottom: 8 }}>Delete Assessment?</Text>
              <Text style={{ fontSize: 14, color: TEXT_SECONDARY, textAlign: "center", lineHeight: 22 }}>
                This will permanently delete this assessment and its audio recording. Any profiles analyzed using this result will be flagged for reassessment.
              </Text>
            </View>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <Pressable
                onPress={() => setShowDeleteConfirm(false)}
                style={{ flex: 1, paddingVertical: 14, borderRadius: 14, borderWidth: 1, borderColor: BORDER, alignItems: "center" }}
              >
                <Text style={{ fontSize: 15, fontWeight: "600", color: TEXT_SECONDARY }}>Cancel</Text>
              </Pressable>
              <Pressable
                testID="confirm-delete-button"
                onPress={() => { setShowDeleteConfirm(false); deleteMutation.mutate(); }}
                disabled={deleteMutation.isPending}
                style={{ flex: 1, paddingVertical: 14, borderRadius: 14, backgroundColor: "rgba(255,107,107,0.15)", borderWidth: 1, borderColor: "rgba(255,107,107,0.4)", alignItems: "center" }}
              >
                {deleteMutation.isPending ? (
                  <ActivityIndicator color="#FF6B6B" size="small" />
                ) : (
                  <Text style={{ fontSize: 15, fontWeight: "700", color: "#FF6B6B" }}>Delete</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}
