import { createAuthClient } from "better-auth/react";
import { expoClient } from "@better-auth/expo/client";
import { emailOTPClient } from "better-auth/client/plugins";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

// On web, SecureStore is not available. Use a localStorage-backed shim so the
// expoClient plugin doesn't crash when it calls storage.getItem / storage.setItem.
const webStorageShim = {
  getItem: (key: string): string | null => {
    try {
      return typeof localStorage !== "undefined" ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  },
  setItem: (key: string, value: string): void => {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(key, value);
    } catch {
      // ignore
    }
  },
};

const storage = Platform.OS === "web" ? webStorageShim : SecureStore;

export const authClient = createAuthClient({
  baseURL: (process.env.EXPO_PUBLIC_VIBECODE_BACKEND_URL || process.env.EXPO_PUBLIC_BACKEND_URL)! as string,
  plugins: [
    expoClient({
      scheme: "blueorchardinsights",
      storagePrefix: "blueorchard",
      storage,
    }),
    emailOTPClient(),
  ],
});
