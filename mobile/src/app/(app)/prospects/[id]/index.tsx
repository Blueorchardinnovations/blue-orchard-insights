import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  ActivityIndicator,
  TextInput,
  Modal,
  FlatList,
  Dimensions,
  Animated,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/api";
import type {
  Prospect,
  ProspectAssessment,
  ProspectAnalysis,
  ProspectCompatibility,
  CompatibilityRating,
  AttachmentStyleKey,
  ProspectSessionSummary,
} from "@/types/prospect";
import type { AppSession } from "@/types/session";
import {
  ChevronLeft,
  Pencil,
  Zap,
  RotateCcw,
  Link2,
  Link2Off,
  CalendarDays,
  X,
  CheckCircle2,
  AlertTriangle,
  Brain,
  MessageCircle,
  ShieldCheck,
  ShieldAlert,
  TrendingUp,
  Eye,
  EyeOff,
} from "lucide-react-native";

const NAVY = "#0A0F1E";
const CARD_BG = "#131929";
const PRIMARY = "#4F8EF7";
const TEXT_PRIMARY = "#F0F4FF";
const TEXT_SECONDARY = "#8A9BBF";
const BORDER = "rgba(255,255,255,0.08)";
const ACCENT_GREEN = "#52D9A0";
const ACCENT_AMBER = "#F5C842";
const DANGER = "#FF6B6B";

const STYLE_CONFIG: Record<AttachmentStyleKey, { label: string; color: string; bg: string; gradient: [string, string] }> = {
  secure: {
    label: "Secure",
    color: ACCENT_GREEN,
    bg: "rgba(82,217,160,0.12)",
    gradient: ["#1a3d30", "#112d23"],
  },
  anxious: {
    label: "Anxious",
    color: ACCENT_AMBER,
    bg: "rgba(245,200,66,0.12)",
    gradient: ["#3d3010", "#2d2208"],
  },
  avoidant: {
    label: "Avoidant",
    color: PRIMARY,
    bg: "rgba(79,142,247,0.12)",
    gradient: ["#1a2d4a", "#111e33"],
  },
  disorganized: {
    label: "Disorganized",
    color: "#C084FC",
    bg: "rgba(192,132,252,0.12)",
    gradient: ["#2d1a3d", "#1f1028"],
  },
};

// The 20 standard attachment questions used for assessment
const STANDARD_QUESTIONS: string[] = [
  "How do they respond when you need emotional support?",
  "Do they reach out proactively between dates, or wait for you?",
  "How do they handle disagreements or conflict?",
  "Do they follow through on plans and commitments?",
  "How do they talk about their past relationships?",
  "Do they express emotions openly or keep things surface-level?",
  "How comfortable are they with vulnerability?",
  "Do they give you space when needed, or does distance seem to make them anxious?",
  "How do they respond when you set a boundary?",
  "Do they seem comfortable with the pace of getting to know each other?",
  "How do they handle stress or difficult life events?",
  "Do they introduce you to people in their life (friends, family)?",
  "How do they express care or affection?",
  "Do they ask questions about your life, goals, and feelings?",
  "How do they respond if you're unavailable or cancel plans?",
  "Do they take responsibility when something goes wrong between you two?",
  "Do they express a desire for something long-term, or keep things vague?",
  "How do they respond to good news you share?",
  "Are they consistent in their mood and behavior toward you?",
  "Do they make you feel safe being yourself around them?",
];

function formatDate(dateStr: string): string {
  try {
    const [year, month, day] = dateStr.split("T")[0].split("-").map(Number);
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${months[(month ?? 1) - 1]} ${day ?? ""}, ${year ?? ""}`;
  } catch {
    return dateStr;
  }
}

function SectionHeader({
  title,
  accentColor = PRIMARY,
  subtitle,
}: {
  title: string;
  accentColor?: string;
  subtitle?: string;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        marginBottom: 14,
      }}
    >
      <View
        style={{
          width: 4,
          height: subtitle ? 32 : 20,
          borderRadius: 2,
          backgroundColor: accentColor,
        }}
      />
      <View>
        <Text
          style={{ fontSize: 16, fontWeight: "700", color: TEXT_PRIMARY }}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text style={{ fontSize: 12, color: TEXT_SECONDARY, marginTop: 1 }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function AssessmentSection({
  prospect,
  onAssessmentStarted,
}: {
  prospect: Prospect;
  onAssessmentStarted: () => void;
}) {
  const queryClient = useQueryClient();
  const prospectId = prospect.id;
  const latestAssessment: ProspectAssessment | null = prospect.assessments?.[0] ?? null;

  const hasSessionsWithTranscripts = prospect.sessions?.some(
    (s) => s.transcript?.transcriptText
  );

  const runAssessmentMutation = useMutation({
    mutationFn: () => api.post(`/api/prospects/${prospectId}/assess`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["prospect", prospectId] });
      onAssessmentStarted();
    },
  });

  let analysisData: ProspectAnalysis | null = null;
  if (latestAssessment?.status === "DONE" && latestAssessment.analysisJson) {
    try {
      analysisData = JSON.parse(latestAssessment.analysisJson) as ProspectAnalysis;
    } catch {
      analysisData = null;
    }
  }

  const styleInfo =
    latestAssessment?.attachmentStyle
      ? STYLE_CONFIG[latestAssessment.attachmentStyle]
      : null;

  // No assessment yet
  if (!latestAssessment) {
    return (
      <View style={{ marginBottom: 28 }}>
        <SectionHeader title="Assessment" accentColor={PRIMARY} />
        <View
          style={{
            backgroundColor: CARD_BG,
            borderRadius: 20,
            padding: 20,
            borderWidth: 1,
            borderColor: BORDER,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              marginBottom: 16,
            }}
          >
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 13,
                backgroundColor: "rgba(79,142,247,0.12)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Brain size={22} color={PRIMARY} />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: "700",
                  color: TEXT_PRIMARY,
                  marginBottom: 2,
                }}
              >
                No assessment yet
              </Text>
              <Text style={{ fontSize: 13, color: TEXT_SECONDARY }}>
                {hasSessionsWithTranscripts
                  ? "Ready to analyze linked sessions"
                  : "Link sessions with transcripts first"}
              </Text>
            </View>
          </View>

          {hasSessionsWithTranscripts ? (
            <Pressable
              testID="run-assessment-button"
              onPress={() => runAssessmentMutation.mutate()}
              disabled={runAssessmentMutation.isPending}
              style={{
                borderRadius: 50,
                overflow: "hidden",
                opacity: runAssessmentMutation.isPending ? 0.7 : 1,
              }}
            >
              <LinearGradient
                colors={["#5B9BFF", "#4F8EF7", "#3D7BE8"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{
                  paddingVertical: 14,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                }}
              >
                {runAssessmentMutation.isPending ? (
                  <ActivityIndicator color="white" size="small" />
                ) : (
                  <Zap size={18} color="white" fill="white" />
                )}
                <Text style={{ color: "white", fontWeight: "700", fontSize: 15 }}>
                  {runAssessmentMutation.isPending ? "Starting..." : "Run Assessment"}
                </Text>
              </LinearGradient>
            </Pressable>
          ) : (
            <View
              style={{
                backgroundColor: "rgba(245,200,66,0.08)",
                borderRadius: 12,
                padding: 12,
                borderWidth: 1,
                borderColor: "rgba(245,200,66,0.2)",
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
              }}
            >
              <AlertTriangle size={15} color={ACCENT_AMBER} />
              <Text style={{ fontSize: 13, color: ACCENT_AMBER, flex: 1 }}>
                Link sessions with transcripts to enable assessment
              </Text>
            </View>
          )}
        </View>
      </View>
    );
  }

  // ANALYZING state
  if (latestAssessment.status === "ANALYZING" || latestAssessment.status === "PENDING") {
    return (
      <View style={{ marginBottom: 28 }}>
        <SectionHeader title="Assessment" accentColor={PRIMARY} />
        <View
          style={{
            backgroundColor: CARD_BG,
            borderRadius: 20,
            padding: 24,
            borderWidth: 1,
            borderColor: "rgba(79,142,247,0.2)",
            alignItems: "center",
          }}
        >
          <ActivityIndicator color={PRIMARY} size="large" style={{ marginBottom: 16 }} testID="assessment-loading" />
          <Text
            style={{
              fontSize: 16,
              fontWeight: "700",
              color: TEXT_PRIMARY,
              marginBottom: 6,
            }}
          >
            Analyzing...
          </Text>
          <Text style={{ fontSize: 13, color: TEXT_SECONDARY, textAlign: "center" }}>
            Processing conversation signals to determine attachment style
          </Text>
        </View>
      </View>
    );
  }

  // ERROR state
  if (latestAssessment.status === "ERROR") {
    return (
      <View style={{ marginBottom: 28 }}>
        <SectionHeader title="Assessment" accentColor={DANGER} />
        <View
          style={{
            backgroundColor: "rgba(255,107,107,0.08)",
            borderRadius: 20,
            padding: 20,
            borderWidth: 1,
            borderColor: "rgba(255,107,107,0.2)",
          }}
        >
          <Text
            style={{
              fontSize: 15,
              fontWeight: "700",
              color: DANGER,
              marginBottom: 8,
            }}
          >
            Assessment Failed
          </Text>
          <Text
            style={{
              fontSize: 14,
              color: TEXT_SECONDARY,
              lineHeight: 20,
              marginBottom: 16,
            }}
          >
            Something went wrong. Try running the assessment again.
          </Text>
          <Pressable
            testID="retry-assessment-button"
            onPress={() => runAssessmentMutation.mutate()}
            disabled={runAssessmentMutation.isPending}
            style={{ borderRadius: 50, overflow: "hidden", alignSelf: "flex-start" }}
          >
            <LinearGradient
              colors={["#FF8A8A", "#FF6B6B"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{
                paddingVertical: 12,
                paddingHorizontal: 22,
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
              }}
            >
              <RotateCcw size={14} color="white" />
              <Text style={{ color: "white", fontWeight: "700", fontSize: 14 }}>
                Retry Assessment
              </Text>
            </LinearGradient>
          </Pressable>
        </View>
      </View>
    );
  }

  // DONE state
  if (latestAssessment.status === "DONE" && styleInfo && analysisData) {
    return (
      <View style={{ marginBottom: 28 }}>
        <SectionHeader
          title="Assessment"
          accentColor={styleInfo.color}
          subtitle="Latest attachment analysis"
        />
        <View style={{ borderRadius: 20, overflow: "hidden" }}>
          <LinearGradient
            colors={styleInfo.gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              padding: 20,
              borderWidth: 1,
              borderColor: `${styleInfo.color}33`,
              borderRadius: 20,
            }}
          >
            {/* Style badge + certainty */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 16,
              }}
            >
              <View
                style={{
                  backgroundColor: styleInfo.bg,
                  borderRadius: 12,
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <View
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: styleInfo.color,
                  }}
                />
                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: "800",
                    color: styleInfo.color,
                    letterSpacing: -0.2,
                  }}
                >
                  {styleInfo.label}
                </Text>
              </View>

              <View style={{ alignItems: "flex-end" }}>
                <Text
                  style={{
                    fontSize: 26,
                    fontWeight: "800",
                    color: styleInfo.color,
                    letterSpacing: -1,
                  }}
                >
                  {latestAssessment.certaintyPct ?? 0}%
                </Text>
                <Text style={{ fontSize: 11, color: TEXT_SECONDARY }}>certainty</Text>
              </View>
            </View>

            {/* Summary */}
            <Text
              style={{
                fontSize: 14,
                color: TEXT_SECONDARY,
                lineHeight: 21,
                marginBottom: 16,
              }}
            >
              {analysisData.summary}
            </Text>

            {/* Key signals */}
            {analysisData.key_signals?.length > 0 ? (
              <View
                style={{
                  backgroundColor: "rgba(0,0,0,0.2)",
                  borderRadius: 14,
                  padding: 14,
                  marginBottom: 16,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "700",
                    color: TEXT_SECONDARY,
                    letterSpacing: 0.8,
                    textTransform: "uppercase",
                    marginBottom: 10,
                  }}
                >
                  Key Signals
                </Text>
                {analysisData.key_signals.map((signal, i) => (
                  <View
                    key={i}
                    style={{
                      flexDirection: "row",
                      alignItems: "flex-start",
                      gap: 8,
                      marginBottom: i < analysisData.key_signals.length - 1 ? 8 : 0,
                    }}
                  >
                    <View
                      style={{
                        width: 5,
                        height: 5,
                        borderRadius: 2.5,
                        backgroundColor: styleInfo.color,
                        marginTop: 7,
                        flexShrink: 0,
                      }}
                    />
                    <Text
                      style={{
                        fontSize: 13,
                        color: TEXT_PRIMARY,
                        lineHeight: 19,
                        flex: 1,
                      }}
                    >
                      {signal}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {/* Affirmation */}
            {analysisData.affirmation ? (
              <View
                style={{
                  backgroundColor: "rgba(0,0,0,0.15)",
                  borderRadius: 12,
                  padding: 12,
                  marginBottom: 16,
                  borderLeftWidth: 3,
                  borderLeftColor: styleInfo.color,
                }}
              >
                <Text
                  style={{ fontSize: 13, color: TEXT_PRIMARY, fontStyle: "italic", lineHeight: 19 }}
                >
                  "{analysisData.affirmation}"
                </Text>
              </View>
            ) : null}

            {/* Re-run button */}
            <Pressable
              testID="rerun-assessment-button"
              onPress={() => runAssessmentMutation.mutate()}
              disabled={runAssessmentMutation.isPending || !hasSessionsWithTranscripts}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                backgroundColor: "rgba(255,255,255,0.07)",
                borderRadius: 50,
                paddingVertical: 10,
                opacity: runAssessmentMutation.isPending || !hasSessionsWithTranscripts ? 0.5 : 1,
              }}
            >
              {runAssessmentMutation.isPending ? (
                <ActivityIndicator size="small" color={TEXT_SECONDARY} />
              ) : (
                <RotateCcw size={13} color={TEXT_SECONDARY} />
              )}
              <Text style={{ fontSize: 13, color: TEXT_SECONDARY, fontWeight: "600" }}>
                {runAssessmentMutation.isPending ? "Starting..." : "Re-run Assessment"}
              </Text>
            </Pressable>
          </LinearGradient>
        </View>
      </View>
    );
  }

  return null;
}

const COMPAT_CONFIG: Record<CompatibilityRating, {
  label: string;
  color: string;
  bg: string;
  borderColor: string;
  gradient: [string, string, string];
  icon: typeof ShieldCheck;
}> = {
  high: {
    label: "High Compatibility",
    color: ACCENT_GREEN,
    bg: "rgba(82,217,160,0.1)",
    borderColor: "rgba(82,217,160,0.25)",
    gradient: ["#0f2d22", "#0a1e17", "#081510"],
    icon: ShieldCheck,
  },
  moderate: {
    label: "Moderate Compatibility",
    color: PRIMARY,
    bg: "rgba(79,142,247,0.1)",
    borderColor: "rgba(79,142,247,0.25)",
    gradient: ["#0e1e38", "#0a1528", "#081018"],
    icon: TrendingUp,
  },
  cautious: {
    label: "Proceed with Care",
    color: ACCENT_AMBER,
    bg: "rgba(245,200,66,0.1)",
    borderColor: "rgba(245,200,66,0.25)",
    gradient: ["#2a2108", "#1e1806", "#141104"],
    icon: Eye,
  },
  challenging: {
    label: "Challenging Dynamic",
    color: DANGER,
    bg: "rgba(255,107,107,0.1)",
    borderColor: "rgba(255,107,107,0.25)",
    gradient: ["#2a0f0f", "#1e0a0a", "#140606"],
    icon: ShieldAlert,
  },
};

function CompatibilitySection({
  compatibility,
}: {
  compatibility: ProspectCompatibility;
}) {
  const cfg = COMPAT_CONFIG[compatibility.rating] ?? COMPAT_CONFIG.moderate;
  const IconComponent = cfg.icon;

  return (
    <View style={{ marginBottom: 28 }}>
      <SectionHeader
        title="Compatibility"
        accentColor={cfg.color}
        subtitle="Based on observed attachment patterns"
      />

      <View style={{ borderRadius: 20, overflow: "hidden", borderWidth: 1, borderColor: cfg.borderColor }}>
        <LinearGradient
          colors={cfg.gradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ padding: 20 }}
        >
          {/* Rating badge + score */}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
            <View style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              backgroundColor: cfg.bg,
              borderRadius: 12,
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderWidth: 1,
              borderColor: cfg.borderColor,
            }}>
              <IconComponent size={16} color={cfg.color} />
              <Text style={{ fontSize: 14, fontWeight: "800", color: cfg.color, letterSpacing: -0.2 }}>
                {cfg.label}
              </Text>
            </View>

            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ fontSize: 28, fontWeight: "800", color: cfg.color, letterSpacing: -1 }}>
                {compatibility.score}
              </Text>
              <Text style={{ fontSize: 11, color: TEXT_SECONDARY }}>/ 100</Text>
            </View>
          </View>

          {/* Score bar */}
          <View style={{
            height: 6,
            backgroundColor: "rgba(255,255,255,0.07)",
            borderRadius: 3,
            marginBottom: 16,
            overflow: "hidden",
          }}>
            <View style={{
              height: 6,
              width: `${Math.min(100, Math.max(0, compatibility.score))}%`,
              backgroundColor: cfg.color,
              borderRadius: 3,
            }} />
          </View>

          {/* Summary */}
          <Text style={{ fontSize: 14, color: TEXT_SECONDARY, lineHeight: 21, marginBottom: 16 }}>
            {compatibility.summary}
          </Text>

          {/* Green flags */}
          {compatibility.green_flags?.length > 0 ? (
            <View style={{
              backgroundColor: "rgba(0,0,0,0.2)",
              borderRadius: 14,
              padding: 14,
              marginBottom: 12,
            }}>
              <Text style={{
                fontSize: 11,
                fontWeight: "700",
                color: ACCENT_GREEN,
                letterSpacing: 0.8,
                textTransform: "uppercase",
                marginBottom: 10,
              }}>
                Green Flags
              </Text>
              {compatibility.green_flags.map((flag, i) => (
                <View key={i} style={{
                  flexDirection: "row",
                  alignItems: "flex-start",
                  gap: 8,
                  marginBottom: i < compatibility.green_flags.length - 1 ? 7 : 0,
                }}>
                  <View style={{
                    width: 16,
                    height: 16,
                    borderRadius: 8,
                    backgroundColor: "rgba(82,217,160,0.2)",
                    alignItems: "center",
                    justifyContent: "center",
                    marginTop: 1,
                    flexShrink: 0,
                  }}>
                    <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: ACCENT_GREEN }} />
                  </View>
                  <Text style={{ fontSize: 13, color: TEXT_PRIMARY, lineHeight: 20, flex: 1 }}>
                    {flag}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {/* Cautions */}
          {compatibility.cautions?.length > 0 ? (
            <View style={{
              backgroundColor: "rgba(0,0,0,0.2)",
              borderRadius: 14,
              padding: 14,
              marginBottom: 12,
              borderLeftWidth: 3,
              borderLeftColor: ACCENT_AMBER,
            }}>
              <Text style={{
                fontSize: 11,
                fontWeight: "700",
                color: ACCENT_AMBER,
                letterSpacing: 0.8,
                textTransform: "uppercase",
                marginBottom: 10,
              }}>
                Be Mindful Of
              </Text>
              {compatibility.cautions.map((caution, i) => (
                <View key={i} style={{
                  flexDirection: "row",
                  alignItems: "flex-start",
                  gap: 8,
                  marginBottom: i < compatibility.cautions.length - 1 ? 7 : 0,
                }}>
                  <AlertTriangle size={13} color={ACCENT_AMBER} style={{ marginTop: 3, flexShrink: 0 }} />
                  <Text style={{ fontSize: 13, color: TEXT_PRIMARY, lineHeight: 20, flex: 1 }}>
                    {caution}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {/* Advice */}
          {compatibility.advice ? (
            <View style={{
              backgroundColor: "rgba(255,255,255,0.05)",
              borderRadius: 12,
              padding: 12,
              borderLeftWidth: 3,
              borderLeftColor: cfg.color,
            }}>
              <Text style={{ fontSize: 13, color: TEXT_PRIMARY, fontStyle: "italic", lineHeight: 19 }}>
                {compatibility.advice}
              </Text>
            </View>
          ) : null}
        </LinearGradient>
      </View>
    </View>
  );
}

function UnansweredQuestionsSection({  assessment,
}: {
  assessment: ProspectAssessment | null;
}) {
  let unansweredQuestions: string[] = [];
  let isDone = false;

  if (!assessment) {
    // No assessment — show all standard questions
    unansweredQuestions = STANDARD_QUESTIONS;
    isDone = false;
  } else if (assessment.status === "DONE") {
    isDone = true;
    if (assessment.unansweredJson) {
      try {
        const parsed = JSON.parse(assessment.unansweredJson) as number[];
        unansweredQuestions = parsed
          .map((idx) => STANDARD_QUESTIONS[idx])
          .filter((q): q is string => Boolean(q));
      } catch {
        unansweredQuestions = [];
      }
    }
  } else {
    return null;
  }

  if (isDone && unansweredQuestions.length === 0) {
    return (
      <View style={{ marginBottom: 28 }}>
        <SectionHeader
          title="Questions"
          accentColor={ACCENT_GREEN}
          subtitle="All signals covered"
        />
        <View
          style={{
            backgroundColor: "rgba(82,217,160,0.08)",
            borderRadius: 20,
            padding: 20,
            borderWidth: 1,
            borderColor: "rgba(82,217,160,0.2)",
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
          }}
        >
          <CheckCircle2 size={24} color={ACCENT_GREEN} />
          <View>
            <Text
              style={{
                fontSize: 15,
                fontWeight: "700",
                color: ACCENT_GREEN,
                marginBottom: 2,
              }}
            >
              Great coverage!
            </Text>
            <Text style={{ fontSize: 13, color: TEXT_SECONDARY }}>
              The assessment has good data across all signal areas.
            </Text>
          </View>
        </View>
      </View>
    );
  }

  const sectionTitle = isDone
    ? "Questions to Ask"
    : "Questions to Explore";
  const sectionSubtitle = isDone
    ? `${unansweredQuestions.length} area${unansweredQuestions.length !== 1 ? "s" : ""} to improve accuracy`
    : "Explore these to build a full picture";

  return (
    <View style={{ marginBottom: 28 }}>
      <SectionHeader
        title={sectionTitle}
        accentColor={ACCENT_AMBER}
        subtitle={sectionSubtitle}
      />

      {isDone ? (
        <View
          style={{
            backgroundColor: "rgba(245,200,66,0.07)",
            borderRadius: 14,
            padding: 12,
            marginBottom: 12,
            borderWidth: 1,
            borderColor: "rgba(245,200,66,0.2)",
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
          }}
        >
          <AlertTriangle size={14} color={ACCENT_AMBER} />
          <Text style={{ fontSize: 13, color: ACCENT_AMBER, flex: 1 }}>
            These areas had insufficient data. Gather more info and re-run.
          </Text>
        </View>
      ) : null}

      {unansweredQuestions.map((question, i) => (
        <View
          key={i}
          style={{
            backgroundColor: CARD_BG,
            borderRadius: 14,
            padding: 14,
            borderWidth: 1,
            borderColor: isDone ? "rgba(245,200,66,0.15)" : BORDER,
            marginBottom: 8,
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 12,
          }}
        >
          <View
            style={{
              width: 26,
              height: 26,
              borderRadius: 8,
              backgroundColor: isDone
                ? "rgba(245,200,66,0.12)"
                : "rgba(79,142,247,0.1)",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: "700",
                color: isDone ? ACCENT_AMBER : PRIMARY,
              }}
            >
              {i + 1}
            </Text>
          </View>
          <Text
            style={{
              fontSize: 14,
              color: TEXT_PRIMARY,
              lineHeight: 20,
              flex: 1,
              paddingTop: 3,
            }}
          >
            {question}
          </Text>
        </View>
      ))}
    </View>
  );
}

function LinkedSessionsSection({
  prospect,
  onSessionLinked,
}: {
  prospect: Prospect;
  onSessionLinked: () => void;
}) {
  const [showLinkModal, setShowLinkModal] = useState<boolean>(false);
  const queryClient = useQueryClient();
  const prospectId = prospect.id;
  const linkedIds = new Set(prospect.sessions?.map((s) => s.id) ?? []);

  const { data: allSessions, isLoading: loadingAll } = useQuery({
    queryKey: ["sessions"],
    queryFn: () => api.get<AppSession[]>("/api/sessions"),
    enabled: showLinkModal,
  });

  const availableSessions = (allSessions ?? []).filter((s) => !linkedIds.has(s.id));

  const linkMutation = useMutation({
    mutationFn: (sessionId: string) =>
      api.patch(`/api/prospects/${prospectId}/link-session`, { sessionId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["prospect", prospectId] });
      onSessionLinked();
      setShowLinkModal(false);
    },
  });

  const unlinkMutation = useMutation({
    mutationFn: (sessionId: string) =>
      api.patch(`/api/prospects/${prospectId}/unlink-session`, { sessionId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["prospect", prospectId] });
    },
  });

  const handleUnlink = (session: ProspectSessionSummary) => {
    Alert.alert(
      "Unlink Session",
      `Remove "${session.title}" from this profile?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Unlink",
          style: "destructive",
          onPress: () => unlinkMutation.mutate(session.id),
        },
      ]
    );
  };

  const sessions = prospect.sessions ?? [];

  return (
    <View style={{ marginBottom: 28 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 14,
        }}
      >
        <SectionHeader
          title={`Sessions (${sessions.length})`}
          accentColor={PRIMARY}
        />
        <Pressable
          testID="link-session-button"
          onPress={() => setShowLinkModal(true)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            backgroundColor: "rgba(79,142,247,0.1)",
            borderRadius: 10,
            paddingHorizontal: 12,
            paddingVertical: 7,
            borderWidth: 1,
            borderColor: "rgba(79,142,247,0.25)",
          }}
        >
          <Link2 size={13} color={PRIMARY} />
          <Text style={{ fontSize: 13, color: PRIMARY, fontWeight: "600" }}>
            Link
          </Text>
        </Pressable>
      </View>

      {sessions.length === 0 ? (
        <View
          style={{
            backgroundColor: CARD_BG,
            borderRadius: 16,
            padding: 20,
            borderWidth: 1,
            borderColor: BORDER,
            alignItems: "center",
          }}
        >
          <MessageCircle size={28} color={TEXT_SECONDARY} style={{ marginBottom: 8 }} />
          <Text style={{ fontSize: 14, color: TEXT_SECONDARY, textAlign: "center" }}>
            No sessions linked yet.{"\n"}Link a session to enable assessment.
          </Text>
        </View>
      ) : (
        sessions.map((session) => (
          <View
            key={session.id}
            style={{
              backgroundColor: CARD_BG,
              borderRadius: 16,
              padding: 16,
              borderWidth: 1,
              borderColor: BORDER,
              marginBottom: 8,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
            }}
          >
            <Pressable
              style={{ flex: 1 }}
              onPress={() =>
                router.push({
                  pathname: "/(app)/session/[id]" as any,
                  params: { id: session.id },
                })
              }
            >
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: "700",
                  color: TEXT_PRIMARY,
                  marginBottom: 4,
                }}
                numberOfLines={2}
              >
                {session.title}
              </Text>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  <CalendarDays size={11} color={TEXT_SECONDARY} />
                  <Text style={{ fontSize: 12, color: TEXT_SECONDARY }}>
                    {formatDate(session.sessionDate)}
                  </Text>
                </View>
                {session.transcript ? (
                  <View
                    style={{
                      backgroundColor: "rgba(82,217,160,0.1)",
                      borderRadius: 6,
                      paddingHorizontal: 7,
                      paddingVertical: 2,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 10,
                        color: ACCENT_GREEN,
                        fontWeight: "600",
                      }}
                    >
                      Transcript
                    </Text>
                  </View>
                ) : null}
              </View>
            </Pressable>

            <Pressable
              testID={`unlink-session-${session.id}`}
              onPress={() => handleUnlink(session)}
              style={{
                width: 32,
                height: 32,
                borderRadius: 9,
                backgroundColor: "rgba(255,107,107,0.08)",
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 1,
                borderColor: "rgba(255,107,107,0.2)",
              }}
            >
              {unlinkMutation.isPending ? (
                <ActivityIndicator size="small" color={DANGER} />
              ) : (
                <Link2Off size={14} color={DANGER} />
              )}
            </Pressable>
          </View>
        ))
      )}

      {/* Link Session Modal */}
      <Modal
        visible={showLinkModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowLinkModal(false)}
      >
        <LinearGradient colors={[NAVY, "#0D1526"]} style={{ flex: 1 }}>
          <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
            {/* Modal header */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingHorizontal: 20,
                paddingTop: 16,
                paddingBottom: 20,
              }}
            >
              <Text
                style={{
                  fontSize: 20,
                  fontWeight: "800",
                  color: TEXT_PRIMARY,
                  letterSpacing: -0.4,
                }}
              >
                Link a Session
              </Text>
              <Pressable
                testID="close-link-modal-button"
                onPress={() => setShowLinkModal(false)}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  backgroundColor: "rgba(255,255,255,0.06)",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <X size={18} color={TEXT_SECONDARY} />
              </Pressable>
            </View>

            {loadingAll ? (
              <View
                style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
              >
                <ActivityIndicator color={PRIMARY} size="large" />
              </View>
            ) : availableSessions.length === 0 ? (
              <View
                style={{
                  flex: 1,
                  alignItems: "center",
                  justifyContent: "center",
                  paddingHorizontal: 40,
                }}
              >
                <Text
                  style={{
                    fontSize: 16,
                    color: TEXT_SECONDARY,
                    textAlign: "center",
                    lineHeight: 24,
                  }}
                >
                  All sessions are already linked, or you don't have any sessions yet.
                </Text>
              </View>
            ) : (
              <FlatList
                data={availableSessions}
                keyExtractor={(item) => item.id}
                contentContainerStyle={{
                  paddingHorizontal: 20,
                  paddingBottom: 40,
                }}
                renderItem={({ item }) => (
                  <Pressable
                    testID={`link-session-item-${item.id}`}
                    onPress={() => linkMutation.mutate(item.id)}
                    disabled={linkMutation.isPending}
                    style={{
                      backgroundColor: CARD_BG,
                      borderRadius: 16,
                      padding: 16,
                      borderWidth: 1,
                      borderColor: BORDER,
                      marginBottom: 10,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          fontSize: 15,
                          fontWeight: "700",
                          color: TEXT_PRIMARY,
                          marginBottom: 4,
                        }}
                        numberOfLines={2}
                      >
                        {item.title}
                      </Text>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        <Text style={{ fontSize: 12, color: TEXT_SECONDARY }}>
                          {formatDate(item.sessionDate)}
                        </Text>
                        {item.transcript ? (
                          <View
                            style={{
                              backgroundColor: "rgba(82,217,160,0.1)",
                              borderRadius: 6,
                              paddingHorizontal: 7,
                              paddingVertical: 2,
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 10,
                                color: ACCENT_GREEN,
                                fontWeight: "600",
                              }}
                            >
                              Has Transcript
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </View>
                    {linkMutation.isPending ? (
                      <ActivityIndicator size="small" color={PRIMARY} />
                    ) : (
                      <View
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 9,
                          backgroundColor: "rgba(79,142,247,0.12)",
                          alignItems: "center",
                          justifyContent: "center",
                          borderWidth: 1,
                          borderColor: "rgba(79,142,247,0.25)",
                        }}
                      >
                        <Link2 size={15} color={PRIMARY} />
                      </View>
                    )}
                  </Pressable>
                )}
              />
            )}
          </SafeAreaView>
        </LinearGradient>
      </Modal>
    </View>
  );
}

export default function ProspectDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();

  const [editingName, setEditingName] = useState<boolean>(false);
  const [editingNickname, setEditingNickname] = useState<boolean>(false);
  const [nameValue, setNameValue] = useState<string>("");
  const [nicknameValue, setNicknameValue] = useState<string>("");

  const { data: prospect, isLoading, refetch } = useQuery({
    queryKey: ["prospect", id],
    queryFn: () => api.get<Prospect>(`/api/prospects/${id}`),
    refetchInterval: (query) => {
      const data = query.state.data as Prospect | undefined;
      const latestAssessment = data?.assessments?.[0];
      const isAnalyzing =
        latestAssessment?.status === "ANALYZING" ||
        latestAssessment?.status === "PENDING";
      return isAnalyzing ? 3000 : false;
    },
  });

  // Sync local edit state when prospect loads
  useEffect(() => {
    if (prospect) {
      setNameValue(prospect.name);
      setNicknameValue(prospect.nickname ?? "");
    }
  }, [prospect?.id]);

  const patchMutation = useMutation({
    mutationFn: (body: { name?: string; nickname?: string }) =>
      api.patch<Prospect>(`/api/prospects/${id}`, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["prospect", id] });
      queryClient.invalidateQueries({ queryKey: ["prospects"] });
    },
  });

  const hideProspectMutation = useMutation({
    mutationFn: () => api.patch(`/api/prospects/${id}/hide`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["prospects"] });
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
      router.back();
    },
  });

  const unhideProspectMutation = useMutation({
    mutationFn: () => api.patch(`/api/prospects/${id}/unhide`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["prospect", id] });
      queryClient.invalidateQueries({ queryKey: ["prospects"] });
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
    },
  });

  const handleHideToggle = () => {
    if (prospect?.isHidden) {
      Alert.alert(
        "Unhide Profile",
        `Make ${prospect.name} visible again in your main list?`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Unhide",
            onPress: () => unhideProspectMutation.mutate(),
          },
        ]
      );
    } else {
      Alert.alert(
        "Hide Profile",
        `Hide ${prospect?.name ?? "this profile"}? They won't appear in your main list or sessions.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Hide Profile",
            style: "destructive",
            onPress: () => hideProspectMutation.mutate(),
          },
        ]
      );
    }
  };

  const handleNameBlur = useCallback(() => {
    setEditingName(false);
    const trimmed = nameValue.trim();
    if (trimmed && trimmed !== prospect?.name) {
      patchMutation.mutate({ name: trimmed });
    }
  }, [nameValue, prospect?.name]);

  const handleNicknameBlur = useCallback(() => {
    setEditingNickname(false);
    const trimmed = nicknameValue.trim();
    if (trimmed !== (prospect?.nickname ?? "")) {
      patchMutation.mutate({ nickname: trimmed || undefined });
    }
  }, [nicknameValue, prospect?.nickname]);

  const latestAssessment = prospect?.assessments?.[0] ?? null;

  if (isLoading) {
    return (
      <LinearGradient colors={[NAVY, "#0D1526"]} style={{ flex: 1 }}>
        <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]} testID="prospect-detail-screen">
          <View
            testID="loading-indicator"
            style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
          >
            <ActivityIndicator color={PRIMARY} size="large" />
          </View>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  if (!prospect) {
    return (
      <LinearGradient colors={[NAVY, "#0D1526"]} style={{ flex: 1 }}>
        <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
          <View
            style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
          >
            <Text style={{ color: TEXT_SECONDARY, fontSize: 16 }}>
              Profile not found
            </Text>
          </View>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={[NAVY, "#0D1526", "#0A1220"]} style={{ flex: 1 }}>
      <SafeAreaView
        style={{ flex: 1 }}
        edges={["top", "bottom"]}
        testID="prospect-detail-screen"
      >
        {/* Back header */}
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
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Pressable
              testID="back-button"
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
            <Text style={{ fontSize: 14, color: TEXT_SECONDARY, fontWeight: "500" }}>
              People
            </Text>
          </View>

          {/* Hide / Unhide button */}
          <Pressable
            testID="hide-prospect-button"
            onPress={handleHideToggle}
            disabled={hideProspectMutation.isPending || unhideProspectMutation.isPending}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              backgroundColor: prospect.isHidden
                ? "rgba(138,155,191,0.15)"
                : "rgba(255,255,255,0.05)",
              borderRadius: 10,
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderWidth: 1,
              borderColor: prospect.isHidden
                ? "rgba(138,155,191,0.3)"
                : BORDER,
              opacity: hideProspectMutation.isPending || unhideProspectMutation.isPending ? 0.5 : 1,
            }}
          >
            {hideProspectMutation.isPending || unhideProspectMutation.isPending ? (
              <ActivityIndicator size="small" color={TEXT_SECONDARY} />
            ) : prospect.isHidden ? (
              <Eye size={14} color={TEXT_SECONDARY} />
            ) : (
              <EyeOff size={14} color={TEXT_SECONDARY} />
            )}
            <Text style={{ fontSize: 13, color: TEXT_SECONDARY, fontWeight: "600" }}>
              {prospect.isHidden ? "Unhide" : "Hide"}
            </Text>
          </Pressable>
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
          {/* Profile Header */}
          <View style={{ marginTop: 8, marginBottom: 28 }}>
            {/* Name */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                marginBottom: 6,
              }}
            >
              {editingName ? (
                <TextInput
                  testID="name-edit-input"
                  value={nameValue}
                  onChangeText={setNameValue}
                  onBlur={handleNameBlur}
                  autoFocus
                  style={{
                    flex: 1,
                    fontSize: 30,
                    fontWeight: "800",
                    color: TEXT_PRIMARY,
                    letterSpacing: -0.5,
                    borderBottomWidth: 2,
                    borderBottomColor: PRIMARY,
                    paddingVertical: 2,
                  }}
                  returnKeyType="done"
                  onSubmitEditing={handleNameBlur}
                />
              ) : (
                <Pressable
                  testID="name-display"
                  onPress={() => setEditingName(true)}
                  style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}
                >
                  <Text
                    style={{
                      fontSize: 30,
                      fontWeight: "800",
                      color: TEXT_PRIMARY,
                      letterSpacing: -0.5,
                      lineHeight: 36,
                    }}
                    numberOfLines={2}
                  >
                    {prospect.name}
                  </Text>
                  <Pencil size={16} color={TEXT_SECONDARY} />
                </Pressable>
              )}
            </View>

            {/* Nickname */}
            {editingNickname ? (
              <TextInput
                testID="nickname-edit-input"
                value={nicknameValue}
                onChangeText={setNicknameValue}
                onBlur={handleNicknameBlur}
                autoFocus
                placeholder="Add a nickname..."
                placeholderTextColor={TEXT_SECONDARY}
                style={{
                  fontSize: 16,
                  color: TEXT_SECONDARY,
                  borderBottomWidth: 1,
                  borderBottomColor: PRIMARY,
                  paddingVertical: 2,
                  marginBottom: 8,
                }}
                returnKeyType="done"
                onSubmitEditing={handleNicknameBlur}
              />
            ) : (
              <Pressable
                testID="nickname-display"
                onPress={() => setEditingNickname(true)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  marginBottom: 8,
                }}
              >
                <Text style={{ fontSize: 15, color: TEXT_SECONDARY }}>
                  {prospect.nickname ?? "Add nickname..."}
                </Text>
                <Pencil size={12} color="rgba(138,155,191,0.4)" />
              </Pressable>
            )}
          </View>

          {/* Assessment Section */}
          <AssessmentSection
            prospect={prospect}
            onAssessmentStarted={() =>
              queryClient.invalidateQueries({ queryKey: ["prospect", id] })
            }
          />

          {/* Compatibility Section — only shown when assessment is DONE */}
          {(() => {
            if (latestAssessment?.status !== "DONE" || !latestAssessment.analysisJson) return null;
            try {
              const parsed = JSON.parse(latestAssessment.analysisJson) as ProspectAnalysis;
              if (!parsed.compatibility) return null;
              return <CompatibilitySection compatibility={parsed.compatibility} />;
            } catch {
              return null;
            }
          })()}

          {/* Unanswered Questions Section */}
          <UnansweredQuestionsSection assessment={latestAssessment} />

          {/* Linked Sessions Section */}
          <LinkedSessionsSection
            prospect={prospect}
            onSessionLinked={() =>
              queryClient.invalidateQueries({ queryKey: ["prospect", id] })
            }
          />
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
