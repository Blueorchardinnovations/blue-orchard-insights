import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
  StyleSheet,
} from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { api } from "@/lib/api/api";
import type {
  Prospect,
  AttachmentStyleKey,
  ProspectAnalysis,
  CompatibilityRating,
} from "@/types/prospect";
import { Plus, Users, ChevronRight, X, Link, EyeOff, Eye } from "lucide-react-native";

const NAVY = "#0A0F1E";
const CARD_BG = "#131929";
const PRIMARY = "#4F8EF7";
const TEXT_PRIMARY = "#F0F4FF";
const TEXT_SECONDARY = "#8A9BBF";
const BORDER = "rgba(255,255,255,0.08)";
const ACCENT_GREEN = "#52D9A0";
const ACCENT_AMBER = "#F5C842";
const DANGER = "#FF6B6B";

const STYLE_CONFIG: Record<AttachmentStyleKey, { label: string; color: string; bg: string }> = {
  secure: { label: "Secure", color: ACCENT_GREEN, bg: "rgba(82,217,160,0.15)" },
  anxious: { label: "Anxious", color: ACCENT_AMBER, bg: "rgba(245,200,66,0.15)" },
  avoidant: { label: "Avoidant", color: PRIMARY, bg: "rgba(79,142,247,0.15)" },
  disorganized: { label: "Disorganized", color: DANGER, bg: "rgba(255,107,107,0.15)" },
};

function ProspectRow({
  prospect,
  index,
  onLongPress,
  isLast,
}: {
  prospect: Prospect;
  index: number;
  onLongPress: (prospect: Prospect) => void;
  isLast: boolean;
}) {
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.98, { damping: 15, stiffness: 200 });
  };
  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 200 });
  };

  const latestAssessment = prospect.assessments?.[0] ?? null;
  const sessionCount = prospect.sessions?.length ?? 0;
  const isDone = latestAssessment?.status === "DONE";

  let analysis: ProspectAnalysis | null = null;
  if (isDone && latestAssessment?.analysisJson) {
    try {
      analysis = JSON.parse(latestAssessment.analysisJson) as ProspectAnalysis;
    } catch { /* empty */ }
  }

  const styleInfo = latestAssessment?.attachmentStyle
    ? STYLE_CONFIG[latestAssessment.attachmentStyle] ?? null
    : null;

  const initials = prospect.name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();

  const isHidden = prospect.isHidden;

  return (
    <Animated.View
      style={[animStyle, { opacity: isHidden ? 0.45 : 1 }]}
    >
      <Pressable
        testID="prospect-card"
        onPress={() =>
          router.push({
            pathname: "/prospects/[id]" as any,
            params: { id: prospect.id },
          })
        }
        onLongPress={() => onLongPress(prospect)}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        delayLongPress={400}
        style={({ pressed }) => ({
          backgroundColor: pressed ? "rgba(255,255,255,0.03)" : "transparent",
          paddingHorizontal: 16,
          paddingVertical: 14,
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
        })}
      >
        {/* Avatar */}
        <LinearGradient
          colors={
            isHidden
              ? ["#1a1a2e", "#141424"]
              : isDone && styleInfo
              ? [styleInfo.color + "22", styleInfo.color + "11"]
              : ["#1e2d4a", "#162338"]
          }
          style={{
            width: 44,
            height: 44,
            borderRadius: 14,
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 1,
            borderColor: isHidden
              ? "rgba(138,155,191,0.15)"
              : isDone && styleInfo
              ? styleInfo.color + "40"
              : "rgba(79,142,247,0.2)",
            flexShrink: 0,
          }}
        >
          <Text
            style={{
              fontSize: 15,
              fontWeight: "800",
              color: isHidden
                ? TEXT_SECONDARY
                : isDone && styleInfo
                ? styleInfo.color
                : PRIMARY,
            }}
          >
            {initials}
          </Text>
        </LinearGradient>

        {/* Content */}
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 3 }}>
            <Text
              style={{
                fontSize: 15,
                fontWeight: "600",
                color: isHidden ? TEXT_SECONDARY : TEXT_PRIMARY,
                letterSpacing: -0.2,
              }}
              numberOfLines={1}
            >
              {prospect.name}
            </Text>
            {isHidden ? (
              <View
                style={{
                  backgroundColor: "rgba(138,155,191,0.12)",
                  borderRadius: 5,
                  paddingHorizontal: 6,
                  paddingVertical: 2,
                }}
              >
                <Text style={{ fontSize: 9, color: TEXT_SECONDARY, fontWeight: "600" }}>
                  Hidden
                </Text>
              </View>
            ) : null}
          </View>

          {prospect.nickname ? (
            <Text style={{ fontSize: 12, color: TEXT_SECONDARY, marginBottom: 4 }} numberOfLines={1}>
              {prospect.nickname}
            </Text>
          ) : null}

          <View style={{ flexDirection: "row", gap: 5, flexWrap: "wrap" }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 3,
                backgroundColor: "rgba(79,142,247,0.1)",
                borderRadius: 6,
                paddingHorizontal: 7,
                paddingVertical: 2,
              }}
            >
              <Link size={9} color={PRIMARY} />
              <Text style={{ fontSize: 10, color: PRIMARY, fontWeight: "600" }}>
                {sessionCount} session{sessionCount !== 1 ? "s" : ""}
              </Text>
            </View>

            {isDone && styleInfo ? (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 3,
                  backgroundColor: styleInfo.bg,
                  borderRadius: 6,
                  paddingHorizontal: 7,
                  paddingVertical: 2,
                }}
              >
                <View
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: 2.5,
                    backgroundColor: styleInfo.color,
                  }}
                />
                <Text style={{ fontSize: 10, color: styleInfo.color, fontWeight: "600" }}>
                  {styleInfo.label}
                </Text>
              </View>
            ) : latestAssessment?.status === "ANALYZING" ? (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 3,
                  backgroundColor: "rgba(245,200,66,0.1)",
                  borderRadius: 6,
                  paddingHorizontal: 7,
                  paddingVertical: 2,
                }}
              >
                <ActivityIndicator
                  size="small"
                  color={ACCENT_AMBER}
                  style={{ transform: [{ scale: 0.6 }] }}
                />
                <Text style={{ fontSize: 10, color: ACCENT_AMBER, fontWeight: "600" }}>
                  Analyzing...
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
            marginLeft: 74,
          }}
        />
      ) : null}
    </Animated.View>
  );
}

function CreateProspectModal({
  visible,
  onClose,
  onCreated,
}: {
  visible: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [name, setName] = useState<string>("");
  const [nickname, setNickname] = useState<string>("");
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();

  const createMutation = useMutation({
    mutationFn: () =>
      api.post<Prospect>("/api/prospects", {
        name: name.trim(),
        nickname: nickname.trim() || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["prospects"] });
      setName("");
      setNickname("");
      onCreated();
    },
  });

  const handleClose = () => {
    setName("");
    setNickname("");
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <LinearGradient colors={[NAVY, "#0D1526"]} style={{ flex: 1 }}>
          {/* Handle bar */}
          <View style={{ alignItems: "center", paddingTop: 12, paddingBottom: 4 }}>
            <View
              style={{
                width: 36,
                height: 4,
                borderRadius: 2,
                backgroundColor: "rgba(255,255,255,0.2)",
              }}
            />
          </View>

          {/* Header */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingHorizontal: 20,
              paddingTop: 12,
              paddingBottom: 20,
            }}
          >
            <Pressable onPress={handleClose}>
              <Text style={{ color: PRIMARY, fontSize: 17 }}>Cancel</Text>
            </Pressable>
            <Text style={{ fontSize: 17, fontWeight: "600", color: TEXT_PRIMARY }}>
              New Profile
            </Text>
            <Pressable
              testID="create-prospect-button"
              onPress={() => createMutation.mutate()}
              disabled={!name.trim() || createMutation.isPending}
            >
              <Text
                style={{
                  color: !name.trim() || createMutation.isPending ? TEXT_SECONDARY : PRIMARY,
                  fontSize: 17,
                  fontWeight: "600",
                }}
              >
                {createMutation.isPending ? "Creating..." : "Create"}
              </Text>
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
            keyboardShouldPersistTaps="handled"
          >
            <View style={{ marginBottom: 16 }}>
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: "700",
                  color: TEXT_SECONDARY,
                  letterSpacing: 0.8,
                  textTransform: "uppercase",
                  marginBottom: 8,
                }}
              >
                Name *
              </Text>
              <TextInput
                testID="name-input"
                value={name}
                onChangeText={setName}
                placeholder="e.g. Alex Johnson"
                placeholderTextColor={TEXT_SECONDARY}
                style={{
                  backgroundColor: CARD_BG,
                  borderRadius: 14,
                  paddingHorizontal: 16,
                  paddingVertical: 14,
                  fontSize: 16,
                  color: TEXT_PRIMARY,
                  borderWidth: 1,
                  borderColor: name.trim() ? "rgba(79,142,247,0.4)" : BORDER,
                }}
                autoCapitalize="words"
                autoFocus
              />
            </View>

            <View style={{ marginBottom: 32 }}>
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: "700",
                  color: TEXT_SECONDARY,
                  letterSpacing: 0.8,
                  textTransform: "uppercase",
                  marginBottom: 8,
                }}
              >
                Nickname (optional)
              </Text>
              <TextInput
                testID="nickname-input"
                value={nickname}
                onChangeText={setNickname}
                placeholder="e.g. Alex"
                placeholderTextColor={TEXT_SECONDARY}
                style={{
                  backgroundColor: CARD_BG,
                  borderRadius: 14,
                  paddingHorizontal: 16,
                  paddingVertical: 14,
                  fontSize: 16,
                  color: TEXT_PRIMARY,
                  borderWidth: 1,
                  borderColor: BORDER,
                }}
                autoCapitalize="words"
              />
            </View>

            {createMutation.isError ? (
              <View
                style={{
                  backgroundColor: "rgba(255,107,107,0.1)",
                  borderRadius: 12,
                  padding: 12,
                  marginBottom: 16,
                }}
              >
                <Text style={{ color: DANGER, fontSize: 14 }}>
                  {createMutation.error instanceof Error
                    ? createMutation.error.message
                    : "Failed to create profile"}
                </Text>
              </View>
            ) : null}
          </ScrollView>
        </LinearGradient>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function ProspectsTab() {
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [showHidden, setShowHidden] = useState<boolean>(false);
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const { data: prospects, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ["prospects", { includeHidden: showHidden }],
    queryFn: () =>
      api.get<Prospect[]>(
        showHidden ? "/api/prospects?includeHidden=true" : "/api/prospects"
      ),
  });

  const hideMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/api/prospects/${id}/hide`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["prospects"] });
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
    },
  });

  const unhideMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/api/prospects/${id}/unhide`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["prospects"] });
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
    },
  });

  const handleLongPress = (prospect: Prospect) => {
    if (prospect.isHidden) {
      Alert.alert(prospect.name, "This profile is currently hidden.", [
        { text: "Cancel", style: "cancel" },
        { text: "Unhide Profile", onPress: () => unhideMutation.mutate(prospect.id) },
      ]);
    } else {
      Alert.alert(
        "Hide Profile",
        `Hide ${prospect.name}? They won't appear in your main list or sessions.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Hide Profile",
            style: "destructive",
            onPress: () => hideMutation.mutate(prospect.id),
          },
        ]
      );
    }
  };

  const visibleCount = showHidden
    ? (prospects?.length ?? 0)
    : (prospects?.filter((p) => !p.isHidden).length ?? 0);

  return (
    <View style={{ flex: 1, backgroundColor: NAVY }} testID="prospects-tab-screen">
      {isLoading ? (
        <View
          testID="loading-indicator"
          style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        >
          <ActivityIndicator color={PRIMARY} size="large" />
        </View>
      ) : (
        <ScrollView
          testID="prospects-list"
          contentContainerStyle={{ paddingBottom: 80 + insets.bottom }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={PRIMARY} />
          }
        >
          {/* Header */}
          <View
            style={{
              paddingHorizontal: 20,
              paddingTop: insets.top + 8,
              paddingBottom: 16,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "flex-start",
              }}
            >
              <View>
                <Text
                  style={{
                    fontSize: 34,
                    fontWeight: "700",
                    color: TEXT_PRIMARY,
                    letterSpacing: -0.5,
                  }}
                >
                  People
                </Text>
                <Text style={{ fontSize: 14, color: TEXT_SECONDARY, marginTop: 2 }}>
                  Prospect attachment profiles
                </Text>
              </View>

              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 }}>
                <Pressable
                  testID="toggle-hidden-button"
                  onPress={() => setShowHidden((v) => !v)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    backgroundColor: showHidden ? "rgba(138,155,191,0.15)" : "rgba(255,255,255,0.06)",
                    borderWidth: 1,
                    borderColor: showHidden ? "rgba(138,155,191,0.35)" : BORDER,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {showHidden ? (
                    <Eye size={15} color={TEXT_SECONDARY} />
                  ) : (
                    <EyeOff size={15} color={TEXT_SECONDARY} />
                  )}
                </Pressable>

                <Pressable
                  testID="add-prospect-button"
                  onPress={() => setShowCreateModal(true)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    backgroundColor: "rgba(79,142,247,0.15)",
                    borderWidth: 1,
                    borderColor: "rgba(79,142,247,0.3)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Plus size={17} color={PRIMARY} strokeWidth={2} />
                </Pressable>
              </View>
            </View>

            {(prospects?.length ?? 0) > 0 ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 }}>
                <View
                  style={{
                    alignSelf: "flex-start",
                    backgroundColor: "rgba(79,142,247,0.1)",
                    borderRadius: 20,
                    paddingHorizontal: 12,
                    paddingVertical: 5,
                    borderWidth: 1,
                    borderColor: "rgba(79,142,247,0.2)",
                  }}
                >
                  <Text style={{ fontSize: 12, color: PRIMARY, fontWeight: "600" }}>
                    {visibleCount} profile{visibleCount !== 1 ? "s" : ""}
                  </Text>
                </View>
                {showHidden ? (
                  <View
                    style={{
                      alignSelf: "flex-start",
                      backgroundColor: "rgba(138,155,191,0.1)",
                      borderRadius: 20,
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderWidth: 1,
                      borderColor: "rgba(138,155,191,0.2)",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <EyeOff size={10} color={TEXT_SECONDARY} />
                    <Text style={{ fontSize: 12, color: TEXT_SECONDARY, fontWeight: "600" }}>
                      Showing hidden
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>

          {/* Empty state */}
          {!prospects?.length ? (
            <View
              testID="empty-state"
              style={{ alignItems: "center", paddingHorizontal: 40, paddingTop: 24 }}
            >
              <View
                style={{
                  width: 84,
                  height: 84,
                  borderRadius: 26,
                  backgroundColor: "rgba(79,142,247,0.1)",
                  borderWidth: 1,
                  borderColor: "rgba(79,142,247,0.2)",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 20,
                }}
              >
                <Users size={36} color={PRIMARY} strokeWidth={1.5} />
              </View>
              <Text
                style={{
                  fontSize: 20,
                  fontWeight: "700",
                  color: TEXT_PRIMARY,
                  marginBottom: 8,
                  textAlign: "center",
                  letterSpacing: -0.3,
                }}
              >
                No profiles yet
              </Text>
              <Text
                style={{
                  fontSize: 14,
                  color: TEXT_SECONDARY,
                  textAlign: "center",
                  marginBottom: 28,
                  lineHeight: 21,
                }}
              >
                Add someone you're getting to know and track their attachment style over time.
              </Text>
              <Pressable
                testID="empty-add-button"
                onPress={() => setShowCreateModal(true)}
                style={{
                  backgroundColor: PRIMARY,
                  borderRadius: 50,
                  paddingVertical: 14,
                  paddingHorizontal: 28,
                }}
              >
                <Text style={{ color: "white", fontWeight: "700", fontSize: 15 }}>
                  Add First Profile
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={{ paddingHorizontal: 20 }}>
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
                Profiles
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
                {prospects?.map((item, index) => (
                  <ProspectRow
                    key={item.id}
                    prospect={item}
                    index={index}
                    onLongPress={handleLongPress}
                    isLast={index === (prospects?.length ?? 0) - 1}
                  />
                ))}
              </View>
            </View>
          )}
        </ScrollView>
      )}

      <CreateProspectModal
        visible={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreated={() => setShowCreateModal(false)}
      />
    </View>
  );
}
