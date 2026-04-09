/**
 * RevenueCat Client — Web Stub
 *
 * Expo automatically picks this file over revenuecatClient.ts when bundling for web.
 * RevenueCat's native SDK does not support web, so every function returns gracefully
 * without importing react-native-purchases.
 */

export type RevenueCatGuardReason =
  | "web_not_supported"
  | "not_configured"
  | "sdk_error";

export type RevenueCatResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: RevenueCatGuardReason; error?: unknown };

export const isRevenueCatEnabled = (): boolean => {
  return false;
};

export const getOfferings = async (): Promise<RevenueCatResult<never>> => {
  return { ok: false, reason: "web_not_supported" };
};

export const purchasePackage = async (
  _packageToPurchase: unknown,
): Promise<RevenueCatResult<never>> => {
  return { ok: false, reason: "web_not_supported" };
};

export const getCustomerInfo = async (): Promise<RevenueCatResult<never>> => {
  return { ok: false, reason: "web_not_supported" };
};

export const restorePurchases = async (): Promise<RevenueCatResult<never>> => {
  return { ok: false, reason: "web_not_supported" };
};

export const setUserId = async (
  _userId: string,
): Promise<RevenueCatResult<void>> => {
  return { ok: false, reason: "web_not_supported" };
};

export const logoutUser = async (): Promise<RevenueCatResult<void>> => {
  return { ok: false, reason: "web_not_supported" };
};

export const hasEntitlement = async (
  _entitlementId: string,
): Promise<RevenueCatResult<boolean>> => {
  return { ok: false, reason: "web_not_supported" };
};

export const hasActiveSubscription = async (): Promise<
  RevenueCatResult<boolean>
> => {
  return { ok: false, reason: "web_not_supported" };
};

export const getPackage = async (
  _packageIdentifier: string,
): Promise<RevenueCatResult<null>> => {
  return { ok: false, reason: "web_not_supported" };
};
