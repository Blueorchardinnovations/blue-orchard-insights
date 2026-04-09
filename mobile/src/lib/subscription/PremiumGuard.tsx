/**
 * PremiumGuard
 *
 * Wraps premium-only content. Access is granted when either:
 *   1. RevenueCat reports an active `premium_access` entitlement, OR
 *   2. The backend reports the user is in "trial" or "active" status.
 *
 * This dual-check means users in the 7-day free trial always have access,
 * and paying subscribers are validated via RevenueCat.
 *
 * While the status is being resolved a loading spinner is shown.
 * Once resolved without access the user is redirected to /paywall.
 */

import React, { useEffect } from "react";
import { View, ActivityIndicator } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useIsPremium } from "./useSubscription";
import { api } from "@/lib/api/api";

type BackendSubscription = {
  status: "trial" | "active" | "expired_trial" | "expired_subscription";
};

export function PremiumGuard({ children }: { children: React.ReactNode }) {
  // ── RevenueCat check ──────────────────────────────────────────────────────
  // undefined = still loading, false = no access, true = has premium_access
  const rcIsPremium = useIsPremium();

  // ── Backend trial / subscription check ───────────────────────────────────
  // Reuses the cached "subscription" query already used by the Account screen.
  const { data: subscription, isLoading: backendLoading } = useQuery({
    queryKey: ["subscription"],
    queryFn: () => api.get<BackendSubscription>("/api/subscription"),
    staleTime: 1000 * 60 * 2,
  });

  const backendIsActive =
    subscription?.status === "trial" || subscription?.status === "active";

  // Still waiting on either check
  const isLoading = rcIsPremium === undefined || backendLoading;

  // Access granted if either source confirms access
  const hasAccess = !isLoading && (rcIsPremium === true || backendIsActive);
  const isDenied = !isLoading && !hasAccess;

  // Redirect to paywall when access is denied
  useEffect(() => {
    if (isDenied) {
      router.replace("/paywall");
    }
  }, [isDenied]);

  if (isLoading || isDenied) {
    return (
      <View
        testID="premium-guard-loading"
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#0A0F1E",
        }}
      >
        <ActivityIndicator color="#4F8EF7" size="large" />
      </View>
    );
  }

  return <>{children}</>;
}
