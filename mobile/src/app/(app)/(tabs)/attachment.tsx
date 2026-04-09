import React, { useRef, useEffect, useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { api } from "@/lib/api/api";
import { track } from "@/lib/track";
import {
  Heart,
  Users,
  ChevronRight,
  Sparkles,
  AlertCircle,
  Plus,
} from "lucide-react-native";
import type {
  AttachmentAssessment,
  AttachmentStyle,
  SharedProfile,
  AssessmentStatus,
  RelationshipType,
} from "@/types/attachment";
import {
  RELATIONSHIP_TYPE_LABELS,
  RELATIONSHIP_TYPE_ICONS,
  RELATIONSHIP_TYPES,
} from "@/types/attachment";

const NAVY = "#0A0F1E";
const CARD_BG = "#131929";
const PRIMARY = "#4F8EF7";
const TEXT_PRIMARY = "#F0F4FF";
const TEXT_SECONDARY = "#8A9BBF";
const BORDER = "rgba(255,255,255,0.08)";
const ACCENT_AMBER = "#F5C842";
const DANGER = "#FF6B6B";

const STYLE_CONFIG: Record<
  AttachmentStyle,
  { color: string; label: string; tagline: string; bg: string; definition: string }
> = {
  secure: {
    color: "#52D9A0",
    label: "Secure",
    tagline: "The Grounded One",
    bg: "rgba(82,217,160,0.12)",
    definition:
      "Comfortable with closeness and independence. You trust others, communicate needs openly, and don't fear abandonment.",
  },
  anxious: {
    color: "#F5C842",
    label: "Anxious",
    tagline: "The Devoted Heart",
    bg: "rgba(245,200,66,0.12)",
    definition:
      "You crave deep connection but worry about being loved enough. Your devotion runs deep.",
  },
  avoidant: {
    color: "#4F8EF7",
    label: "Avoidant",
    tagline: "The Independent Soul",
    bg: "rgba(79,142,247,0.12)",
    definition:
      "You value autonomy and self-sufficiency. Your independence is a strength.",
  },
  disorganized: {
    color: "#C084FC",
    label: "Disorganized",
    tagline: "The Complex Wanderer",
    bg: "rgba(192,132,252,0.12)",
    definition:
      "You desire closeness but find it frightening. With awareness and support, this pattern can shift.",
  },
};

const STYLE_ORDER: AttachmentStyle[] = [
  "secure",
  "anxious",
  "avoidant",
  "disorganized",
];

const STATUS_LABEL: Partial<Record<AssessmentStatus, { label: string; color: string }>> = {
  CREATED: { label: "Queued", color: TEXT_SECONDARY },
  RECORDING: { label: "Recording", color: PRIMARY },
  UPLOADED: { label: "Uploaded", color: PRIMARY },
  TRANSCRIBING: { label: "Transcribing…", color: ACCENT_AMBER },
  TRANSCRIBED: { label: "Analyzing…", color: ACCENT_AMBER },
  ANALYZING: { label: "Analyzing…", color: ACCENT_AMBER },
  ERROR: { label: "Error", color: DANGER },
};

function InProgressRow({ assessment }: { assessment: AttachmentAssessment }) {
  const opacity = useSharedValue(0.6);
  const isError = assessment.status === "ERROR";

  useEffect(() => {
    if (isError) return;
    opacity.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 900 }),
        withTiming(0.6, { duration: 900 })
      ),
      -1,
      false
    );
  }, [isError]);

  const dotStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const statusInfo = STATUS_LABEL[assessment.status] ?? {
    label: assessment.status,
    color: TEXT_SECONDARY,
  };
  const indicatorColor = isError ? DANGER : ACCENT_AMBER;

  return (
    <Pressable
      testID="in-progress-card"
      onPress={() =>
        router.push({
          pathname: "/attachment-flow/[id]/result" as any,
          params: { id: assessment.id },
        })
      }
      style={({ pressed }) => ({
        backgroundColor: pressed ? "rgba(255,255,255,0.03)" : "transparent",
        paddingHorizontal: 16,
        paddingVertical: 14,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
      })}
    >
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: 12,
          backgroundColor: indicatorColor + "18",
          borderWidth: 1,
          borderColor: indicatorColor + "40",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        {isError ? (
          <AlertCircle size={18} color={DANGER} />
        ) : (
          <ActivityIndicator size="small" color={ACCENT_AMBER} testID="in-progress-spinner" />
        )}
      </View>

      <View style={{ flex: 1 }}>
        <Text
          style={{ fontSize: 15, fontWeight: "600", color: TEXT_PRIMARY, marginBottom: 3 }}
          numberOfLines={1}
        >
          {assessment.title}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {!isError ? (
            <Animated.View
              style={[
                { width: 6, height: 6, borderRadius: 3, backgroundColor: statusInfo.color },
                dotStyle,
              ]}
            />
          ) : (
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: DANGER }} />
          )}
          <Text style={{ fontSize: 12, color: statusInfo.color, fontWeight: "600" }}>
            {statusInfo.label}
          </Text>
        </View>
      </View>

      <ChevronRight size={16} color={TEXT_SECONDARY} />
    </Pressable>
  );
}

function ResultRow({
  assessment,
  isLast,
}: {
  assessment: AttachmentAssessment;
  isLast: boolean;
}) {
  const style = assessment.attachmentStyle;
  const cfg = style ? STYLE_CONFIG[style] : null;

  if (!style || !cfg) return null;

  return (
    <>
      <Pressable
        testID="past-result-card"
        onPress={() =>
          router.push({
            pathname: "/attachment-flow/[id]/result" as any,
            params: { id: assessment.id },
          })
        }
        style={({ pressed }) => ({
          backgroundColor: pressed ? "rgba(255,255,255,0.03)" : "transparent",
          paddingHorizontal: 16,
          paddingVertical: 14,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
        })}
      >
        {/* Style dot */}
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: 12,
            backgroundColor: cfg.bg,
            borderWidth: 1.5,
            borderColor: cfg.color + "50",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <View
            style={{
              width: 18,
              height: 18,
              borderRadius: 9,
              backgroundColor: cfg.color,
              opacity: 0.9,
            }}
          />
        </View>

        <View style={{ flex: 1 }}>
          <Text
            style={{ fontSize: 15, fontWeight: "600", color: TEXT_PRIMARY, marginBottom: 3 }}
            numberOfLines={1}
          >
            {assessment.title}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <View
              style={{
                backgroundColor: cfg.bg,
                borderRadius: 6,
                paddingHorizontal: 7,
                paddingVertical: 2,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: "700", color: cfg.color }}>
                {cfg.label}
              </Text>
            </View>
            <Text style={{ fontSize: 11, color: TEXT_SECONDARY }}>{cfg.tagline}</Text>
            {assessment.relationshipType ? (
              <View
                style={{
                  backgroundColor: "rgba(79,142,247,0.15)",
                  borderRadius: 10,
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                }}
              >
                <Text style={{ fontSize: 11, color: PRIMARY }}>
                  {RELATIONSHIP_TYPE_ICONS[assessment.relationshipType]}{" "}
                  {RELATIONSHIP_TYPE_LABELS[assessment.relationshipType]}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        <ChevronRight size={16} color={TEXT_SECONDARY} />
      </Pressable>
      {!isLast ? (
        <View
          style={{
            height: StyleSheet.hairlineWidth,
            backgroundColor: BORDER,
            marginLeft: 66,
          }}
        />
      ) : null}
    </>
  );
}

export default function AttachmentTab() {
  const insets = useSafeAreaInsets();
  const [expandedStyle, setExpandedStyle] = useState<AttachmentStyle | null>(null);

  useEffect(() => {
    track("screen_view_attachment", undefined, "attachment");
  }, []);

  // Tracks which assessment IDs have already had an analyze request fired in this
  // tab's lifetime. Without this guard the auto-trigger useEffect below would send
  // a new /analyze request on EVERY polling cycle (every 5 s) while an assessment
  // sits in TRANSCRIBED status, racing with the inline analyze call in record.tsx.
  const triggeredAnalysisIdsRef = useRef<Set<string>>(new Set());

  const { data: assessments, isLoading } = useQuery({
    queryKey: ["attachment-assessments"],
    queryFn: () => api.get<AttachmentAssessment[]>("/api/attachment"),
    refetchInterval: (query) => {
      const data = query.state.data as AttachmentAssessment[] | undefined;
      const hasInProgress = data?.some(
        (a) => a.status !== "ANALYZED" && a.status !== "ERROR"
      );
      return hasInProgress ? 5000 : false;
    },
  });

  const { data: sharedProfiles } = useQuery({
    queryKey: ["attachment-shared"],
    queryFn: () => api.get<SharedProfile[]>("/api/attachment/shared"),
  });

  // Auto-trigger analyze for any TRANSCRIBED assessments.
  //
  // Root-cause of the duplicate-analysis bug:
  //   record.tsx calls /analyze inline (upload → transcribe → analyze).
  //   This tab polls every 5 s. There is a brief window between transcription
  //   completing (status = TRANSCRIBED) and record.tsx calling /analyze where
  //   a poll can return TRANSCRIBED data and this effect fires a second concurrent
  //   analyze request. One succeeds, the other fails — the user sees an error.
  //
  // Fix: track every ID we have already dispatched an analyze call for in a ref.
  // The ref persists across re-renders and re-fires of the effect, so each ID only
  // ever gets one outgoing request. If the request fails we remove it from the set
  // so the next poll can retry (instead of silently dropping the retry).
  useEffect(() => {
    if (!assessments) return;
    const transcribed = assessments.filter((a) => a.status === "TRANSCRIBED");
    transcribed.forEach((a) => {
      if (triggeredAnalysisIdsRef.current.has(a.id)) {
        console.log(`[AttachmentTab] analyze already triggered for ${a.id} — skipping`);
        return;
      }
      console.log(`[AttachmentTab] Auto-triggering analyze for ${a.id} (status=TRANSCRIBED)`);
      triggeredAnalysisIdsRef.current.add(a.id);
      api.post(`/api/attachment/${a.id}/analyze`, {}).catch((err) => {
        console.error(`[AttachmentTab] Auto-analyze failed for ${a.id}:`, err);
        // Remove from the set so the next polling cycle can retry
        triggeredAnalysisIdsRef.current.delete(a.id);
      });
    });
  }, [assessments]);

  const inProgressAssessments = (assessments ?? []).filter(
    (a) => a.status !== "ANALYZED" && a.status !== "ERROR"
  );
  const errorAssessments = (assessments ?? []).filter((a) => a.status === "ERROR");
  const completedAssessments = (assessments ?? []).filter(
    (a) => a.status === "ANALYZED" && a.attachmentStyle
  );
  const latestAssessment = completedAssessments[0] ?? null;
  const latestStyle = latestAssessment?.attachmentStyle;
  const latestCfg = latestStyle ? STYLE_CONFIG[latestStyle] : null;
  const pastAssessments = completedAssessments.slice(1, 5);
  const activeAssessments = [...inProgressAssessments, ...errorAssessments];

  return (
    <View style={{ flex: 1, backgroundColor: NAVY }} testID="attachment-tab-screen">
      <ScrollView
        contentContainerStyle={{ paddingBottom: 80 + insets.bottom }}
        showsVerticalScrollIndicator={false}
      >
        {/* Large iOS-style header */}
        <View
          style={{
            paddingHorizontal: 20,
            paddingTop: insets.top + 8,
            paddingBottom: 16,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 }}>
            <Heart size={14} color="#FF6B9D" fill="#FF6B9D" />
            <Text
              style={{ fontSize: 12, fontWeight: "600", color: "#FF6B9D", letterSpacing: 0.5 }}
            >
              Attachment Style
            </Text>
          </View>
          <Text
            style={{
              fontSize: 34,
              fontWeight: "700",
              color: TEXT_PRIMARY,
              letterSpacing: -0.5,
            }}
          >
            Attachment
          </Text>
          <Text style={{ fontSize: 14, color: TEXT_SECONDARY, marginTop: 2 }}>
            Understand how you connect and love
          </Text>
        </View>

        {isLoading ? (
          <View style={{ alignItems: "center", paddingVertical: 40 }}>
            <ActivityIndicator color={PRIMARY} size="large" testID="loading-indicator" />
          </View>
        ) : (
          <>
            {/* Latest result hero */}
            {latestAssessment && latestCfg ? (
              <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
                <Pressable
                  testID="latest-result-card"
                  onPress={() =>
                    router.push({
                      pathname: "/attachment-flow/[id]/result" as any,
                      params: { id: latestAssessment.id },
                    })
                  }
                  style={{ borderRadius: 20, overflow: "hidden" }}
                >
                  <LinearGradient
                    colors={[latestCfg.color + "22", CARD_BG]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                      padding: 20,
                      borderWidth: 1,
                      borderColor: latestCfg.color + "40",
                      borderRadius: 20,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 16,
                    }}
                  >
                    <View
                      style={{
                        width: 64,
                        height: 64,
                        borderRadius: 32,
                        backgroundColor: latestCfg.color + "20",
                        borderWidth: 2,
                        borderColor: latestCfg.color + "60",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <View
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 17,
                          backgroundColor: latestCfg.color,
                          opacity: 0.9,
                        }}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          fontSize: 10,
                          fontWeight: "700",
                          color: latestCfg.color,
                          letterSpacing: 1.2,
                          textTransform: "uppercase",
                          marginBottom: 4,
                        }}
                      >
                        Your Latest Style
                      </Text>
                      <Text
                        style={{
                          fontSize: 22,
                          fontWeight: "800",
                          color: TEXT_PRIMARY,
                          letterSpacing: -0.5,
                        }}
                      >
                        {latestCfg.label}
                      </Text>
                      <Text style={{ fontSize: 13, color: latestCfg.color + "cc", marginTop: 1 }}>
                        {latestCfg.tagline}
                      </Text>
                      {latestAssessment.relationshipType ? (
                        <View
                          style={{
                            marginTop: 8,
                            backgroundColor: "rgba(79,142,247,0.15)",
                            borderRadius: 10,
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                            alignSelf: "flex-start",
                          }}
                        >
                          <Text style={{ fontSize: 11, color: PRIMARY }}>
                            {RELATIONSHIP_TYPE_ICONS[latestAssessment.relationshipType]}{" "}
                            {RELATIONSHIP_TYPE_LABELS[latestAssessment.relationshipType]}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <ChevronRight size={18} color={TEXT_SECONDARY} />
                  </LinearGradient>
                </Pressable>
              </View>
            ) : null}

            {/* My Assessments summary row */}
            {(completedAssessments.length > 0 || true) ? (
              <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: "700",
                    color: TEXT_SECONDARY,
                    letterSpacing: 0.8,
                    textTransform: "uppercase",
                    marginBottom: 12,
                    paddingHorizontal: 2,
                  }}
                >
                  My Assessments
                </Text>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  {RELATIONSHIP_TYPES.map((relType) => {
                    const hasAssessment = completedAssessments.some(
                      (a) => a.relationshipType === relType
                    );
                    return (
                      <Pressable
                        key={relType}
                        testID={`assessment-type-indicator-${relType}`}
                        onPress={() => {
                          if (!hasAssessment) {
                            router.push("/attachment-flow/new-assessment" as any);
                          }
                        }}
                        style={{ flex: 1, alignItems: "center", gap: 6 }}
                      >
                        <View
                          style={{
                            width: 52,
                            height: 52,
                            borderRadius: 26,
                            backgroundColor: hasAssessment
                              ? "rgba(79,142,247,0.15)"
                              : "rgba(138,155,191,0.07)",
                            borderWidth: 1.5,
                            borderColor: hasAssessment
                              ? "rgba(79,142,247,0.4)"
                              : "rgba(138,155,191,0.15)",
                            alignItems: "center",
                            justifyContent: "center",
                            opacity: hasAssessment ? 1 : 0.45,
                          }}
                        >
                          <Text style={{ fontSize: 22 }}>{RELATIONSHIP_TYPE_ICONS[relType]}</Text>
                          {!hasAssessment ? (
                            <View
                              style={{
                                position: "absolute",
                                bottom: -2,
                                right: -2,
                                width: 16,
                                height: 16,
                                borderRadius: 8,
                                backgroundColor: CARD_BG,
                                borderWidth: 1,
                                borderColor: BORDER,
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <Text style={{ fontSize: 9, color: TEXT_SECONDARY, fontWeight: "700" }}>+</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text
                          style={{
                            fontSize: 9,
                            color: hasAssessment ? PRIMARY : TEXT_SECONDARY,
                            fontWeight: "600",
                            textAlign: "center",
                            opacity: hasAssessment ? 1 : 0.5,
                          }}
                          numberOfLines={2}
                        >
                          {RELATIONSHIP_TYPE_LABELS[relType]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* Style info cards (when no result yet) */}
            {!latestAssessment && activeAssessments.length === 0 ? (
              <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
                <Text
                  style={{
                    fontSize: 14,
                    color: TEXT_SECONDARY,
                    lineHeight: 21,
                    marginBottom: 16,
                  }}
                >
                  Discover which attachment pattern shapes how you love, connect, and relate to others.
                </Text>
                {/* Style preview cards */}
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                  {STYLE_ORDER.map((style) => {
                    const cfg = STYLE_CONFIG[style];
                    const isExpanded = expandedStyle === style;
                    return (
                      <Pressable
                        key={style}
                        onPress={() => setExpandedStyle(isExpanded ? null : style)}
                        style={{
                          flex: 1,
                          minWidth: "45%",
                          backgroundColor: isExpanded ? cfg.color + "20" : cfg.bg,
                          borderRadius: 14,
                          padding: 14,
                          borderWidth: 1,
                          borderColor: isExpanded ? cfg.color + "60" : cfg.color + "30",
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        <View
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: 18,
                            backgroundColor: cfg.bg,
                            borderWidth: 1.5,
                            borderColor: cfg.color + "60",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <View
                            style={{
                              width: 16,
                              height: 16,
                              borderRadius: 8,
                              backgroundColor: cfg.color,
                              opacity: 0.85,
                            }}
                          />
                        </View>
                        <Text style={{ fontSize: 13, fontWeight: "700", color: cfg.color }}>
                          {cfg.label}
                        </Text>
                        <Text
                          style={{
                            fontSize: 10,
                            color: TEXT_SECONDARY,
                            textAlign: "center",
                          }}
                        >
                          {cfg.tagline}
                        </Text>
                        {isExpanded ? (
                          <Text
                            style={{
                              fontSize: 11,
                              color: TEXT_SECONDARY,
                              textAlign: "center",
                              lineHeight: 16,
                              marginTop: 2,
                            }}
                          >
                            {cfg.definition}
                          </Text>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* In progress section */}
            {activeAssessments.length > 0 ? (
              <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: "700",
                    color: ACCENT_AMBER,
                    letterSpacing: 0.8,
                    textTransform: "uppercase",
                    marginBottom: 10,
                    paddingHorizontal: 2,
                  }}
                >
                  In Progress
                </Text>
                <View
                  style={{
                    backgroundColor: CARD_BG,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: ACCENT_AMBER + "30",
                    overflow: "hidden",
                  }}
                >
                  {activeAssessments.map((assessment, index) => (
                    <React.Fragment key={assessment.id}>
                      <InProgressRow assessment={assessment} />
                      {index < activeAssessments.length - 1 ? (
                        <View
                          style={{
                            height: StyleSheet.hairlineWidth,
                            backgroundColor: BORDER,
                            marginLeft: 66,
                          }}
                        />
                      ) : null}
                    </React.Fragment>
                  ))}
                </View>
              </View>
            ) : null}

            {/* Past results */}
            {pastAssessments.length > 0 ? (
              <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: "700",
                    color: TEXT_SECONDARY,
                    letterSpacing: 0.8,
                    textTransform: "uppercase",
                    marginBottom: 10,
                    paddingHorizontal: 2,
                  }}
                >
                  Past Results
                </Text>
                <View
                  style={{
                    backgroundColor: CARD_BG,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: BORDER,
                    overflow: "hidden",
                  }}
                >
                  {pastAssessments.map((assessment, index) => (
                    <ResultRow
                      key={assessment.id}
                      assessment={assessment}
                      isLast={index === pastAssessments.length - 1}
                    />
                  ))}
                </View>
              </View>
            ) : null}

            {/* Community insights */}
            {(sharedProfiles?.length ?? 0) > 0 ? (
              <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 10,
                  }}
                >
                  <Users size={13} color={TEXT_SECONDARY} />
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "700",
                      color: TEXT_SECONDARY,
                      letterSpacing: 0.8,
                      textTransform: "uppercase",
                    }}
                  >
                    Community Insights
                  </Text>
                </View>
                <View
                  style={{
                    backgroundColor: CARD_BG,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: BORDER,
                    overflow: "hidden",
                  }}
                >
                  {(sharedProfiles ?? []).slice(0, 4).map((profile, index) => {
                    const cfg = STYLE_CONFIG[profile.attachmentStyle];
                    if (!cfg) return null;
                    const initials = (profile.userName ?? "?")
                      .split(" ")
                      .map((n: string) => n[0])
                      .join("")
                      .toUpperCase()
                      .slice(0, 2) || "?";
                    return (
                      <React.Fragment key={profile.id}>
                        <View
                          style={{
                            paddingHorizontal: 16,
                            paddingVertical: 12,
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 12,
                          }}
                        >
                          <View
                            style={{
                              width: 38,
                              height: 38,
                              borderRadius: 19,
                              backgroundColor: cfg.color + "25",
                              borderWidth: 1.5,
                              borderColor: cfg.color + "50",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                            }}
                          >
                            <Text style={{ fontSize: 13, fontWeight: "700", color: cfg.color }}>
                              {initials}
                            </Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text
                              style={{ fontSize: 14, fontWeight: "600", color: TEXT_PRIMARY }}
                            >
                              {profile.userName}
                            </Text>
                            <Text
                              style={{ fontSize: 11, color: TEXT_SECONDARY, marginTop: 1 }}
                              numberOfLines={1}
                            >
                              {profile.summary}
                            </Text>
                          </View>
                          <View
                            style={{
                              backgroundColor: cfg.bg,
                              borderRadius: 6,
                              paddingHorizontal: 8,
                              paddingVertical: 3,
                              borderWidth: 1,
                              borderColor: cfg.color + "40",
                            }}
                          >
                            <Text style={{ fontSize: 11, fontWeight: "700", color: cfg.color }}>
                              {cfg.label}
                            </Text>
                          </View>
                        </View>
                        {index < (sharedProfiles?.slice(0, 4).length ?? 0) - 1 ? (
                          <View
                            style={{
                              height: StyleSheet.hairlineWidth,
                              backgroundColor: BORDER,
                              marginLeft: 66,
                            }}
                          />
                        ) : null}
                      </React.Fragment>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      {/* Fixed CTA button */}
      <View
        style={{
          position: "absolute",
          bottom: insets.bottom + 58,
          left: 20,
          right: 20,
        }}
      >
        <Pressable
          testID="start-assessment-button"
          onPress={() => router.push("/attachment-flow/new-assessment" as any)}
          style={{ borderRadius: 50, overflow: "hidden" }}
        >
          <LinearGradient
            colors={["#FF6B9D", "#FF8C61"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{
              paddingVertical: 16,
              alignItems: "center",
              flexDirection: "row",
              justifyContent: "center",
              gap: 10,
            }}
          >
            <Sparkles size={18} color="white" />
            <Text style={{ color: "white", fontSize: 16, fontWeight: "700", letterSpacing: 0.2 }}>
              {latestAssessment ? "Start New Assessment" : "Start Assessment"}
            </Text>
          </LinearGradient>
        </Pressable>
      </View>
    </View>
  );
}
