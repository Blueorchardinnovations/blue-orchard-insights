import { Platform } from "react-native";
import { authClient } from "./auth-client";
// Static import ensures Metro always includes expo-web-browser in the production
// bundle. Without this, the dynamic require() inside @better-auth/expo would fail
// in TestFlight Hermes builds even though the package is installed.
// See patches/@better-auth+expo@1.4.19.patch for the companion fix.
import * as WebBrowser from "expo-web-browser";

export async function signInWithGoogle(): Promise<{ error: string | null }> {
  console.log("[Auth] signInWithGoogle called");
  console.log("[Auth] expo-web-browser openAuthSessionAsync:", typeof WebBrowser?.openAuthSessionAsync);
  try {
    console.log("[Auth] Calling authClient.signIn.social for google");
    const result = await authClient.signIn.social({
      provider: "google",
      callbackURL: "blueorchardinsights://sign-in",
    });
    if (result?.error) {
      console.error("[Auth] Google sign-in error:", JSON.stringify(result.error));
      return { error: result.error.message ?? "Google sign-in failed" };
    }
    return { error: null };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Google sign-in failed";
    console.error("[Auth] Google sign-in exception:", e);
    if (e instanceof Error && e.cause) {
      console.error("[Auth] Google sign-in root cause:", e.cause);
    }
    return { error: msg };
  }
}

export async function signInWithApple(): Promise<{ error: string | null }> {
  console.log("[Auth] signInWithApple called, Platform.OS:", Platform.OS);
  console.log("[Auth] expo-web-browser openAuthSessionAsync:", typeof WebBrowser?.openAuthSessionAsync);
  if (Platform.OS !== "ios") {
    return { error: "Apple sign-in is only available on iOS." };
  }
  try {
    console.log("[Auth] Calling authClient.signIn.social for apple");
    const result = await authClient.signIn.social({
      provider: "apple",
      callbackURL: "blueorchardinsights://sign-in",
    });
    if (result?.error) {
      console.error("[Auth] Apple sign-in error:", JSON.stringify(result.error));
      return { error: result.error.message ?? "Apple sign-in failed" };
    }
    return { error: null };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Apple sign-in failed";
    console.error("[Auth] Apple sign-in exception:", e);
    if (e instanceof Error && e.cause) {
      console.error("[Auth] Apple sign-in root cause:", e.cause);
    }
    return { error: msg };
  }
}
