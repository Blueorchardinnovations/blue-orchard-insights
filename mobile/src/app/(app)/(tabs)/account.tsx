import React from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  Linking,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/api";
import { authClient } from "@/lib/auth/auth-client";
import { useSession, useInvalidateSession } from "@/lib/auth/use-session";
import { useRestorePurchases } from "@/lib/subscription/useSubscription";
import {
  ChevronRight,
  // User, Bell — commented out (Profile Settings / Notifications not yet implemented)
  Shield,
  FileText,
  // Receipt — commented out (Billing History not yet implemented)
  HelpCircle,
  MessageCircle,
  Star,
  CreditCard,
  RotateCcw,
  LogOut,
  Activity,
} from "lucide-react-native";

const NAVY = "#0A0F1E";
const CARD_BG = "#131929";
const PRIMARY = "#4F8EF7";
const TEXT_PRIMARY = "#F0F4FF";
const TEXT_SECONDARY = "#8A9BBF";
const BORDER = "rgba(255,255,255,0.08)";
const ACCENT_GREEN = "#52D9A0";
const DANGER = "#FF6B6B";

const APP_STORE_ID = "6761506338";

type SubscriptionData = {
  status: "trial" | "active" | "expired_trial" | "expired_subscription";
  trialStartedAt: string | null;
  trialDaysLeft: number | null;
  planType: "monthly" | "annual" | null;
  currentPeriodEnd: string | null;
  subscriptionId: string | null;
};

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "—";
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

function SectionRow({
  icon,
  label,
  value,
  onPress,
  isLast = false,
  labelColor = TEXT_PRIMARY,
  showChevron = true,
  testID,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string;
  onPress?: () => void;
  isLast?: boolean;
  labelColor?: string;
  showChevron?: boolean;
  testID?: string;
}) {
  return (
    <>
      <Pressable
        testID={testID}
        onPress={onPress}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          paddingVertical: 14,
          paddingHorizontal: 16,
          backgroundColor: pressed ? "rgba(255,255,255,0.03)" : "transparent",
        })}
      >
        <View
          style={{
            width: 32,
            height: 32,
            borderRadius: 9,
            backgroundColor: "rgba(255,255,255,0.06)",
            alignItems: "center",
            justifyContent: "center",
            marginRight: 14,
            flexShrink: 0,
          }}
        >
          {icon}
        </View>
        <Text style={{ flex: 1, fontSize: 15, color: labelColor, fontWeight: "500" }}>
          {label}
        </Text>
        {value ? (
          <Text style={{ fontSize: 13, color: TEXT_SECONDARY, marginRight: 8 }}>{value}</Text>
        ) : null}
        {showChevron ? <ChevronRight size={15} color={TEXT_SECONDARY} /> : null}
      </Pressable>
      {!isLast ? (
        <View
          style={{
            height: StyleSheet.hairlineWidth,
            backgroundColor: BORDER,
            marginLeft: 62,
          }}
        />
      ) : null}
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: 28 }}>
      <Text
        style={{
          fontSize: 11,
          fontWeight: "700",
          color: TEXT_SECONDARY,
          letterSpacing: 0.8,
          textTransform: "uppercase",
          marginBottom: 8,
          paddingHorizontal: 4,
        }}
      >
        {title}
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
        {children}
      </View>
    </View>
  );
}

export default function AccountTab() {
  const { data: session } = useSession();
  const invalidateSession = useInvalidateSession();
  const insets = useSafeAreaInsets();

  const { data: subscription, isLoading: subLoading } = useQuery({
    queryKey: ["subscription"],
    queryFn: () => api.get<SubscriptionData>("/api/subscription"),
  });

  const restoreMutation = useRestorePurchases();

  const userName = session?.user?.name ?? "";
  const userEmail = session?.user?.email ?? "";
  const firstLetter =
    userName.charAt(0).toUpperCase() ||
    userEmail.charAt(0).toUpperCase() ||
    "U";

  const planLabel = (() => {
    if (!subscription) return "Free Trial";
    if (subscription.status === "active") {
      return subscription.planType === "annual" ? "Annual Plan" : "Monthly Plan";
    }
    if (subscription.status === "trial") return "Free Trial";
    return "Expired";
  })();

  const handleSignOut = async () => {
    await authClient.signOut();
    await invalidateSession();
    router.replace("/signed-out");
  };

  const handleContactSupport = () => {
    Linking.openURL("https://legal.blueorchardinnovations.com/support");
  };

  const handleHelpFAQ = () => {
    Linking.openURL("https://legal.blueorchardinnovations.com/blue-orchard-insights/faqs");
  };

  const handleTerms = () => {
    Linking.openURL("https://legal.blueorchardinnovations.com/blue-orchard-insights/terms");
  };

  const handleRateApp = () => {
    const url = APP_STORE_ID
      ? `https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`
      : "https://apps.apple.com/search?term=BlueOrchard+Insights";
    Linking.openURL(url);
  };

  const handlePrivacyPolicy = () => {
    Linking.openURL("https://legal.blueorchardinnovations.com/blue-orchard-insights/privacy");
  };

  const statusBadge = (() => {
    const s = subscription?.status ?? "trial";
    if (s === "active") return { label: "Pro", color: PRIMARY, bg: "rgba(79,142,247,0.12)" };
    if (s === "trial")
      return { label: "Free Trial", color: ACCENT_GREEN, bg: "rgba(82,217,160,0.12)" };
    return { label: "Expired", color: DANGER, bg: "rgba(255,107,107,0.12)" };
  })();

  return (
    <View style={{ flex: 1, backgroundColor: NAVY }} testID="account-tab-screen">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: 80 + insets.bottom,
        }}
      >
        {/* Header */}
        <View style={{ paddingTop: insets.top + 8, paddingBottom: 20, paddingHorizontal: 4 }}>
          <Text
            style={{
              fontSize: 34,
              fontWeight: "700",
              color: TEXT_PRIMARY,
              letterSpacing: -0.5,
            }}
          >
            Account
          </Text>
          <Text style={{ fontSize: 14, color: TEXT_SECONDARY, marginTop: 2 }}>
            Settings & preferences
          </Text>
        </View>

        {/* Profile card */}
        <View
          style={{
            backgroundColor: CARD_BG,
            borderRadius: 20,
            padding: 20,
            marginBottom: 28,
            borderWidth: 1,
            borderColor: BORDER,
            flexDirection: "row",
            alignItems: "center",
            gap: 16,
          }}
          testID="user-header-card"
        >
          <LinearGradient
            colors={["#5B9BFF", "#4F8EF7"]}
            style={{
              width: 60,
              height: 60,
              borderRadius: 30,
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Text style={{ fontSize: 24, fontWeight: "800", color: "white" }}>
              {firstLetter}
            </Text>
          </LinearGradient>

          <View style={{ flex: 1 }}>
            {userName ? (
              <Text
                style={{ fontSize: 17, fontWeight: "700", color: TEXT_PRIMARY, marginBottom: 2 }}
              >
                {userName}
              </Text>
            ) : null}
            <Text style={{ fontSize: 13, color: TEXT_SECONDARY, marginBottom: 10 }}>
              {userEmail}
            </Text>
            {/* Edit Profile button — commented out until implemented before publishing */}
            {/* <Pressable
              testID="edit-profile-button"
              onPress={handleComingSoon}
              style={{
                alignSelf: "flex-start",
                backgroundColor: "rgba(79,142,247,0.1)",
                borderRadius: 8,
                paddingHorizontal: 11,
                paddingVertical: 5,
                borderWidth: 1,
                borderColor: "rgba(79,142,247,0.2)",
              }}
            >
              <Text style={{ fontSize: 12, color: PRIMARY, fontWeight: "600" }}>
                Edit Profile
              </Text>
            </Pressable> */}
          </View>
        </View>

        {/* Subscription status card */}
        <View
          style={{
            backgroundColor: CARD_BG,
            borderRadius: 20,
            padding: 18,
            marginBottom: 28,
            borderWidth: 1,
            borderColor: BORDER,
          }}
          testID="subscription-status-card"
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 12,
            }}
          >
            <Text style={{ fontSize: 16, fontWeight: "700", color: TEXT_PRIMARY }}>
              Subscription
            </Text>
            {subLoading ? (
              <ActivityIndicator color={PRIMARY} size="small" testID="subscription-loading" />
            ) : (
              <View
                style={{
                  backgroundColor: statusBadge.bg,
                  borderRadius: 20,
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: "700", color: statusBadge.color }}>
                  {statusBadge.label}
                </Text>
              </View>
            )}
          </View>

          {subscription?.status === "trial" && subscription.trialDaysLeft != null ? (
            <Text style={{ fontSize: 13, color: TEXT_SECONDARY, marginBottom: 12 }}>
              {subscription.trialDaysLeft} day{subscription.trialDaysLeft !== 1 ? "s" : ""}{" "}
              remaining in free trial
            </Text>
          ) : null}

          {subscription?.status === "active" ? (
            <View style={{ marginBottom: 12 }}>
              <Text style={{ fontSize: 13, color: TEXT_SECONDARY }}>
                {subscription.planType === "annual" ? "Annual Plan" : "Monthly Plan"}
              </Text>
              {subscription.currentPeriodEnd ? (
                <Text style={{ fontSize: 13, color: TEXT_SECONDARY, marginTop: 2 }}>
                  Next billing: {formatDate(subscription.currentPeriodEnd)}
                </Text>
              ) : null}
            </View>
          ) : null}

          {subscription?.status === "expired_trial" ||
          subscription?.status === "expired_subscription" ? (
            <Text style={{ fontSize: 13, color: TEXT_SECONDARY, marginBottom: 12 }}>
              Your subscription has expired. Upgrade to continue.
            </Text>
          ) : null}

          <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: BORDER, marginBottom: 14 }} />

          <Pressable
            testID="manage-subscription-button"
            onPress={() => router.push("/paywall" as any)}
            style={{
              backgroundColor:
                subscription?.status === "active"
                  ? "rgba(79,142,247,0.1)"
                  : PRIMARY,
              borderRadius: 12,
              paddingVertical: 12,
              alignItems: "center",
              borderWidth: subscription?.status === "active" ? 1 : 0,
              borderColor: "rgba(79,142,247,0.3)",
            }}
          >
            <Text
              style={{
                fontSize: 15,
                fontWeight: "700",
                color: subscription?.status === "active" ? PRIMARY : "white",
              }}
            >
              {subscription?.status === "active" ? "Manage Subscription" : "Upgrade Now"}
            </Text>
          </Pressable>
        </View>

        {/* Account section — rows commented out until implemented before publishing */}
        {/* <Section title="Account">
          <SectionRow
            testID="profile-settings-row"
            icon={<User size={15} color={PRIMARY} />}
            label="Profile Settings"
            onPress={handleComingSoon}
          />
          <SectionRow
            testID="notification-preferences-row"
            icon={<Bell size={15} color={PRIMARY} />}
            label="Notification Preferences"
            onPress={handleComingSoon}
          />
          <SectionRow
            testID="privacy-security-row"
            icon={<Shield size={15} color={PRIMARY} />}
            label="Privacy & Security"
            onPress={handleComingSoon}
            isLast
          />
        </Section> */}

        {/* Subscription section */}
        <Section title="Subscription">
          <SectionRow
            testID="current-plan-row"
            icon={<CreditCard size={15} color={PRIMARY} />}
            label="Current Plan"
            value={planLabel}
            onPress={() => router.push("/paywall" as any)}
          />
          {/* Billing History — commented out until implemented before publishing */}
          {/* <SectionRow
            testID="billing-history-row"
            icon={<Receipt size={15} color={PRIMARY} />}
            label="Billing History"
            onPress={handleComingSoon}
          /> */}
          <SectionRow
            testID="restore-purchases-row"
            icon={<RotateCcw size={15} color={PRIMARY} />}
            label="Restore Purchases"
            onPress={() => restoreMutation.mutate()}
            isLast={true}
          />
        </Section>

        <Section title="Legal">
          <SectionRow
            testID="privacy-policy-row"
            icon={<Shield size={15} color={PRIMARY} />}
            label="Privacy Policy"
            onPress={handlePrivacyPolicy}
          />
          <SectionRow
            testID="terms-row"
            icon={<FileText size={15} color={PRIMARY} />}
            label="Terms & Conditions"
            onPress={handleTerms}
            isLast
          />
        </Section>

        {/* Support section — rows commented out until implemented before publishing */}
        <Section title="Support">
          <SectionRow
            testID="help-faq-row"
            icon={<HelpCircle size={15} color={PRIMARY} />}
            label="Help & FAQ"
            onPress={handleHelpFAQ}
          />
          <SectionRow
            testID="contact-support-row"
            icon={<MessageCircle size={15} color={PRIMARY} />}
            label="Contact Support"
            onPress={handleContactSupport}
          />
          <SectionRow
            testID="rate-app-row"
            icon={<Star size={15} color={PRIMARY} />}
            label="Rate Blue Orchard Insights"
            onPress={handleRateApp}
            isLast
          />
        </Section>

        {/* Debug section — commented out before publishing (developer tool, not for end users) */}
        {/* <Section title="Debug">
          <SectionRow
            testID="event-log-row"
            icon={<Activity size={15} color={TEXT_SECONDARY} />}
            label="Event Log"
            onPress={() => router.push("/event-log" as any)}
            isLast
          />
        </Section> */}

        {/* Danger zone */}
        <Section title="Danger Zone">
          <SectionRow
            testID="sign-out-row"
            icon={<LogOut size={15} color={DANGER} />}
            label="Sign Out"
            labelColor={DANGER}
            showChevron={false}
            onPress={handleSignOut}
            isLast
          />
        </Section>
      </ScrollView>
    </View>
  );
}
