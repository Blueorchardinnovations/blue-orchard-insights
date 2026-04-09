import React from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/api";
import type { DebriefData } from "@/types/session";
import {
  ChevronLeft,
  CheckCircle,
  AlertCircle,
  Lightbulb,
  MessageCircle,
  Star,
  HelpCircle,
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

interface SectionConfig {
  icon: React.ReactNode;
  title: string;
  accentColor: string;
  bgColor: string;
  items: string[];
}

function DebriefSection({ icon, title, accentColor, bgColor, items }: SectionConfig) {
  if (!items?.length) return null;
  return (
    <View style={{
      backgroundColor: CARD_BG,
      borderRadius: 20,
      padding: 20,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: BORDER,
    }}>
      {/* Section header */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 }}>
        <View style={{
          width: 38,
          height: 38,
          borderRadius: 11,
          backgroundColor: bgColor,
          alignItems: "center",
          justifyContent: "center",
        }}>
          {icon}
        </View>
        <View>
          <Text style={{ fontSize: 16, fontWeight: "700", color: TEXT_PRIMARY }}>{title}</Text>
          <Text style={{ fontSize: 12, color: accentColor, fontWeight: "600", marginTop: 1 }}>
            {items.length} {items.length === 1 ? "insight" : "insights"}
          </Text>
        </View>
      </View>

      {/* Items */}
      <View style={{ gap: 10 }}>
        {items.map((item, i) => (
          <View key={i} style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: accentColor, marginTop: 8, flexShrink: 0 }} />
            <Text style={{ flex: 1, fontSize: 14, color: TEXT_SECONDARY, lineHeight: 22 }}>{item}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export default function DebriefScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const debriefQuery = useQuery({
    queryKey: ["debrief", id],
    queryFn: () => api.post<DebriefData>(`/api/sessions/${id}/debrief`),
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
  });

  const data = debriefQuery.data;

  return (
    <LinearGradient colors={[NAVY, "#0D1526", "#0A1220"]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]} testID="debrief-screen">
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
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 20, fontWeight: "700", color: TEXT_PRIMARY, letterSpacing: -0.3 }}>
              Conversation Debrief
            </Text>
            <Text style={{ fontSize: 13, color: TEXT_SECONDARY, marginTop: 1 }}>
              Patterns from your conversation
            </Text>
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
          {debriefQuery.isLoading ? (
            <View testID="loading-indicator" style={{ alignItems: "center", justifyContent: "center", paddingVertical: 80 }}>
              <View style={{
                width: 64,
                height: 64,
                borderRadius: 20,
                backgroundColor: "rgba(245,200,66,0.1)",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 20,
              }}>
                <ActivityIndicator color={ACCENT_AMBER} size="large" />
              </View>
              <Text style={{ fontSize: 16, color: TEXT_SECONDARY, fontWeight: "500" }}>Generating debrief...</Text>
              <Text style={{ fontSize: 13, color: "rgba(138,155,191,0.5)", marginTop: 6 }}>Reflecting on your conversation</Text>
            </View>
          ) : null}

          {debriefQuery.isError ? (
            <View testID="error-view" style={{
              backgroundColor: "rgba(255,107,107,0.08)",
              borderRadius: 18,
              padding: 20,
              borderWidth: 1,
              borderColor: "rgba(255,107,107,0.2)",
              marginTop: 12,
            }}>
              <Text style={{ color: DANGER, fontWeight: "700", fontSize: 16, marginBottom: 8 }}>Generation Failed</Text>
              <Text style={{ color: TEXT_SECONDARY, fontSize: 14, lineHeight: 20, marginBottom: 16 }}>
                Unable to generate debrief. Please try again.
              </Text>
              <Pressable
                onPress={() => debriefQuery.refetch()}
                style={{ borderRadius: 50, overflow: "hidden", alignSelf: "flex-start" }}
              >
                <LinearGradient
                  colors={["#5B9BFF", "#4F8EF7"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{ paddingVertical: 12, paddingHorizontal: 22 }}
                >
                  <Text style={{ color: "white", fontWeight: "700" }}>Retry</Text>
                </LinearGradient>
              </Pressable>
            </View>
          ) : null}

          {data ? (
            <View style={{ paddingTop: 8 }}>
              <DebriefSection
                icon={<Star size={18} color={ACCENT_AMBER} />}
                title="Top Takeaways"
                accentColor={ACCENT_AMBER}
                bgColor="rgba(245,200,66,0.15)"
                items={data.top_takeaways ?? []}
              />

              <DebriefSection
                icon={<Lightbulb size={18} color="#B47FFF" />}
                title="What Seems Important to Them"
                accentColor="#B47FFF"
                bgColor="rgba(180,127,255,0.15)"
                items={data.what_seems_important ?? []}
              />

              {/* Communication Notes */}
              {data.communication_notes ? (
                <View style={{
                  backgroundColor: CARD_BG,
                  borderRadius: 20,
                  padding: 20,
                  marginBottom: 12,
                  borderWidth: 1,
                  borderColor: BORDER,
                }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 }}>
                    <View style={{
                      width: 38,
                      height: 38,
                      borderRadius: 11,
                      backgroundColor: "rgba(255,165,82,0.15)",
                      alignItems: "center",
                      justifyContent: "center",
                    }}>
                      <MessageCircle size={18} color="#FF9A52" />
                    </View>
                    <View>
                      <Text style={{ fontSize: 16, fontWeight: "700", color: TEXT_PRIMARY }}>Communication Notes</Text>
                      <Text style={{ fontSize: 12, color: "#FF9A52", fontWeight: "600", marginTop: 1 }}>Strengths & areas to explore</Text>
                    </View>
                  </View>

                  {(data.communication_notes.strengths?.length ?? 0) > 0 ? (
                    <View style={{ marginBottom: 14 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10 }}>
                        <View style={{ width: 3, height: 14, borderRadius: 2, backgroundColor: ACCENT_GREEN }} />
                        <Text style={{ fontSize: 12, fontWeight: "700", color: ACCENT_GREEN, letterSpacing: 0.6, textTransform: "uppercase" }}>
                          Strengths
                        </Text>
                      </View>
                      <View style={{ gap: 8 }}>
                        {data.communication_notes.strengths.map((item, i) => (
                          <View key={i} style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
                            <CheckCircle size={14} color={ACCENT_GREEN} style={{ marginTop: 3 }} />
                            <Text style={{ flex: 1, fontSize: 14, color: TEXT_SECONDARY, lineHeight: 20 }}>{item}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : null}

                  {(data.communication_notes.gaps?.length ?? 0) > 0 ? (
                    <View>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10 }}>
                        <View style={{ width: 3, height: 14, borderRadius: 2, backgroundColor: ACCENT_AMBER }} />
                        <Text style={{ fontSize: 12, fontWeight: "700", color: ACCENT_AMBER, letterSpacing: 0.6, textTransform: "uppercase" }}>
                          Areas to Explore
                        </Text>
                      </View>
                      <View style={{ gap: 8 }}>
                        {data.communication_notes.gaps.map((item, i) => (
                          <View key={i} style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
                            <AlertCircle size={14} color={ACCENT_AMBER} style={{ marginTop: 3 }} />
                            <Text style={{ flex: 1, fontSize: 14, color: TEXT_SECONDARY, lineHeight: 20 }}>{item}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : null}
                </View>
              ) : null}

              <DebriefSection
                icon={<CheckCircle size={18} color={ACCENT_GREEN} />}
                title="Green Flags"
                accentColor={ACCENT_GREEN}
                bgColor="rgba(82,217,160,0.15)"
                items={data.green_flags ?? []}
              />

              <DebriefSection
                icon={<AlertCircle size={18} color={ACCENT_AMBER} />}
                title="Yellow Flags"
                accentColor={ACCENT_AMBER}
                bgColor="rgba(245,200,66,0.15)"
                items={data.yellow_flags ?? []}
              />

              <DebriefSection
                icon={<HelpCircle size={18} color={PRIMARY} />}
                title="Next Best Questions"
                accentColor={PRIMARY}
                bgColor="rgba(79,142,247,0.15)"
                items={data.next_best_questions ?? []}
              />

              <Text style={{ color: "rgba(138,155,191,0.35)", fontSize: 11, textAlign: "center", marginTop: 16, lineHeight: 16 }}>
                Blue Orchard Insights provides reflective insights only and does not diagnose or classify individuals.
              </Text>
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
