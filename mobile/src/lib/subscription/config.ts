/**
 * RevenueCat Subscription Configuration
 *
 * This file centralises the three RevenueCat identifiers your app needs.
 * Identifiers must match exactly what you enter in the RevenueCat dashboard
 * (they are case-sensitive).
 *
 * Where to find each value in the RevenueCat dashboard:
 *   SDK Key     → Project Settings → Apps → [iOS App] → Public SDK Key
 *   Entitlement → Monetization → Entitlements → [row] → Identifier
 *   Offering    → Monetization → Offerings → [row] → Identifier
 */

// ─── iOS Public SDK Key ───────────────────────────────────────────────────────
// The SDK key is read from your environment file (not hardcoded here).
// Make sure your .env contains:
//   EXPO_PUBLIC_VIBECODE_REVENUECAT_APPLE_KEY=appl_xxxxxxxxxxxxxxxxxxxx
//
// The key is automatically selected by src/lib/revenuecatClient.ts — no
// changes needed here.

// ─── Entitlement Identifier ───────────────────────────────────────────────────
/**
 * The RevenueCat entitlement identifier that grants premium access.
 *
 * ⬇️  UPDATE THIS if your entitlement identifier differs.
 * Dashboard path: Monetization → Entitlements → [your entitlement] → Identifier
 */
export const ENTITLEMENT_ID = "premium_access";

// ─── Offering Identifier ──────────────────────────────────────────────────────
/**
 * The RevenueCat offering to show on the paywall.
 * "default" resolves to whichever offering is marked "Current" in the dashboard.
 *
 * ⬇️  UPDATE THIS if you want to target a specific offering identifier.
 * Dashboard path: Monetization → Offerings → [your offering] → Identifier
 */
export const OFFERING_ID = "default";

// ─── Package Identifiers ──────────────────────────────────────────────────────
/**
 * Standard RevenueCat identifier for the monthly package.
 * Dashboard path: Monetization → Offerings → [offering] → Packages → $rc_monthly
 */
export const PACKAGE_MONTHLY = "$rc_monthly";

/**
 * Standard RevenueCat identifier for the annual package.
 * Dashboard path: Monetization → Offerings → [offering] → Packages → $rc_annual
 */
export const PACKAGE_ANNUAL = "$rc_annual";
