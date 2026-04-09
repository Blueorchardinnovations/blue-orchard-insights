import React, { useMemo, useRef, useEffect } from "react";
import { View, Text, Pressable, Animated, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import {
  useFonts,
  PlayfairDisplay_400Regular_Italic,
} from "@expo-google-fonts/playfair-display";

const CARD_BG = "#131929";
const PRIMARY = "#4F8EF7";
const TEXT_PRIMARY = "#F0F4FF";
const TEXT_SECONDARY = "#8A9BBF";
const BORDER = "rgba(255,255,255,0.08)";
const ACCENT_GREEN = "#52D9A0";

const AFFIRMATIONS = [
  "Clarity grows when we listen as deeply as we speak.",
  "Healthy relationships begin with understanding yourself.",
  "Every conversation reveals something about how we connect.",
  "Awareness is the first step toward stronger relationships.",
  "Growth happens when we reflect on how we show up with others.",
  "The patterns in our conversations shape the future of our relationships.",
  "Understanding attachment helps us build love that lasts.",
];

export default function SignedOut() {
  const [fontsLoaded] = useFonts({ PlayfairDisplay_400Regular_Italic });

  const affirmation = useMemo(
    () => AFFIRMATIONS[Math.floor(Math.random() * AFFIRMATIONS.length)],
    []
  );

  // Animated values for staggered entrance
  const headerAnim = useRef(new Animated.Value(0)).current;
  const cardAnim = useRef(new Animated.Value(0)).current;
  const buttonsAnim = useRef(new Animated.Value(0)).current;
  const footerAnim = useRef(new Animated.Value(0)).current;

  const headerSlide = useRef(new Animated.Value(30)).current;
  const cardSlide = useRef(new Animated.Value(30)).current;
  const buttonsSlide = useRef(new Animated.Value(30)).current;
  const footerSlide = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.stagger(120, [
      Animated.parallel([
        Animated.timing(headerAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.timing(headerSlide, { toValue: 0, duration: 500, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(cardAnim, { toValue: 1, duration: 550, useNativeDriver: true }),
        Animated.timing(cardSlide, { toValue: 0, duration: 550, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(buttonsAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.timing(buttonsSlide, { toValue: 0, duration: 500, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(footerAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.timing(footerSlide, { toValue: 0, duration: 400, useNativeDriver: true }),
      ]),
    ]).start();
  }, []);

  const handleSignBackIn = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.replace("/sign-in" as any);
  };

  const handleReturnHome = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.replace("/splash" as any);
  };

  return (
    <LinearGradient
      colors={["#0A0F1E", "#0D1526", "#0A0F1E"]}
      style={{ flex: 1 }}
    >
      <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
        <View style={styles.container}>
          {/* Header */}
          <Animated.View
            style={[
              styles.header,
              {
                opacity: headerAnim,
                transform: [{ translateY: headerSlide }],
              },
            ]}
          >
            <Text style={styles.headerTitle}>You've Signed Out</Text>
            <Text style={styles.headerSubtitle}>
              Thank you for taking time to reflect on your conversations.
            </Text>
          </Animated.View>

          {/* Affirmation card */}
          <Animated.View
            style={[
              styles.card,
              {
                opacity: cardAnim,
                transform: [{ translateY: cardSlide }],
              },
            ]}
          >
            <Text style={styles.cardLabel}>A thought for you</Text>
            <View style={styles.accentLine} />
            {fontsLoaded ? (
              <Text style={styles.affirmationText}>{affirmation}</Text>
            ) : (
              <Text
                style={[styles.affirmationText, { fontStyle: "italic" }]}
              >
                {affirmation}
              </Text>
            )}
          </Animated.View>

          {/* Buttons */}
          <Animated.View
            style={[
              styles.buttons,
              {
                opacity: buttonsAnim,
                transform: [{ translateY: buttonsSlide }],
              },
            ]}
          >
            {/* Primary: Sign Back In */}
            <Pressable
              onPress={handleSignBackIn}
              style={({ pressed }) => [
                styles.primaryButtonWrapper,
                pressed && { opacity: 0.85 },
              ]}
              testID="sign-back-in-button"
            >
              <LinearGradient
                colors={["#5B9BFF", "#4F8EF7", "#3D7BE8"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.primaryButton}
              >
                <Text style={styles.primaryButtonText}>Sign Back In</Text>
              </LinearGradient>
            </Pressable>

            {/* Ghost: Return to Home */}
            <Pressable
              onPress={handleReturnHome}
              style={({ pressed }) => [
                styles.ghostButton,
                pressed && { opacity: 0.7 },
              ]}
              testID="return-home-button"
            >
              <Text style={styles.ghostButtonText}>Return to Home</Text>
            </Pressable>
          </Animated.View>

          {/* Footer */}
          <Animated.View
            style={[
              styles.footer,
              {
                opacity: footerAnim,
                transform: [{ translateY: footerSlide }],
              },
            ]}
          >
            <Text style={styles.footerText}>
              Created by Blue Orchard Innovations, Inc
            </Text>
            <Text style={styles.footerText}>www.BlueOrchardInnovations.com</Text>
          </Animated.View>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
    paddingHorizontal: 28,
    paddingVertical: 24,
    justifyContent: "space-between",
    alignItems: "center",
    maxWidth: 440,
    width: "100%",
    alignSelf: "center",
  },
  header: {
    alignItems: "center",
    paddingTop: 24,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: TEXT_PRIMARY,
    textAlign: "center",
    letterSpacing: -0.5,
    marginBottom: 12,
  },
  headerSubtitle: {
    fontSize: 15,
    color: TEXT_SECONDARY,
    textAlign: "center",
    lineHeight: 22,
    paddingHorizontal: 16,
  },
  card: {
    backgroundColor: CARD_BG,
    borderRadius: 24,
    padding: 32,
    borderWidth: 1,
    borderColor: BORDER,
    width: "100%",
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
  },
  cardLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: TEXT_SECONDARY,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    marginBottom: 16,
  },
  accentLine: {
    width: 40,
    height: 2,
    backgroundColor: ACCENT_GREEN,
    borderRadius: 1,
    marginBottom: 20,
  },
  affirmationText: {
    fontSize: 22,
    fontFamily: "PlayfairDisplay_400Regular_Italic",
    color: TEXT_PRIMARY,
    textAlign: "center",
    lineHeight: 34,
  },
  buttons: {
    width: "100%",
    gap: 14,
  },
  primaryButtonWrapper: {
    borderRadius: 50,
    overflow: "hidden",
    width: "100%",
  },
  primaryButton: {
    paddingVertical: 17,
    alignItems: "center",
  },
  primaryButtonText: {
    color: "white",
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  ghostButton: {
    width: "100%",
    paddingVertical: 16,
    borderRadius: 50,
    borderWidth: 1.5,
    borderColor: "rgba(79,142,247,0.35)",
    alignItems: "center",
  },
  ghostButtonText: {
    color: PRIMARY,
    fontSize: 17,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  footer: {
    alignItems: "center",
    paddingBottom: 8,
    gap: 4,
  },
  footerText: {
    color: "rgba(138,155,191,0.45)",
    fontSize: 11,
    textAlign: "center",
    lineHeight: 17,
  },
});
