import React, { useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Alert,
  StyleSheet,
} from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withRepeat,
  withSequence,
  withTiming,
  FadeInDown,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { api } from "@/lib/api/api";
import { track } from "@/lib/track";
import { useSession } from "@/lib/auth/use-session";
import type { AppSession, SessionStatus } from "@/types/session";
import {
  Plus,
  FileText,
  HelpCircle,
  BookOpen,
  Heart,
  ChevronRight,
  Users,
  Mic2,
} from "lucide-react-native";
import type { Prospect } from "@/types/prospect";

type SubscriptionData = {
  status: "trial" | "active" | "expired_trial" | "expired_subscription";
  trialStartedAt: string | null;
  trialDaysLeft: number | null;
  planType: "monthly" | "annual" | null;
  currentPeriodEnd: string | null;
  subscriptionId: string | null;
};

function formatDate(dateStr: string): string {
  try {
    const [year, month, day] = dateStr.split("T")[0].split("-").map(Number);
    const months = [
      "Jan","Feb","Mar","Apr","May","Jun",
      "Jul","Aug","Sep","Oct","Nov","Dec",
    ];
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

const STATUS_CONFIG: Record<
  SessionStatus,
  { label: string; color: string; bg: string }
> = {
  CREATED: { label: "Created", color: TEXT_SECONDARY, bg: "rgba(138,155,191,0.12)" },
  UPLOADED: { label: "Uploaded", color: PRIMARY, bg: "rgba(79,142,247,0.12)" },
  TRANSCRIBING: { label: "Transcribing…", color: ACCENT_AMBER, bg: "rgba(245,200,66,0.12)" },
  TRANSCRIBED: { label: "Transcribed", color: ACCENT_GREEN, bg: "rgba(82,217,160,0.12)" },
  COMPLETE: { label: "Complete", color: ACCENT_GREEN, bg: "rgba(82,217,160,0.12)" },
  ERROR: { label: "Error", color: DANGER, bg: "rgba(255,107,107,0.12)" },
};

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function SessionRow({
  session,
  onDelete,
  index,
  isLast,
}: {
  session: AppSession;
  onDelete: (id: string) => void;
  index: number;
  isLast: boolean;
}) {
  const config = STATUS_CONFIG[session.status] ?? STATUS_CONFIG.CREATED;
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

  const handleDelete = () => {
    Alert.alert(
      "Delete Session",
      "This will permanently delete the session, transcript, and all generated content.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => onDelete(session.id) },
      ]
    );
  };

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 50).duration(280)}
      style={animStyle}
    >
      <Pressable
        testID="session-card"
        onPress={() =>
          router.push({ pathname: "/session/[id]" as any, params: { id: session.id } })
        }
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={({ pressed }) => ({
          backgroundColor: pressed ? "rgba(255,255,255,0.04)" : "transparent",
          paddingHorizontal: 16,
          paddingVertical: 14,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
        })}
      >
        {/* Color dot */}
        <View
          style={{
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: config.color,
            flexShrink: 0,
          }}
        />

        {/* Content */}
        <View style={{ flex: 1 }}>
          <Text
            style={{
              fontSize: 15,
              fontWeight: "600",
              color: TEXT_PRIMARY,
              letterSpacing: -0.2,
              marginBottom: 3,
            }}
            numberOfLines={1}
          >
            {session.title}
          </Text>
          <Text style={{ fontSize: 12, color: TEXT_SECONDARY, marginBottom: 6 }}>
            {formatDate(session.sessionDate)}
          </Text>

          {/* Chips */}
          <View style={{ flexDirection: "row", gap: 5, flexWrap: "wrap" }}>
            <View
              style={{
                backgroundColor: config.bg,
                borderRadius: 6,
                paddingHorizontal: 7,
                paddingVertical: 2,
              }}
            >
              <Text style={{ fontSize: 10, color: config.color, fontWeight: "600" }}>
                {config.label}
              </Text>
            </View>
            {session.transcript ? (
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
                <FileText size={8} color={PRIMARY} />
                <Text style={{ fontSize: 10, color: PRIMARY, fontWeight: "500" }}>T</Text>
              </View>
            ) : null}
            {session.suggestions ? (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 3,
                  backgroundColor: "rgba(82,217,160,0.1)",
                  borderRadius: 6,
                  paddingHorizontal: 7,
                  paddingVertical: 2,
                }}
              >
                <HelpCircle size={8} color={ACCENT_GREEN} />
                <Text style={{ fontSize: 10, color: ACCENT_GREEN, fontWeight: "500" }}>Q</Text>
              </View>
            ) : null}
            {session.debrief ? (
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
                <BookOpen size={8} color={ACCENT_AMBER} />
                <Text style={{ fontSize: 10, color: ACCENT_AMBER, fontWeight: "500" }}>D</Text>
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
            marginLeft: 36,
          }}
        />
      ) : null}
    </Animated.View>
  );
}

function ProcessingBanner({ count, onPress }: { count: number; onPress: () => void }) {
  const opacity = useSharedValue(0.5);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 800 }),
        withTiming(0.5, { duration: 800 })
      ),
      -1,
      false
    );
  }, []);

  const dotStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Pressable
      testID="processing-banner"
      onPress={onPress}
      style={{
        backgroundColor: "rgba(245,200,66,0.08)",
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: 10,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        borderWidth: 1,
        borderColor: "rgba(245,200,66,0.2)",
        marginBottom: 12,
      }}
    >
      <ActivityIndicator size="small" color={ACCENT_AMBER} testID="processing-spinner" />
      <Text style={{ flex: 1, fontSize: 13, color: ACCENT_AMBER, fontWeight: "600" }}>
        {count} session{count !== 1 ? "s" : ""} processing...
      </Text>
      <Animated.View
        style={[{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: ACCENT_AMBER }, dotStyle]}
      />
    </Pressable>
  );
}

export default function SessionsTab() {
  const { data: sessionData } = useSession();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const { data: sessions, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ["sessions"],
    queryFn: () => api.get<AppSession[]>("/api/sessions"),
    refetchInterval: (query) => {
      const data = query.state.data as AppSession[] | undefined;
      const hasProcessing = data?.some(
        (s) => s.status === "TRANSCRIBING" || s.status === "UPLOADED"
      );
      return hasProcessing ? 5000 : false;
    },
  });

  const { data: prospects } = useQuery({
    queryKey: ["prospects"],
    queryFn: () => api.get<Prospect[]>("/api/prospects"),
  });

  const { data: subscription } = useQuery({
    queryKey: ["subscription"],
    queryFn: () => api.get<SubscriptionData>("/api/subscription"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/sessions/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["sessions"] }),
  });

  const isExpired =
    subscription?.status === "expired_trial" ||
    subscription?.status === "expired_subscription";
  const isTrial = subscription?.status === "trial";

  const userName = sessionData?.user?.name ?? "";
  const firstName = userName.split(" ")[0] ?? "";
  const processingSessions = (sessions ?? []).filter(
    (s) => s.status === "TRANSCRIBING" || s.status === "UPLOADED"
  );

  return (
    <View style={{ flex: 1, backgroundColor: NAVY }} testID="sessions-tab-screen">
      {isLoading ? (
        <View
          testID="loading-indicator"
          style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        >
          <ActivityIndicator color={PRIMARY} size="large" />
        </View>
      ) : (
        <ScrollView
          testID="sessions-list"
          contentContainerStyle={{ paddingBottom: 80 + insets.bottom }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={PRIMARY} />
          }
        >
          {/* Large iOS-style header */}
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
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 6 }}>
                  <View
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 7,
                      backgroundColor: PRIMARY,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ fontSize: 12 }}>🌿</Text>
                  </View>
                  <Text style={{ fontSize: 12, color: TEXT_SECONDARY, fontWeight: "500" }}>
                    Blue Orchard
                  </Text>
                </View>
                <Text
                  style={{
                    fontSize: 34,
                    fontWeight: "700",
                    color: TEXT_PRIMARY,
                    letterSpacing: -0.5,
                    marginBottom: 2,
                  }}
                >
                  Sessions
                </Text>
                <Text style={{ fontSize: 14, color: TEXT_SECONDARY }}>
                  {getGreeting()}{firstName ? `, ${firstName}` : ""}
                </Text>
              </View>

              {!isExpired ? (
                <Pressable
                  testID="new-session-button"
                  onPress={() => router.push("/new-session" as any)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    backgroundColor: "rgba(79,142,247,0.15)",
                    borderWidth: 1,
                    borderColor: "rgba(79,142,247,0.3)",
                    alignItems: "center",
                    justifyContent: "center",
                    marginTop: 4,
                  }}
                >
                  <Plus size={19} color={PRIMARY} strokeWidth={2} />
                </Pressable>
              ) : null}
            </View>

            {(sessions?.length ?? 0) > 0 ? (
              <View
                style={{
                  marginTop: 12,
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
                  {sessions?.length} session{sessions?.length !== 1 ? "s" : ""}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Subscription / trial banner */}
          {(isTrial || isExpired) && subscription ? (
            <View
              testID="subscription-banner"
              style={{
                marginHorizontal: 20,
                marginBottom: 12,
                backgroundColor: isExpired ? "rgba(255,107,107,0.08)" : "rgba(245,200,66,0.08)",
                borderRadius: 14,
                paddingHorizontal: 14,
                paddingVertical: 10,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                borderWidth: 1,
                borderColor: isExpired ? "rgba(255,107,107,0.25)" : "rgba(245,200,66,0.25)",
              }}
            >
              <Text
                style={{
                  flex: 1,
                  fontSize: 13,
                  color: isExpired ? DANGER : ACCENT_AMBER,
                  fontWeight: "600",
                }}
              >
                {isExpired
                  ? "Trial ended. Subscribe for full access."
                  : `Free trial: ${subscription.trialDaysLeft ?? 0} day${subscription.trialDaysLeft !== 1 ? "s" : ""} remaining`}
              </Text>
              <Pressable
                testID="subscription-banner-cta"
                onPress={() => router.push("/paywall" as any)}
                style={{
                  backgroundColor: isExpired ? DANGER : ACCENT_AMBER,
                  borderRadius: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                }}
              >
                <Text style={{ fontSize: 12, color: NAVY, fontWeight: "700" }}>Subscribe</Text>
              </Pressable>
            </View>
          ) : null}

          {/* Processing banner */}
          {processingSessions.length > 0 ? (
            <View style={{ marginHorizontal: 20 }}>
              <ProcessingBanner count={processingSessions.length} onPress={refetch} />
            </View>
          ) : null}

          {/* Quick action cards */}
          {!isExpired ? (
            <View style={{ paddingHorizontal: 20, gap: 10, marginBottom: 20 }}>
              <Pressable
                onPress={() => { track("tap_know_your_attachment_style", undefined, "home"); router.navigate("/(tabs)/attachment" as any); }}
                style={{ borderRadius: 14, overflow: "hidden" }}
              >
                <LinearGradient
                  colors={["#FF6B9D", "#FF8C61"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{ padding: 14, flexDirection: "row", alignItems: "center", gap: 12 }}
                >
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 11,
                      backgroundColor: "rgba(255,255,255,0.2)",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Heart size={17} color="white" fill="white" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: "700", color: "white", letterSpacing: -0.2 }}>
                      Know Your Attachment Style
                    </Text>
                    <Text style={{ fontSize: 12, color: "rgba(255,255,255,0.75)", marginTop: 1 }}>
                      Understand how you connect
                    </Text>
                  </View>
                  <ChevronRight size={15} color="rgba(255,255,255,0.7)" />
                </LinearGradient>
              </Pressable>

              <Pressable
                onPress={() => { track("tap_prospect_profiles", undefined, "home"); router.push("/prospects" as any); }}
                style={{ borderRadius: 14, overflow: "hidden" }}
              >
                <LinearGradient
                  colors={["#E85D8A", "#C0404F"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{ padding: 14, flexDirection: "row", alignItems: "center", gap: 12 }}
                >
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 11,
                      backgroundColor: "rgba(255,255,255,0.2)",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Users size={17} color="white" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: "700", color: "white", letterSpacing: -0.2 }}>
                      Prospect Profiles
                    </Text>
                    <Text style={{ fontSize: 12, color: "rgba(255,255,255,0.75)", marginTop: 1 }}>
                      {(prospects?.length ?? 0) > 0
                        ? `${prospects?.length} profile${(prospects?.length ?? 0) !== 1 ? "s" : ""}`
                        : "Track their attachment style"}
                    </Text>
                  </View>
                  <ChevronRight size={15} color="rgba(255,255,255,0.7)" />
                </LinearGradient>
              </Pressable>
            </View>
          ) : null}

          {/* Sessions list */}
          {(sessions?.length ?? 0) === 0 ? (
            <View style={{ alignItems: "center", paddingHorizontal: 40, paddingTop: 24 }}>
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
                <Mic2 size={36} color={PRIMARY} strokeWidth={1.5} />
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
                No sessions yet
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
                Upload a conversation recording to start reflecting on what matters most.
              </Text>
              {!isExpired ? (
                <Pressable
                  onPress={() => router.push("/new-session" as any)}
                  style={{
                    backgroundColor: PRIMARY,
                    borderRadius: 50,
                    paddingVertical: 14,
                    paddingHorizontal: 28,
                  }}
                >
                  <Text style={{ color: "white", fontWeight: "700", fontSize: 15 }}>
                    Start Your First Session
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => { track("tap_know_your_attachment_style", undefined, "home"); router.navigate("/(tabs)/attachment" as any); }}
                  style={{
                    backgroundColor: "#FF6B9D",
                    borderRadius: 50,
                    paddingVertical: 14,
                    paddingHorizontal: 28,
                  }}
                >
                  <Text style={{ color: "white", fontWeight: "700", fontSize: 15 }}>
                    Redo Attachment Analysis
                  </Text>
                </Pressable>
              )}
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
                Your Sessions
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
                {sessions?.map((item, index) => (
                  <SessionRow
                    key={item.id}
                    session={item}
                    onDelete={(id) => deleteMutation.mutate(id)}
                    index={index}
                    isLast={index === (sessions?.length ?? 0) - 1}
                  />
                ))}
              </View>
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}
