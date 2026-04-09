import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Animated,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/api";
import type { SuggestionsData } from "@/types/session";
import { ChevronLeft, ChevronDown, ChevronUp } from "lucide-react-native";

const NAVY = "#0A0F1E";
const CARD_BG = "#131929";
const PRIMARY = "#4F8EF7";
const TEXT_PRIMARY = "#F0F4FF";
const TEXT_SECONDARY = "#8A9BBF";
const BORDER = "rgba(255,255,255,0.08)";
const ACCENT_GREEN = "#52D9A0";
const ACCENT_AMBER = "#F5C842";
const DANGER = "#FF6B6B";

const CATEGORY_CONFIG: Record<string, { color: string; bg: string; activeBg: string }> = {
  "Values & Priorities": { color: PRIMARY, bg: "rgba(79,142,247,0.1)", activeBg: "rgba(79,142,247,0.22)" },
  "Beliefs & Worldview": { color: "#B47FFF", bg: "rgba(180,127,255,0.1)", activeBg: "rgba(180,127,255,0.22)" },
  "Conflict & Communication": { color: ACCENT_AMBER, bg: "rgba(245,200,66,0.1)", activeBg: "rgba(245,200,66,0.22)" },
  "Boundaries & Independence": { color: ACCENT_GREEN, bg: "rgba(82,217,160,0.1)", activeBg: "rgba(82,217,160,0.22)" },
  "Closeness & Reassurance": { color: DANGER, bg: "rgba(255,107,107,0.1)", activeBg: "rgba(255,107,107,0.22)" },
};

function getColorForCategory(name: string) {
  return CATEGORY_CONFIG[name] ?? { color: PRIMARY, bg: "rgba(79,142,247,0.1)", activeBg: "rgba(79,142,247,0.22)" };
}

function QuestionCard({
  question,
  color,
  index,
}: {
  question: { question: string; why_this_helps: string; softer_version: string; more_direct_version: string };
  color: string;
  index: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const expandAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 250, delay: index * 50, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 250, delay: index * 50, useNativeDriver: true }),
    ]).start();
  }, []);

  const toggleExpand = () => {
    setExpanded(!expanded);
    Animated.timing(expandAnim, {
      toValue: expanded ? 0 : 1,
      duration: 200,
      useNativeDriver: false,
    }).start();
  };

  return (
    <Animated.View
      style={{
        opacity: fadeAnim,
        transform: [{ translateY: slideAnim }],
        marginBottom: 10,
      }}
    >
      <View style={{
        backgroundColor: CARD_BG,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: BORDER,
        overflow: "hidden",
      }}>
        <Pressable
          onPress={toggleExpand}
          style={{ padding: 16, flexDirection: "row", alignItems: "flex-start", gap: 12 }}
        >
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color, marginTop: 8, flexShrink: 0 }} />
          <Text style={{ flex: 1, fontSize: 15, color: TEXT_PRIMARY, fontWeight: "500", lineHeight: 22 }}>
            {question.question}
          </Text>
          {expanded ? (
            <ChevronUp size={16} color={TEXT_SECONDARY} />
          ) : (
            <ChevronDown size={16} color={TEXT_SECONDARY} />
          )}
        </Pressable>

        {expanded ? (
          <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 10 }}>
            <View style={{ height: 1, backgroundColor: BORDER, marginBottom: 4 }} />
            <View style={{ backgroundColor: "rgba(255,255,255,0.03)", borderRadius: 12, padding: 14 }}>
              <Text style={{ fontSize: 11, fontWeight: "700", color: TEXT_SECONDARY, marginBottom: 6, letterSpacing: 0.8, textTransform: "uppercase" }}>
                Why This Helps
              </Text>
              <Text style={{ fontSize: 13, color: TEXT_SECONDARY, lineHeight: 20 }}>{question.why_this_helps}</Text>
            </View>
            <View style={{ backgroundColor: "rgba(82,217,160,0.07)", borderRadius: 12, padding: 14 }}>
              <Text style={{ fontSize: 11, fontWeight: "700", color: ACCENT_GREEN, marginBottom: 6, letterSpacing: 0.8, textTransform: "uppercase" }}>
                Softer Version
              </Text>
              <Text style={{ fontSize: 13, color: TEXT_SECONDARY, lineHeight: 20 }}>{question.softer_version}</Text>
            </View>
            <View style={{ backgroundColor: "rgba(245,200,66,0.07)", borderRadius: 12, padding: 14 }}>
              <Text style={{ fontSize: 11, fontWeight: "700", color: ACCENT_AMBER, marginBottom: 6, letterSpacing: 0.8, textTransform: "uppercase" }}>
                More Direct
              </Text>
              <Text style={{ fontSize: 13, color: TEXT_SECONDARY, lineHeight: 20 }}>{question.more_direct_version}</Text>
            </View>
          </View>
        ) : null}
      </View>
    </Animated.View>
  );
}

export default function QuestionsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const suggestionsQuery = useQuery({
    queryKey: ["suggestions", id],
    queryFn: () => api.post<SuggestionsData>(`/api/sessions/${id}/suggestions`),
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
  });

  const data = suggestionsQuery.data;
  const categories = data?.categories ?? [];
  const filteredCategories = activeCategory
    ? categories.filter((c) => c.name === activeCategory)
    : categories;

  return (
    <LinearGradient colors={[NAVY, "#0D1526", "#0A1220"]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]} testID="questions-screen">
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
              Suggested Questions
            </Text>
            <Text style={{ fontSize: 13, color: TEXT_SECONDARY, marginTop: 1 }}>
              Deepen your understanding
            </Text>
          </View>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingBottom: 40,
            maxWidth: 440,
            width: "100%",
            alignSelf: "center",
          }}
          showsVerticalScrollIndicator={false}
        >
          {/* Category filter pills */}
          {categories.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ flexGrow: 0 }}
              contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 12, gap: 8 }}
            >
              <Pressable
                onPress={() => setActiveCategory(null)}
                style={{
                  paddingHorizontal: 16,
                  paddingVertical: 8,
                  borderRadius: 20,
                  backgroundColor: activeCategory === null ? "rgba(79,142,247,0.2)" : CARD_BG,
                  borderWidth: 1,
                  borderColor: activeCategory === null ? "rgba(79,142,247,0.4)" : BORDER,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: "600", color: activeCategory === null ? PRIMARY : TEXT_SECONDARY }}>
                  All
                </Text>
              </Pressable>
              {categories.map((cat) => {
                const config = getColorForCategory(cat.name);
                const isActive = activeCategory === cat.name;
                return (
                  <Pressable
                    key={cat.name}
                    onPress={() => setActiveCategory(isActive ? null : cat.name)}
                    style={{
                      paddingHorizontal: 16,
                      paddingVertical: 8,
                      borderRadius: 20,
                      backgroundColor: isActive ? config.activeBg : config.bg,
                      borderWidth: 1,
                      borderColor: isActive ? config.color : "transparent",
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: "600", color: config.color }}>
                      {cat.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          <View style={{ paddingHorizontal: 20 }}>
            {suggestionsQuery.isLoading ? (
              <View testID="loading-indicator" style={{ alignItems: "center", justifyContent: "center", paddingVertical: 80 }}>
                <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: "rgba(79,142,247,0.1)", alignItems: "center", justifyContent: "center", marginBottom: 20 }}>
                  <ActivityIndicator color={PRIMARY} size="large" />
                </View>
                <Text style={{ fontSize: 16, color: TEXT_SECONDARY, fontWeight: "500" }}>Generating questions...</Text>
                <Text style={{ fontSize: 13, color: "rgba(138,155,191,0.5)", marginTop: 6 }}>Analyzing your conversation</Text>
              </View>
            ) : null}

            {suggestionsQuery.isError ? (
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
                  Unable to generate questions. Please try again.
                </Text>
                <Pressable
                  onPress={() => suggestionsQuery.refetch()}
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

            {filteredCategories.map((category, ci) => {
              const config = getColorForCategory(category.name);
              return (
                <View key={category.name} style={{ marginBottom: 28 }}>
                  {/* Category header */}
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 }}>
                    <View style={{ width: 3, height: 16, borderRadius: 2, backgroundColor: config.color }} />
                    <Text style={{ fontSize: 14, fontWeight: "700", color: config.color, letterSpacing: 0.3 }}>
                      {category.name}
                    </Text>
                    <View style={{ flex: 1, height: 1, backgroundColor: "rgba(255,255,255,0.04)" }} />
                  </View>
                  {category.questions.map((q, qi) => (
                    <QuestionCard
                      key={qi}
                      question={q}
                      color={config.color}
                      index={ci * 10 + qi}
                    />
                  ))}
                </View>
              );
            })}

            {data ? (
              <Text style={{ color: "rgba(138,155,191,0.35)", fontSize: 11, textAlign: "center", marginTop: 8, lineHeight: 16 }}>
                Blue Orchard Insights provides reflective insights only and does not diagnose or classify individuals.
              </Text>
            ) : null}
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
