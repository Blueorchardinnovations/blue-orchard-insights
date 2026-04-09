import { DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { useSession } from '@/lib/auth/use-session';
import { useRef, useEffect } from 'react';
import { setUserId, logoutUser } from '@/lib/revenuecatClient';
import { installErrorLogger } from '@/lib/error-log';

SplashScreen.preventAutoHideAsync();
// Capture console.error/warn so they show up in the debug screen's error log
installErrorLogger();
// Required for OAuth flows to complete when the browser redirects back to the app
WebBrowser.maybeCompleteAuthSession();

const queryClient = new QueryClient();

function RootLayoutNav() {
  const { data: session, isLoading } = useSession();
  const hasHiddenSplash = useRef(false);
  // Track the last user ID we linked so we only call setUserId / logoutUser on change
  const linkedUserIdRef = useRef<string | null>(null);

  // Link or unlink the RevenueCat customer ID whenever the session changes.
  // This ensures purchase history is tied to the correct user account.
  useEffect(() => {
    const userId = session?.user?.id ?? null;
    if (userId === linkedUserIdRef.current) return;
    linkedUserIdRef.current = userId;

    if (userId) {
      // Associate this device's RevenueCat purchases with the logged-in user
      void setUserId(userId);
    } else {
      // User signed out — revert RevenueCat to an anonymous customer
      void logoutUser();
    }
  }, [session?.user?.id]);

  useEffect(() => {
    if (!isLoading && !hasHiddenSplash.current) {
      hasHiddenSplash.current = true;
      SplashScreen.hideAsync();
    }
  }, [isLoading]);

  if (isLoading) return null;

  return (
    <ThemeProvider value={DefaultTheme}>
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
        <Stack.Protected guard={!!session?.user}>
          <Stack.Screen name="(app)" />
          <Stack.Screen name="paywall" />
        </Stack.Protected>
        <Stack.Screen name="debug" />
        <Stack.Protected guard={!session?.user}>
          {/* Splash is the first screen unauthenticated users see */}
          <Stack.Screen name="splash" options={{ headerShown: false }} />
          <Stack.Screen name="sign-in" />
          <Stack.Screen name="sign-up" />
          <Stack.Screen name="signed-out" />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardProvider>
          <StatusBar style="light" />
          <RootLayoutNav />
        </KeyboardProvider>
      </GestureHandlerRootView>
    </QueryClientProvider>
  );
}
