import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ActivityIndicator,
  ScrollView,
  Animated,
  KeyboardAvoidingView,
  Platform,
  NativeSyntheticEvent,
  TextInputKeyPressEventData,
  Linking,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { authClient } from "@/lib/auth/auth-client";
import { useInvalidateSession } from "@/lib/auth/use-session";
import { signInWithGoogle, signInWithApple } from "@/lib/auth/social-auth";
import * as Haptics from "expo-haptics";

const NAVY = "#0A0F1E";
const CARD_BG = "#131929";
const PRIMARY = "#4F8EF7";
const TEXT_PRIMARY = "#F0F4FF";
const TEXT_SECONDARY = "#8A9BBF";
const BORDER = "rgba(255,255,255,0.08)";
const INPUT_BG = "rgba(255,255,255,0.05)";
const DANGER = "#FF6B6B";

// --- OTP digit box component ---
interface OtpInputProps {
  digits: string[];
  setDigits: (digits: string[]) => void;
  inputRefs: React.MutableRefObject<(TextInput | null)[]>;
  focusedIndex: number;
  setFocusedIndex: (i: number) => void;
}

function OtpInput({ digits, setDigits, inputRefs, focusedIndex, setFocusedIndex }: OtpInputProps) {
  const handleChange = (text: string, index: number) => {
    const digit = text.replace(/[^0-9]/g, "").slice(-1);
    const next = [...digits];
    next[index] = digit;
    setDigits(next);
    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (
    e: NativeSyntheticEvent<TextInputKeyPressEventData>,
    index: number
  ) => {
    if (e.nativeEvent.key === "Backspace") {
      if (digits[index]) {
        const next = [...digits];
        next[index] = "";
        setDigits(next);
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = "";
        setDigits(next);
        inputRefs.current[index - 1]?.focus();
      }
    }
  };

  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "center",
        marginBottom: 28,
        gap: 10,
      }}
    >
      {digits.map((digit, i) => {
        const isFocused = focusedIndex === i;
        const isFilled = digit.length > 0;
        return (
          <TextInput
            key={i}
            ref={(el) => {
              inputRefs.current[i] = el;
            }}
            value={digit}
            onChangeText={(text) => handleChange(text, i)}
            onKeyPress={(e) => handleKeyPress(e, i)}
            onFocus={() => setFocusedIndex(i)}
            onBlur={() => setFocusedIndex(-1)}
            keyboardType="number-pad"
            maxLength={2}
            selectTextOnFocus
            testID={`otp-digit-${i}`}
            style={{
              width: 46,
              height: 52,
              borderRadius: 12,
              borderWidth: 1.5,
              borderColor: isFocused
                ? PRIMARY
                : isFilled
                ? "rgba(79,142,247,0.45)"
                : BORDER,
              backgroundColor: isFocused
                ? "rgba(79,142,247,0.08)"
                : INPUT_BG,
              color: TEXT_PRIMARY,
              fontSize: 22,
              fontWeight: "700",
              textAlign: "center",
            }}
          />
        );
      })}
    </View>
  );
}

// --- Social login button ---
function SocialButton({
  label,
  logo,
  logoColor,
  backgroundColor,
  textColor,
  borderColor,
  onPress,
  testID,
}: {
  label: string;
  logo: string;
  logoColor: string;
  backgroundColor: string;
  textColor: string;
  borderColor?: string;
  onPress: () => void;
  testID?: string;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        onPress={onPress}
        onPressIn={() =>
          Animated.spring(scale, {
            toValue: 0.97,
            useNativeDriver: true,
            tension: 200,
            friction: 10,
          }).start()
        }
        onPressOut={() =>
          Animated.spring(scale, {
            toValue: 1,
            useNativeDriver: true,
            tension: 200,
            friction: 10,
          }).start()
        }
        testID={testID}
        style={{
          height: 56,
          borderRadius: 50,
          backgroundColor,
          borderWidth: borderColor ? 1 : 0,
          borderColor: borderColor ?? "transparent",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: 20,
        }}
      >
        <Text
          style={{
            fontSize: 20,
            color: logoColor,
            marginRight: 10,
            lineHeight: 24,
            fontWeight: "700",
          }}
        >
          {logo}
        </Text>
        <Text
          style={{
            fontSize: 16,
            fontWeight: "700",
            color: textColor,
            letterSpacing: 0.2,
          }}
        >
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

// --- Divider with label ---
function OrDivider() {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        marginVertical: 20,
      }}
    >
      <View style={{ flex: 1, height: 1, backgroundColor: "rgba(255,255,255,0.08)" }} />
      <Text
        style={{
          color: TEXT_SECONDARY,
          fontSize: 13,
          fontWeight: "600",
          marginHorizontal: 14,
          letterSpacing: 0.5,
        }}
      >
        or
      </Text>
      <View style={{ flex: 1, height: 1, backgroundColor: "rgba(255,255,255,0.08)" }} />
    </View>
  );
}

// --- Primary gradient button ---
function GradientButton({
  label,
  loading,
  onPress,
  testID,
}: {
  label: string;
  loading: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        onPress={onPress}
        onPressIn={() =>
          Animated.spring(scale, {
            toValue: 0.97,
            useNativeDriver: true,
            tension: 200,
            friction: 10,
          }).start()
        }
        onPressOut={() =>
          Animated.spring(scale, {
            toValue: 1,
            useNativeDriver: true,
            tension: 200,
            friction: 10,
          }).start()
        }
        disabled={loading}
        testID={testID}
        style={{ borderRadius: 50, overflow: "hidden" }}
      >
        <LinearGradient
          colors={
            loading
              ? ["#3a6bbf", "#3a6bbf"]
              : ["#5B9BFF", "#4F8EF7", "#3D7BE8"]
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ paddingVertical: 17, alignItems: "center" }}
        >
          {loading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text
              style={{
                color: "white",
                fontSize: 17,
                fontWeight: "700",
                letterSpacing: 0.3,
              }}
            >
              {label}
            </Text>
          )}
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

// --- Main screen ---
export default function SignIn() {
  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const inputRefs = useRef<(TextInput | null)[]>([null, null, null, null, null, null]);
  const invalidateSession = useInvalidateSession();

  // Entrance animations
  const logoAnim = useRef(new Animated.Value(0)).current;
  const formAnim = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.spring(logoScale, {
          toValue: 1,
          tension: 60,
          friction: 8,
          useNativeDriver: true,
        }),
        Animated.timing(logoAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(formAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // Animate form when switching steps
  const stepAnim = useRef(new Animated.Value(1)).current;
  const switchStep = (to: "email" | "otp") => {
    Animated.sequence([
      Animated.timing(stepAnim, { toValue: 0, duration: 150, useNativeDriver: true }),
      Animated.timing(stepAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
    ]).start();
    setStep(to);
  };

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const handleSendCode = async () => {
    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }
    setLoading(true);
    setError(null);
    const result = await authClient.emailOtp.sendVerificationOtp({
      email: email.trim(),
      type: "sign-in",
    });
    setLoading(false);
    if (result.error) {
      setError(result.error.message || "Failed to send code. Please try again.");
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setDigits(["", "", "", "", "", ""]);
      setResendCooldown(30);
      switchStep("otp");
      setTimeout(() => inputRefs.current[0]?.focus(), 400);
    }
  };

  const handleVerifyCode = async () => {
    const code = digits.join("");
    if (code.length < 6) {
      setError("Please enter the full 6-digit code.");
      return;
    }
    setLoading(true);
    setError(null);
    const result = await authClient.signIn.emailOtp({
      email: email.trim(),
      otp: code,
    });
    setLoading(false);
    if (result.error) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError(result.error.message || "Invalid code. Please try again.");
      setDigits(["", "", "", "", "", ""]);
      setTimeout(() => inputRefs.current[0]?.focus(), 100);
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await invalidateSession();
    }
  };

  const handleSocialSignIn = async (provider: "google" | "apple") => {
    setLoading(true);
    setError(null);
    const fn = provider === "google" ? signInWithGoogle : signInWithApple;
    const result = await fn();
    setLoading(false);
    if (result.error) {
      setError(result.error);
    } else {
      await invalidateSession();
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0) return;
    setLoading(true);
    setError(null);
    const result = await authClient.emailOtp.sendVerificationOtp({
      email: email.trim(),
      type: "sign-in",
    });
    setLoading(false);
    if (result.error) {
      setError(result.error.message || "Failed to resend code.");
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setResendCooldown(30);
      setDigits(["", "", "", "", "", ""]);
      setTimeout(() => inputRefs.current[0]?.focus(), 100);
    }
  };

  return (
    <LinearGradient colors={["#0A0F1E", "#0D1526", "#0A0F1E"]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: "center",
              paddingHorizontal: 24,
              paddingVertical: 40,
              maxWidth: 440,
              width: "100%",
              alignSelf: "center",
            }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Logo */}
            <Animated.View
              style={{
                alignItems: "center",
                marginBottom: 48,
                opacity: logoAnim,
                transform: [
                  { scale: logoScale },
                  {
                    translateY: logoAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-20, 0],
                    }),
                  },
                ],
              }}
            >
              <View
                style={{
                  width: 80,
                  height: 80,
                  borderRadius: 24,
                  backgroundColor: PRIMARY,
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 20,
                  shadowColor: PRIMARY,
                  shadowOpacity: 0.4,
                  shadowRadius: 20,
                  shadowOffset: { width: 0, height: 8 },
                }}
              >
                <Text style={{ fontSize: 36 }}>🌿</Text>
              </View>
              <Text
                style={{
                  fontSize: 32,
                  fontWeight: "800",
                  color: TEXT_PRIMARY,
                  letterSpacing: -0.5,
                }}
              >
                Blue Orchard Insights
              </Text>
              <Text
                style={{
                  fontSize: 16,
                  color: TEXT_SECONDARY,
                  marginTop: 8,
                  letterSpacing: 0.2,
                }}
              >
                Reflect on what matters
              </Text>
            </Animated.View>

            {/* Form */}
            <Animated.View
              style={{
                opacity: Animated.multiply(formAnim, stepAnim),
                transform: [
                  {
                    translateY: formAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [20, 0],
                    }),
                  },
                ],
              }}
            >
              {/* Social login buttons — only show on email step */}
              {step === "email" ? (
                <>
                  <SocialButton
                    label="Continue with Apple"
                    logo=""
                    logoColor="#FFFFFF"
                    backgroundColor="#000000"
                    textColor="#FFFFFF"
                    onPress={() => handleSocialSignIn("apple")}
                    testID="apple-sign-in-button"
                  />
                  <View style={{ height: 12 }} />
                  <SocialButton
                    label="Continue with Google"
                    logo="G"
                    logoColor="#EA4335"
                    backgroundColor="#FFFFFF"
                    textColor="#1A1A1A"
                    borderColor="rgba(0,0,0,0.15)"
                    onPress={() => handleSocialSignIn("google")}
                    testID="google-sign-in-button"
                  />
                  <OrDivider />
                </>
              ) : null}
              <View
                style={{
                  backgroundColor: CARD_BG,
                  borderRadius: 24,
                  padding: 28,
                  borderWidth: 1,
                  borderColor: BORDER,
                }}
              >
                {/* Card title */}
                <Text
                  style={{
                    fontSize: 22,
                    fontWeight: "700",
                    color: TEXT_PRIMARY,
                    marginBottom: 6,
                    letterSpacing: -0.3,
                  }}
                >
                  {step === "email" ? "Welcome back" : "Check your email"}
                </Text>

                {step === "otp" ? (
                  <Text
                    style={{
                      fontSize: 14,
                      color: TEXT_SECONDARY,
                      marginBottom: 24,
                      lineHeight: 20,
                    }}
                    testID="otp-subtitle"
                  >
                    {"We sent a 6-digit code to "}
                    <Text style={{ color: TEXT_PRIMARY, fontWeight: "600" }}>
                      {email.trim()}
                    </Text>
                  </Text>
                ) : (
                  <View style={{ marginBottom: 24 }} />
                )}

                {/* Error */}
                {error ? (
                  <View
                    style={{
                      backgroundColor: "rgba(255,107,107,0.12)",
                      borderRadius: 12,
                      padding: 14,
                      marginBottom: 20,
                      borderWidth: 1,
                      borderColor: "rgba(255,107,107,0.3)",
                    }}
                  >
                    <Text style={{ color: DANGER, fontSize: 14, lineHeight: 20 }}>
                      {error}
                    </Text>
                  </View>
                ) : null}

                {step === "email" ? (
                  <>
                    {/* Email input */}
                    <View style={{ marginBottom: 28 }}>
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "600",
                          color: TEXT_SECONDARY,
                          marginBottom: 8,
                          letterSpacing: 0.8,
                          textTransform: "uppercase",
                        }}
                      >
                        Email
                      </Text>
                      <TextInput
                        value={email}
                        onChangeText={setEmail}
                        placeholder="you@example.com"
                        placeholderTextColor="rgba(138,155,191,0.5)"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoComplete="email"
                        onSubmitEditing={handleSendCode}
                        returnKeyType="send"
                        testID="email-input"
                        style={{
                          backgroundColor: INPUT_BG,
                          borderRadius: 14,
                          padding: 16,
                          fontSize: 16,
                          color: TEXT_PRIMARY,
                          borderWidth: 1,
                          borderColor: BORDER,
                        }}
                      />
                    </View>

                    <GradientButton
                      label="Send Code"
                      loading={loading}
                      onPress={handleSendCode}
                      testID="send-code-button"
                    />
                  </>
                ) : (
                  <>
                    {/* OTP digits */}
                    <OtpInput
                      digits={digits}
                      setDigits={setDigits}
                      inputRefs={inputRefs}
                      focusedIndex={focusedIndex}
                      setFocusedIndex={setFocusedIndex}
                    />

                    <GradientButton
                      label="Verify Code"
                      loading={loading}
                      onPress={handleVerifyCode}
                      testID="verify-code-button"
                    />

                    {/* Resend */}
                    <Pressable
                      onPress={handleResend}
                      disabled={resendCooldown > 0 || loading}
                      style={{ marginTop: 20, alignItems: "center", paddingVertical: 8 }}
                      testID="resend-code-button"
                    >
                      <Text
                        style={{
                          fontSize: 14,
                          color: resendCooldown > 0 ? TEXT_SECONDARY : PRIMARY,
                          fontWeight: "600",
                        }}
                      >
                        {resendCooldown > 0
                          ? `Resend code in ${resendCooldown}s`
                          : "Resend code"}
                      </Text>
                    </Pressable>
                  </>
                )}
              </View>

              {/* Bottom links */}
              {step === "email" ? (
                <Pressable
                  onPress={() => router.push("/sign-up" as any)}
                  style={{ marginTop: 24, alignItems: "center", paddingVertical: 12 }}
                  testID="go-to-sign-up"
                >
                  <Text style={{ color: TEXT_SECONDARY, fontSize: 15 }}>
                    {"Don't have an account? "}
                    <Text style={{ color: PRIMARY, fontWeight: "700" }}>Create one</Text>
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => {
                    setError(null);
                    switchStep("email");
                  }}
                  style={{ marginTop: 24, alignItems: "center", paddingVertical: 12 }}
                  testID="back-to-email"
                >
                  <Text style={{ color: TEXT_SECONDARY, fontSize: 15 }}>
                    {"← "}
                    <Text style={{ color: PRIMARY, fontWeight: "600" }}>Back</Text>
                  </Text>
                </Pressable>
              )}

              <Text
                style={{
                  color: "rgba(138,155,191,0.4)",
                  fontSize: 11,
                  textAlign: "center",
                  marginTop: 8,
                  lineHeight: 16,
                  paddingHorizontal: 16,
                }}
              >
                Blue Orchard Insights provides reflective insights only and does not diagnose or classify
                individuals.
              </Text>

              {/* Terms and Privacy */}
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "center",
                  alignItems: "center",
                  marginTop: 14,
                  gap: 6,
                }}
              >
                <Pressable
                  onPress={() =>
                    Linking.openURL("https://legal.blueorchardinnovations.com/blue-orchard-insights/terms").catch(() => null)
                  }
                  testID="terms-link"
                >
                  <Text
                    style={{
                      color: "rgba(138,155,191,0.55)",
                      fontSize: 12,
                      fontWeight: "600",
                      textDecorationLine: "underline",
                    }}
                  >
                    Terms of Service
                  </Text>
                </Pressable>
                <Text style={{ color: "rgba(138,155,191,0.3)", fontSize: 12 }}>·</Text>
                <Pressable
                  onPress={() =>
                    Linking.openURL("https://legal.blueorchardinnovations.com/blue-orchard-insights/privacy").catch(() => null)
                  }
                  testID="privacy-link"
                >
                  <Text
                    style={{
                      color: "rgba(138,155,191,0.55)",
                      fontSize: 12,
                      fontWeight: "600",
                      textDecorationLine: "underline",
                    }}
                  >
                    Privacy Policy
                  </Text>
                </Pressable>
              </View>
            </Animated.View>
            {/* <Pressable onPress={() => router.push('/debug' as any)} style={{ alignItems: 'center', paddingVertical: 12 }} testID="debug-link">
              <Text style={{ color: 'rgba(138,155,191,0.25)', fontSize: 11 }}>debug</Text>
            </Pressable> */}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}
