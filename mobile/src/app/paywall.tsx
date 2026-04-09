import React, { useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Platform,
  Linking,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Check, X } from "lucide-react-native";
import type { PurchasesPackage } from "react-native-purchases";
import {
  useOfferings,
  usePurchasePackage,
  useRestorePurchases,
} from "@/lib/subscription/useSubscription";
import { PACKAGE_MONTHLY, PACKAGE_ANNUAL } from "@/lib/subscription/config";

const NAVY = "#0A0F1E";
const CARD_BG = "#131929";
const PRIMARY = "#4F8EF7";
const TEXT_PRIMARY = "#F0F4FF";
const TEXT_SECONDARY = "#8A9BBF";
const BORDER = "rgba(255,255,255,0.08)";
const ACCENT_AMBER = "#F5C842";

type PlanKey = "monthly" | "annual";

const MONTHLY_FEATURES = [
  "Unlimited sessions",
  "Full session history",
  "Insight reports",
  "AI analysis",
];

const ANNUAL_FEATURES = [
  "Unlimited sessions",
  "Full session history",
  "Insight reports",
  "AI analysis",
  "Priority processing",
  "Full archive access",
  "Advanced reports",
];

function FeatureRow({ text }: { text: string }) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        marginBottom: 8,
      }}
    >
      <View
        style={{
          width: 20,
          height: 20,
          borderRadius: 10,
          backgroundColor: "rgba(79,142,247,0.15)",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <Check size={12} color={PRIMARY} strokeWidth={2.5} />
      </View>
      <Text style={{ fontSize: 14, color: TEXT_PRIMARY, flex: 1 }}>{text}</Text>
    </View>
  );
}

/**
 * Extracts a human-readable free trial label from a RevenueCat package.
 * Returns null if there is no free trial on this package.
 *
 * Example outputs: "7-day free trial", "1-month free trial"
 */
function getTrialLabel(pkg: PurchasesPackage): string | null {
  const intro = pkg.product.introPrice;
  if (!intro || intro.price !== 0) return null;

  const units = intro.periodNumberOfUnits;
  const unit = (intro.periodUnit ?? "day").toLowerCase();
  const period = units === 1 ? unit : `${units}-${unit}`;
  return `${period} free trial`;
}

/**
 * Calculates the percentage savings of the annual plan compared to
 * paying monthly for 12 months. Returns 0 if the monthly price is 0.
 */
function getSavingsPercent(
  monthly: PurchasesPackage,
  annual: PurchasesPackage
): number {
  if (monthly.product.price === 0) return 0;
  const annualMonthlyEquiv = annual.product.price / 12;
  const savings =
    ((monthly.product.price - annualMonthlyEquiv) / monthly.product.price) *
    100;
  return Math.round(savings);
}

export default function PaywallScreen() {
  const [selectedPlan, setSelectedPlan] = useState<PlanKey>("annual");

  // ── RevenueCat data ─────────────────────────────────────────────────────
  const {
    data: offering,
    isLoading: offeringsLoading,
    isError: offeringsError,
  } = useOfferings();

  const purchaseMutation = usePurchasePackage();
  const restoreMutation = useRestorePurchases();

  // Extract the two packages from the current offering
  const monthlyPkg: PurchasesPackage | null =
    offering?.availablePackages.find(
      (p) => p.identifier === PACKAGE_MONTHLY
    ) ?? null;

  const annualPkg: PurchasesPackage | null =
    offering?.availablePackages.find(
      (p) => p.identifier === PACKAGE_ANNUAL
    ) ?? null;

  const selectedPkg = selectedPlan === "monthly" ? monthlyPkg : annualPkg;

  // ── Navigation helpers ──────────────────────────────────────────────────
  const handleClose = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(app)" as any);
    }
  };

  // ── Purchase / Restore handlers ─────────────────────────────────────────
  const handlePurchase = async () => {
    if (!selectedPkg) return;
    const customerInfo = await purchaseMutation.mutateAsync(selectedPkg);
    // null means user cancelled — stay on paywall
    if (customerInfo !== null) {
      handleClose();
    }
  };

  const handleRestore = () => {
    restoreMutation.mutate();
  };

  // ── Derived display values ───────────────────────────────────────────────
  const trialLabel = selectedPkg ? getTrialLabel(selectedPkg) : null;
  const trialButtonLabel = trialLabel
    ? `Start ${trialLabel.charAt(0).toUpperCase() + trialLabel.slice(1)}`
    : selectedPkg
      ? "Subscribe Now"
      : "Start Free Trial";

  const savingsPercent =
    monthlyPkg && annualPkg ? getSavingsPercent(monthlyPkg, annualPkg) : 33;

  const isActionLoading =
    purchaseMutation.isPending || restoreMutation.isPending;

  const packagesUnavailable =
    !offeringsLoading && !offeringsError && !monthlyPkg && !annualPkg;

  return (
    <LinearGradient colors={[NAVY, "#0D1526", "#0A1220"]} style={{ flex: 1 }}>
      <SafeAreaView
        style={{ flex: 1 }}
        edges={["top", "bottom"]}
        testID="paywall-screen"
      >
        {/* Close / back button */}
        <Pressable
          testID="paywall-close-button"
          onPress={handleClose}
          disabled={isActionLoading}
          style={{
            position: "absolute",
            top: 56,
            right: 24,
            zIndex: 10,
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: "rgba(255,255,255,0.08)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <X size={18} color={TEXT_SECONDARY} />
        </Pressable>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 24,
            paddingBottom: 40,
            maxWidth: 440,
            width: "100%",
            alignSelf: "center",
          }}
        >
          {/* ── Header ─────────────────────────────────────────────────── */}
          <View
            style={{
              alignItems: "center",
              marginTop: 32,
              marginBottom: 32,
            }}
          >
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: 18,
                backgroundColor: PRIMARY,
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 14,
                shadowColor: PRIMARY,
                shadowOpacity: 0.4,
                shadowRadius: 20,
                shadowOffset: { width: 0, height: 6 },
              }}
            >
              <Text style={{ fontSize: 32 }}>🌿</Text>
            </View>
            <Text
              style={{
                fontSize: 15,
                color: TEXT_SECONDARY,
                fontWeight: "600",
                letterSpacing: 0.5,
                marginBottom: 16,
              }}
            >
              Blue Orchard Insights
            </Text>
            <Text
              style={{
                fontSize: 30,
                fontWeight: "800",
                color: TEXT_PRIMARY,
                textAlign: "center",
                letterSpacing: -0.5,
                marginBottom: 10,
              }}
            >
              Unlock Full Access
            </Text>
            <Text
              style={{
                fontSize: 15,
                color: TEXT_SECONDARY,
                textAlign: "center",
                lineHeight: 22,
              }}
            >
              Continue your journey of self-discovery
            </Text>
          </View>

          {/* ── Loading state ───────────────────────────────────────────── */}
          {offeringsLoading ? (
            <View
              testID="offerings-loading"
              style={{
                backgroundColor: CARD_BG,
                borderRadius: 20,
                padding: 48,
                marginBottom: 28,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 1,
                borderColor: BORDER,
              }}
            >
              <ActivityIndicator color={PRIMARY} size="large" />
              <Text
                style={{ color: TEXT_SECONDARY, fontSize: 14, marginTop: 14 }}
              >
                Loading plans…
              </Text>
            </View>
          ) : offeringsError || packagesUnavailable ? (
            /* ── Error / empty state ──────────────────────────────────── */
            <View
              testID="offerings-error"
              style={{
                backgroundColor: CARD_BG,
                borderRadius: 20,
                padding: 28,
                marginBottom: 28,
                alignItems: "center",
                borderWidth: 1,
                borderColor: BORDER,
              }}
            >
              <Text style={{ fontSize: 32, marginBottom: 14 }}>📱</Text>
              <Text
                style={{
                  color: TEXT_PRIMARY,
                  fontSize: 16,
                  fontWeight: "700",
                  marginBottom: 8,
                  textAlign: "center",
                }}
              >
                {Platform.OS === "web" ? "Available on Mobile" : "Plans Unavailable"}
              </Text>
              <Text
                style={{
                  color: TEXT_SECONDARY,
                  fontSize: 14,
                  textAlign: "center",
                  lineHeight: 20,
                }}
              >
                {Platform.OS === "web"
                  ? "Subscriptions can be purchased in the iOS or Android app."
                  : "Could not load subscription plans. Please check your connection and try again."}
              </Text>
            </View>
          ) : (
            <>
              {/* ── Monthly Plan Card ──────────────────────────────────── */}
              {monthlyPkg ? (
                <Pressable
                  testID="monthly-plan-card"
                  onPress={() => setSelectedPlan("monthly")}
                  style={{
                    backgroundColor: CARD_BG,
                    borderRadius: 20,
                    padding: 20,
                    marginBottom: 14,
                    borderWidth: selectedPlan === "monthly" ? 2 : 1,
                    borderColor:
                      selectedPlan === "monthly"
                        ? PRIMARY
                        : "rgba(255,255,255,0.1)",
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 16,
                    }}
                  >
                    <View>
                      {/* Product title from RevenueCat, falls back to "Monthly" */}
                      <Text
                        style={{
                          fontSize: 18,
                          fontWeight: "700",
                          color: TEXT_PRIMARY,
                          marginBottom: 2,
                        }}
                      >
                        Monthly
                      </Text>
                      {/* Live price string from RevenueCat (e.g. "$9.99") */}
                      <Text
                        style={{
                          fontSize: 22,
                          fontWeight: "800",
                          color: TEXT_PRIMARY,
                        }}
                      >
                        {monthlyPkg.product.priceString}
                        <Text
                          style={{
                            fontSize: 14,
                            fontWeight: "500",
                            color: TEXT_SECONDARY,
                          }}
                        >
                          /month
                        </Text>
                      </Text>
                    </View>
                    {/* Selection radio */}
                    <View
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 12,
                        borderWidth: 2,
                        borderColor:
                          selectedPlan === "monthly"
                            ? PRIMARY
                            : "rgba(255,255,255,0.2)",
                        backgroundColor:
                          selectedPlan === "monthly" ? PRIMARY : "transparent",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {selectedPlan === "monthly" ? (
                        <View
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: 5,
                            backgroundColor: "white",
                          }}
                        />
                      ) : null}
                    </View>
                  </View>

                  <View
                    style={{
                      height: 1,
                      backgroundColor: BORDER,
                      marginBottom: 14,
                    }}
                  />

                  {MONTHLY_FEATURES.map((feature) => (
                    <FeatureRow key={feature} text={feature} />
                  ))}
                </Pressable>
              ) : null}

              {/* ── Annual Plan Card ───────────────────────────────────── */}
              {annualPkg ? (
                <Pressable
                  testID="annual-plan-card"
                  onPress={() => setSelectedPlan("annual")}
                  style={{
                    borderRadius: 20,
                    marginBottom: 28,
                    overflow: "hidden",
                  }}
                >
                  <LinearGradient
                    colors={
                      selectedPlan === "annual"
                        ? [
                            "rgba(79,142,247,0.18)",
                            "rgba(61,123,232,0.1)",
                          ]
                        : ["rgba(19,25,41,1)", "rgba(19,25,41,1)"]
                    }
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                      borderRadius: 20,
                      padding: 20,
                      borderWidth: selectedPlan === "annual" ? 2 : 1,
                      borderColor:
                        selectedPlan === "annual"
                          ? PRIMARY
                          : "rgba(255,255,255,0.1)",
                    }}
                  >
                    {/* Badge row */}
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        marginBottom: 10,
                      }}
                    >
                      <View>
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 8,
                            marginBottom: 2,
                          }}
                        >
                          {/* Product title from RevenueCat, falls back to "Annual" */}
                          <Text
                            style={{
                              fontSize: 18,
                              fontWeight: "700",
                              color: TEXT_PRIMARY,
                            }}
                          >
                            Annual
                          </Text>
                          <View
                            style={{
                              backgroundColor: "rgba(245,200,66,0.18)",
                              borderRadius: 20,
                              paddingHorizontal: 10,
                              paddingVertical: 3,
                              borderWidth: 1,
                              borderColor: "rgba(245,200,66,0.35)",
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 10,
                                fontWeight: "800",
                                color: ACCENT_AMBER,
                                letterSpacing: 0.8,
                              }}
                            >
                              BEST VALUE
                            </Text>
                          </View>
                        </View>
                        {/* Live price string from RevenueCat (e.g. "$79.99") */}
                        <Text
                          style={{
                            fontSize: 22,
                            fontWeight: "800",
                            color: TEXT_PRIMARY,
                          }}
                        >
                          {annualPkg.product.priceString}
                          <Text
                            style={{
                              fontSize: 14,
                              fontWeight: "500",
                              color: TEXT_SECONDARY,
                            }}
                          >
                            /year
                          </Text>
                        </Text>
                        {/* Savings badge — calculated from live prices */}
                        {monthlyPkg ? (
                          <Text
                            style={{
                              fontSize: 13,
                              color: ACCENT_AMBER,
                              marginTop: 2,
                              fontWeight: "600",
                            }}
                          >
                            Save {savingsPercent}% vs monthly
                          </Text>
                        ) : null}
                      </View>
                      {/* Selection radio */}
                      <View
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: 12,
                          borderWidth: 2,
                          borderColor:
                            selectedPlan === "annual"
                              ? PRIMARY
                              : "rgba(255,255,255,0.2)",
                          backgroundColor:
                            selectedPlan === "annual" ? PRIMARY : "transparent",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        {selectedPlan === "annual" ? (
                          <View
                            style={{
                              width: 10,
                              height: 10,
                              borderRadius: 5,
                              backgroundColor: "white",
                            }}
                          />
                        ) : null}
                      </View>
                    </View>

                    <View
                      style={{
                        height: 1,
                        backgroundColor: BORDER,
                        marginBottom: 14,
                      }}
                    />

                    {ANNUAL_FEATURES.map((feature) => (
                      <FeatureRow key={feature} text={feature} />
                    ))}
                  </LinearGradient>
                </Pressable>
              ) : null}
            </>
          )}

          {/* ── Free Trial CTA ─────────────────────────────────────────── */}
          <Pressable
            testID="free-trial-button"
            onPress={handlePurchase}
            disabled={isActionLoading || !selectedPkg}
            style={{
              borderRadius: 50,
              overflow: "hidden",
              marginBottom: 12,
              borderWidth: 2,
              borderColor: isActionLoading ? TEXT_SECONDARY : PRIMARY,
              paddingVertical: 17,
              alignItems: "center",
              justifyContent: "center",
              opacity: !selectedPkg && !offeringsLoading ? 0.4 : 1,
            }}
          >
            {purchaseMutation.isPending ? (
              <ActivityIndicator color={PRIMARY} />
            ) : (
              <Text
                style={{
                  color: isActionLoading ? TEXT_SECONDARY : PRIMARY,
                  fontWeight: "800",
                  fontSize: 17,
                  letterSpacing: -0.2,
                }}
              >
                {/* Label updates to reflect real trial period from RevenueCat */}
                {trialButtonLabel}
              </Text>
            )}
          </Pressable>

          {/* Divider */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginBottom: 12,
              gap: 12,
            }}
          >
            <View style={{ flex: 1, height: 1, backgroundColor: BORDER }} />
            <Text style={{ fontSize: 12, color: TEXT_SECONDARY }}>
              or subscribe now
            </Text>
            <View style={{ flex: 1, height: 1, backgroundColor: BORDER }} />
          </View>

          {/* ── Subscribe CTA ──────────────────────────────────────────── */}
          <Pressable
            testID="subscribe-button"
            onPress={handlePurchase}
            disabled={isActionLoading || !selectedPkg}
            style={{
              borderRadius: 50,
              overflow: "hidden",
              marginBottom: 14,
              opacity: !selectedPkg && !offeringsLoading ? 0.4 : 1,
            }}
          >
            <LinearGradient
              colors={
                isActionLoading
                  ? ["rgba(79,142,247,0.4)", "rgba(61,123,232,0.4)"]
                  : ["#5B9BFF", "#4F8EF7", "#3D7BE8"]
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{
                paddingVertical: 18,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {purchaseMutation.isPending ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text
                  style={{
                    color: "white",
                    fontWeight: "800",
                    fontSize: 17,
                    letterSpacing: -0.2,
                  }}
                >
                  Subscribe Now
                </Text>
              )}
            </LinearGradient>
          </Pressable>

          {/* ── Restore Purchase ───────────────────────────────────────── */}
          <Pressable
            testID="restore-purchase-button"
            onPress={handleRestore}
            disabled={isActionLoading}
            style={{
              alignItems: "center",
              paddingVertical: 12,
              marginBottom: 8,
            }}
          >
            {restoreMutation.isPending ? (
              <ActivityIndicator color={TEXT_SECONDARY} size="small" />
            ) : (
              <Text
                style={{
                  fontSize: 15,
                  color: TEXT_SECONDARY,
                  fontWeight: "500",
                }}
              >
                Restore Purchase
              </Text>
            )}
          </Pressable>

          {/* Legal note */}
          <Text
            style={{
              fontSize: 12,
              color: "rgba(138,155,191,0.5)",
              textAlign: "center",
              marginBottom: 8,
            }}
          >
            Cancel anytime · Secure payment
          </Text>
          <View style={{ flexDirection: "row", justifyContent: "center", gap: 16 }}>
            <Pressable onPress={() => Linking.openURL("https://legal.blueorchardinnovations.com/blue-orchard-insights/terms")}>
              <Text style={{ fontSize: 12, color: "rgba(138,155,191,0.5)", textDecorationLine: "underline" }}>
                Terms of Use
              </Text>
            </Pressable>
            <Pressable onPress={() => Linking.openURL("https://legal.blueorchardinnovations.com/blue-orchard-insights/privacy")}>
              <Text style={{ fontSize: 12, color: "rgba(138,155,191,0.5)", textDecorationLine: "underline" }}>
                Privacy Policy
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
