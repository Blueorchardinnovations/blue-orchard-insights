import React, { useRef, useEffect, useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Animated,
  ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { api } from "@/lib/api/api";
import { ChevronLeft, Mic, Upload, ChevronRight } from "lucide-react-native";
import type { AttachmentAssessment, RelationshipType } from "@/types/attachment";
import {
  RELATIONSHIP_TYPE_LABELS,
  RELATIONSHIP_TYPE_ICONS,
  RELATIONSHIP_TYPE_DESCRIPTIONS,
  RELATIONSHIP_TYPES,
} from "@/types/attachment";

const NAVY = "#0A0F1E";
const CARD_BG = "#131929";
const PRIMARY = "#4F8EF7";
const TEXT_PRIMARY = "#F0F4FF";
const TEXT_SECONDARY = "#8A9BBF";
const BORDER = "rgba(255,255,255,0.08)";

export const ASSESSMENT_QUESTIONS = [
  {
    number: 1,
    prompt: "Describe your earliest memory of feeling emotionally close to someone.",
    context: "What did that closeness feel like? Was it comfortable or uncomfortable?",
  },
  {
    number: 2,
    prompt: "Tell me about a time someone important to you pulled away or became distant.",
    context: "What did you do? What did you feel?",
  },
  {
    number: 3,
    prompt: "How do you typically behave when you're upset in a relationship?",
    context: "Do you reach out, pull back, or something else?",
  },
  {
    number: 4,
    prompt: "Describe your ideal relationship dynamic.",
    context: "How much space do you need? How much togetherness?",
  },
  {
    number: 5,
    prompt: "Tell me about a time you felt your needs weren't being met by a partner or close person.",
    context: "How did you handle it?",
  },
  {
    number: 6,
    prompt: "How do you feel when someone expresses deep love or need for you?",
    context: "Does it feel good, scary, overwhelming?",
  },
  {
    number: 7,
    prompt: "Describe a conflict you had with someone you care about.",
    context: "How did you feel during and after? What did you do?",
  },
  {
    number: 8,
    prompt: "What does 'feeling safe' in a relationship mean to you?",
    context: "Can you describe a moment you felt that?",
  },
];

function QuestionCard({ question, index }: { question: typeof ASSESSMENT_QUESTIONS[0]; index: number }) {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 300, delay: index * 60, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 300, delay: index * 60, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <Animated.View
      style={{
        opacity: fadeAnim,
        transform: [{ translateY: slideAnim }],
        backgroundColor: CARD_BG,
        borderRadius: 18,
        padding: 18,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: BORDER,
        flexDirection: "row",
        gap: 14,
      }}
    >
      <View
        style={{
          width: 28,
          height: 28,
          borderRadius: 14,
          backgroundColor: "rgba(79,142,247,0.15)",
          borderWidth: 1,
          borderColor: "rgba(79,142,247,0.3)",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          marginTop: 1,
        }}
      >
        <Text style={{ fontSize: 12, fontWeight: "700", color: PRIMARY }}>{question.number}</Text>
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        <Text style={{ fontSize: 15, fontWeight: "600", color: TEXT_PRIMARY, lineHeight: 22 }}>
          "{question.prompt}"
        </Text>
        <Text style={{ fontSize: 13, color: TEXT_SECONDARY, lineHeight: 20, fontStyle: "italic" }}>
          {question.context}
        </Text>
      </View>
    </Animated.View>
  );
}

function RelationshipTypeCard({
  type,
  selected,
  onPress,
}: {
  type: RelationshipType;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      testID={`relationship-type-${type}`}
      onPress={onPress}
      style={{
        flex: 1,
        minWidth: "45%",
        backgroundColor: selected ? "rgba(79,142,247,0.12)" : CARD_BG,
        borderRadius: 16,
        padding: 16,
        borderWidth: selected ? 2 : 1,
        borderColor: selected ? PRIMARY : BORDER,
        alignItems: "center",
        gap: 8,
      }}
    >
      <Text style={{ fontSize: 28 }}>{RELATIONSHIP_TYPE_ICONS[type]}</Text>
      <Text style={{ fontSize: 14, fontWeight: "700", color: selected ? PRIMARY : TEXT_PRIMARY, textAlign: "center" }}>
        {RELATIONSHIP_TYPE_LABELS[type]}
      </Text>
      <Text style={{ fontSize: 11, color: TEXT_SECONDARY, textAlign: "center", lineHeight: 16 }}>
        {RELATIONSHIP_TYPE_DESCRIPTIONS[type]}
      </Text>
    </Pressable>
  );
}

export default function NewAssessment() {
  const queryClient = useQueryClient();
  const headerAnim = useRef(new Animated.Value(0)).current;
  const [selectedRelationshipType, setSelectedRelationshipType] = useState<RelationshipType | null>(null);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);

  useEffect(() => {
    Animated.timing(headerAnim, { toValue: 1, duration: 500, useNativeDriver: true }).start();
  }, []);

  const { data: existingAssessments } = useQuery({
    queryKey: ["attachment-assessments"],
    queryFn: () => api.get<AttachmentAssessment[]>("/api/attachment"),
  });

  const handleSelectType = (type: RelationshipType) => {
    setSelectedRelationshipType(type === selectedRelationshipType ? null : type);
    setWarningMessage(null);

    if (type !== selectedRelationshipType && existingAssessments) {
      const existing = existingAssessments.find(
        (a) => a.relationshipType === type && a.status === "ANALYZED"
      );
      if (existing) {
        setWarningMessage(
          `You already have a ${RELATIONSHIP_TYPE_LABELS[type]} assessment. Completing a new one will add alongside it.`
        );
      }
    }
  };

  const handleSkip = () => {
    setSelectedRelationshipType(null);
    setWarningMessage(null);
  };

  const createMutation = useMutation({
    mutationFn: () =>
      api.post<AttachmentAssessment>("/api/attachment", {
        title: selectedRelationshipType
          ? `${RELATIONSHIP_TYPE_LABELS[selectedRelationshipType]} Assessment ${new Date().toLocaleDateString()}`
          : `Attachment Assessment ${new Date().toLocaleDateString()}`,
        ...(selectedRelationshipType ? { relationshipType: selectedRelationshipType } : {}),
      }),
  });

  const handleRecord = async () => {
    try {
      const assessment = await createMutation.mutateAsync();
      if (!assessment?.id) throw new Error("Failed to create assessment");
      queryClient.invalidateQueries({ queryKey: ["attachment-assessments"] });
      router.push({ pathname: "/(app)/attachment-flow/record" as any, params: { id: assessment.id } });
    } catch {
      // ignore
    }
  };

  const handleUpload = async () => {
    try {
      const assessment = await createMutation.mutateAsync();
      if (!assessment?.id) throw new Error("Failed to create assessment");
      queryClient.invalidateQueries({ queryKey: ["attachment-assessments"] });
      router.push({ pathname: "/(app)/attachment-flow/upload" as any, params: { id: assessment.id } });
    } catch {
      // ignore
    }
  };

  const isLoading = createMutation.isPending;

  return (
    <LinearGradient colors={[NAVY, "#0D1526", "#0A1220"]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]} testID="new-assessment-screen">
        {/* Header */}
        <Animated.View
          style={{
            opacity: headerAnim,
            transform: [{ translateY: headerAnim.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) }],
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: 8,
            maxWidth: 440,
            width: "100%",
            alignSelf: "center",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 4 }}>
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
            <View>
              <Text style={{ fontSize: 22, fontWeight: "800", color: TEXT_PRIMARY, letterSpacing: -0.5 }}>
                Your Attachment Story
              </Text>
              <Text style={{ fontSize: 13, color: TEXT_SECONDARY, marginTop: 2 }}>
                8 guided reflection questions
              </Text>
            </View>
          </View>
        </Animated.View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingBottom: 160,
            maxWidth: 440,
            width: "100%",
            alignSelf: "center",
          }}
          showsVerticalScrollIndicator={false}
        >
          {/* Relationship type selection */}
          <View style={{ marginBottom: 28 }}>
            <Text
              style={{
                fontSize: 17,
                fontWeight: "700",
                color: TEXT_PRIMARY,
                marginBottom: 4,
                letterSpacing: -0.3,
              }}
            >
              What relationship is this assessment for?
            </Text>
            <Text style={{ fontSize: 13, color: TEXT_SECONDARY, marginBottom: 16, lineHeight: 19 }}>
              Tailor your results to a specific relationship context.
            </Text>

            {warningMessage ? (
              <View
                style={{
                  backgroundColor: "rgba(245,200,66,0.1)",
                  borderRadius: 12,
                  padding: 12,
                  marginBottom: 14,
                  borderWidth: 1,
                  borderColor: "rgba(245,200,66,0.3)",
                }}
              >
                <Text style={{ fontSize: 13, color: "#F5C842", lineHeight: 19 }}>{warningMessage}</Text>
              </View>
            ) : null}

            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              {RELATIONSHIP_TYPES.map((type) => (
                <RelationshipTypeCard
                  key={type}
                  type={type}
                  selected={selectedRelationshipType === type}
                  onPress={() => handleSelectType(type)}
                />
              ))}
            </View>

            <Pressable
              testID="skip-relationship-type"
              onPress={handleSkip}
              style={{ alignItems: "center", marginTop: 14 }}
            >
              <Text style={{ fontSize: 13, color: TEXT_SECONDARY, textDecorationLine: "underline" }}>
                {selectedRelationshipType ? "Clear selection" : "Skip — no specific relationship"}
              </Text>
            </Pressable>
          </View>

          {/* Divider */}
          <View style={{ height: 1, backgroundColor: BORDER, marginBottom: 24 }} />

          {/* Instructions card */}
          <View
            style={{
              backgroundColor: "rgba(79,142,247,0.08)",
              borderRadius: 18,
              padding: 18,
              marginBottom: 24,
              borderWidth: 1,
              borderColor: "rgba(79,142,247,0.2)",
            }}
          >
            <Text style={{ fontSize: 15, color: TEXT_PRIMARY, lineHeight: 24, fontWeight: "500" }}>
              Answer the prompts below in your own voice. You can{" "}
              <Text style={{ color: PRIMARY, fontWeight: "700" }}>record directly</Text> in this app, or use a
              note-taking app like Otter.ai and{" "}
              <Text style={{ color: PRIMARY, fontWeight: "700" }}>upload the audio or transcript</Text>.
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 14, opacity: 0.7 }}>
              <ChevronRight size={13} color={TEXT_SECONDARY} />
              <Text style={{ fontSize: 12, color: TEXT_SECONDARY }}>No right or wrong answers — just be honest</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6, opacity: 0.7 }}>
              <ChevronRight size={13} color={TEXT_SECONDARY} />
              <Text style={{ fontSize: 12, color: TEXT_SECONDARY }}>Takes about 10-15 minutes total</Text>
            </View>
          </View>

          {/* Questions */}
          <Text
            style={{
              fontSize: 12,
              fontWeight: "700",
              color: TEXT_SECONDARY,
              letterSpacing: 1,
              textTransform: "uppercase",
              marginBottom: 14,
            }}
          >
            The 8 Questions
          </Text>
          {ASSESSMENT_QUESTIONS.map((q, i) => (
            <QuestionCard key={q.number} question={q} index={i} />
          ))}
        </ScrollView>

        {/* Bottom action buttons */}
        <View
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            paddingHorizontal: 20,
            paddingBottom: 40,
            paddingTop: 16,
            maxWidth: 440,
            alignSelf: "center",
            width: "100%",
            gap: 12,
          }}
        >
          {selectedRelationshipType ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                marginBottom: 4,
              }}
            >
              <Text style={{ fontSize: 13, color: TEXT_SECONDARY }}>
                {RELATIONSHIP_TYPE_ICONS[selectedRelationshipType]}{" "}
                <Text style={{ color: PRIMARY, fontWeight: "600" }}>
                  {RELATIONSHIP_TYPE_LABELS[selectedRelationshipType]}
                </Text>{" "}
                selected
              </Text>
            </View>
          ) : null}

          <Pressable
            testID="record-now-button"
            onPress={handleRecord}
            disabled={isLoading}
            style={{ borderRadius: 50, overflow: "hidden" }}
          >
            <LinearGradient
              colors={isLoading ? ["#555", "#444"] : ["#FF6B9D", "#FF8C61"]}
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
              {isLoading ? (
                <ActivityIndicator color="white" size="small" />
              ) : (
                <>
                  <Mic size={20} color="white" />
                  <Text style={{ color: "white", fontSize: 17, fontWeight: "700" }}>Record Now</Text>
                </>
              )}
            </LinearGradient>
          </Pressable>

          <Pressable
            testID="upload-button"
            onPress={handleUpload}
            disabled={isLoading}
            style={{
              borderRadius: 50,
              paddingVertical: 17,
              alignItems: "center",
              flexDirection: "row",
              justifyContent: "center",
              gap: 10,
              backgroundColor: CARD_BG,
              borderWidth: 1,
              borderColor: BORDER,
            }}
          >
            <Upload size={20} color={TEXT_SECONDARY} />
            <Text style={{ color: TEXT_SECONDARY, fontSize: 17, fontWeight: "600" }}>
              Upload Audio / Transcript
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}
