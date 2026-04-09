/**
 * RevenueCat Subscription Hooks
 *
 * React Query-based hooks for all subscription operations.
 * Import these in your screens — never call revenuecatClient directly from UI.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert } from "react-native";
import type { PurchasesPackage, CustomerInfo } from "react-native-purchases";
import {
  getOfferings,
  purchasePackage,
  restorePurchases,
  getCustomerInfo,
  isRevenueCatEnabled,
} from "@/lib/revenuecatClient";
import { ENTITLEMENT_ID, OFFERING_ID } from "./config";

// ─── Query Keys ───────────────────────────────────────────────────────────────

export const subscriptionKeys = {
  offerings: ["rc-offerings"] as const,
  customerInfo: ["rc-customer-info"] as const,
};

// ─── Offerings ────────────────────────────────────────────────────────────────

/**
 * Fetches the RevenueCat offering configured in config.ts (OFFERING_ID).
 * Falls back to the "current" offering if the specific one isn't found.
 *
 * Returns null when RevenueCat is not configured or the fetch fails.
 */
export function useOfferings() {
  return useQuery({
    queryKey: subscriptionKeys.offerings,
    queryFn: async () => {
      const result = await getOfferings();
      if (!result.ok) return null;
      // Prefer the named offering, fall back to current
      return result.data.all[OFFERING_ID] ?? result.data.current ?? null;
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
    retry: 2,
  });
}

// ─── Customer Info ────────────────────────────────────────────────────────────

/**
 * Fetches RevenueCat CustomerInfo (active entitlements, expiry dates, etc.).
 * Returns null when RevenueCat is not configured or the fetch fails.
 */
export function useCustomerInfo() {
  return useQuery({
    queryKey: subscriptionKeys.customerInfo,
    queryFn: async () => {
      const result = await getCustomerInfo();
      return result.ok ? result.data : null;
    },
    staleTime: 1000 * 60 * 2, // 2 minutes
    retry: 2,
  });
}

/**
 * Returns true when the user has an active `premium_access` entitlement in RevenueCat.
 * Returns undefined while the check is still loading.
 * Returns false when RevenueCat is not configured (no crash, just no access).
 */
export function useIsPremium(): boolean | undefined {
  const { data: customerInfo, isLoading } = useCustomerInfo();

  // If RevenueCat is not set up, treat as not premium (backend trial handles access)
  if (!isRevenueCatEnabled()) return false;
  if (isLoading) return undefined;
  if (!customerInfo) return false;

  // ⬇️  ENTITLEMENT_ID is set in src/lib/subscription/config.ts
  return Boolean(customerInfo.entitlements.active[ENTITLEMENT_ID]);
}

// ─── Purchase ─────────────────────────────────────────────────────────────────

/**
 * useMutation hook for purchasing a RevenueCat package.
 *
 * - Silently ignores user cancellations (no error alert shown).
 * - Shows an Alert for real errors.
 * - On success, updates the cached CustomerInfo immediately.
 *
 * Usage:
 *   const purchase = usePurchasePackage();
 *   const info = await purchase.mutateAsync(pkg);  // returns null on cancel
 */
export function usePurchasePackage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (pkg: PurchasesPackage): Promise<CustomerInfo | null> => {
      const result = await purchasePackage(pkg);

      if (!result.ok) {
        if (result.reason === "sdk_error") {
          // Check for user-initiated cancellation — don't surface as an error
          const err = result.error as Record<string, unknown> | undefined;
          if (err?.userCancelled === true || err?.code === "1") {
            return null;
          }
          throw new Error("Purchase failed. Please try again.");
        }
        if (result.reason === "not_configured") {
          throw new Error("Payments are not set up yet.");
        }
        throw new Error("Payments are not supported on this platform.");
      }

      return result.data;
    },
    onSuccess: (customerInfo) => {
      if (customerInfo) {
        queryClient.setQueryData(subscriptionKeys.customerInfo, customerInfo);
        void queryClient.invalidateQueries({
          queryKey: subscriptionKeys.customerInfo,
        });
      }
    },
    onError: (error: Error) => {
      Alert.alert("Purchase Failed", error.message, [{ text: "OK" }]);
    },
  });
}

// ─── Restore ──────────────────────────────────────────────────────────────────

/**
 * useMutation hook for restoring previous RevenueCat purchases.
 *
 * - Shows a success alert if premium is found after restore.
 * - Shows a "nothing found" alert if no active entitlements.
 * - Shows an error alert on failure.
 *
 * Usage:
 *   const restore = useRestorePurchases();
 *   restore.mutate();
 */
export function useRestorePurchases() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (): Promise<CustomerInfo> => {
      const result = await restorePurchases();

      if (!result.ok) {
        if (result.reason === "not_configured") {
          throw new Error("Payments are not set up yet.");
        }
        throw new Error("Could not restore purchases. Please try again.");
      }

      return result.data;
    },
    onSuccess: (customerInfo) => {
      queryClient.setQueryData(subscriptionKeys.customerInfo, customerInfo);
      void queryClient.invalidateQueries({
        queryKey: subscriptionKeys.customerInfo,
      });

      // ⬇️  ENTITLEMENT_ID is set in src/lib/subscription/config.ts
      const hasPremium = Boolean(
        customerInfo.entitlements.active[ENTITLEMENT_ID]
      );

      if (hasPremium) {
        Alert.alert(
          "Purchases Restored",
          "Your subscription has been restored successfully.",
          [{ text: "Great!" }]
        );
      } else {
        Alert.alert(
          "No Purchases Found",
          "We couldn't find any previous purchases linked to this account.",
          [{ text: "OK" }]
        );
      }
    },
    onError: (error: Error) => {
      Alert.alert("Restore Failed", error.message, [{ text: "OK" }]);
    },
  });
}
