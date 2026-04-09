import { Stack, router } from 'expo-router';
import React, { useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  Dimensions,
  StyleSheet,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  Easing,
  interpolate,
  runOnJS,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import {
  useFonts,
  PlayfairDisplay_700Bold,
  PlayfairDisplay_400Regular_Italic,
} from '@expo-google-fonts/playfair-display';
import {
  DMSans_400Regular,
  DMSans_500Medium,
} from '@expo-google-fonts/dm-sans';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface SplashScreenProps {
  onGetStarted?: () => void;
  onSignIn?: () => void;
}

// Branch definitions: [angle in degrees, length, delay multiplier]
const BRANCHES: Array<{ angle: number; length: number; delay: number; x: number; y: number }> = [
  { angle: -70, length: 72, delay: 0, x: 0, y: 0 },
  { angle: -45, length: 88, delay: 150, x: 0, y: 0 },
  { angle: -20, length: 64, delay: 300, x: 0, y: 0 },
  { angle: 10, length: 80, delay: 100, x: 0, y: 0 },
  { angle: 35, length: 72, delay: 250, x: 0, y: 0 },
  { angle: 60, length: 88, delay: 50, x: 0, y: 0 },
  { angle: 80, length: 64, delay: 350, x: 0, y: 0 },
  { angle: -55, length: 56, delay: 200, x: 0, y: 0 },
];

interface BranchProps {
  angle: number;
  length: number;
  animDelay: number;
  breathDelay: number;
}

function Branch({ angle, length, animDelay, breathDelay }: BranchProps) {
  const growProgress = useSharedValue(0);
  const breathe = useSharedValue(0);

  useEffect(() => {
    growProgress.value = withDelay(
      animDelay,
      withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) })
    );

    breathe.value = withDelay(
      animDelay + 1000 + breathDelay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 2200, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        false
      )
    );
  }, []);

  const rad = (angle * Math.PI) / 180;
  const endX = Math.cos(rad) * length;
  const endY = Math.sin(rad) * length;

  const branchStyle = useAnimatedStyle(() => {
    const opacity = interpolate(breathe.value, [0, 1], [0.35, 0.9]);
    const scale = interpolate(breathe.value, [0, 1], [0.96, 1.04]);
    const growOpacity = growProgress.value;
    return {
      opacity: opacity * growOpacity,
      transform: [{ scale }],
    };
  });

  const dotStyle = useAnimatedStyle(() => {
    const dotOpacity = interpolate(breathe.value, [0, 1], [0.4, 1.0]);
    const dotScale = interpolate(breathe.value, [0, 1], [0.7, 1.3]);
    const growOpacity = growProgress.value;
    return {
      opacity: dotOpacity * growOpacity,
      transform: [{ scale: dotScale }],
    };
  });

  // Tree center within the 200×200 branchContainer
  const cx = 100;
  const cy = 100;

  return (
    <Animated.View style={[styles.branchContainer, branchStyle]}>
      {/*
       * Branch line — left edge anchored at the tree center (cx, cy).
       * transformOrigin:'left center' rotates around that left edge,
       * so the line radiates outward from the center at `angle` degrees.
       * No overflow clipping needed because positioning is explicit.
       */}
      <View
        style={[
          styles.branchLine,
          {
            width: length,
            left: cx,
            top: cy - 0.75,   // vertically center the 1.5 px line on cy
            transform: [{ rotate: `${angle}deg` }],
          },
        ]}
      />
      {/* Glow overlay — same anchor, slightly taller for the blur effect */}
      <View
        style={[
          styles.branchGlow,
          {
            width: length,
            left: cx,
            top: cy - 1.5,    // vertically center the 3 px glow on cy
            transform: [{ rotate: `${angle}deg` }],
          },
        ]}
      />
      {/* Dot at branch tip — offset by half dot size (4 px) to center it */}
      <View
        style={{
          position: 'absolute',
          left: cx + endX - 4,
          top: cy + endY - 4,
        }}
      >
        <Animated.View style={[styles.branchDot, dotStyle]} />
      </View>
      {/* Glow halo around the dot — offset by half halo size (10 px) */}
      <View
        style={{
          position: 'absolute',
          left: cx + endX - 10,
          top: cy + endY - 10,
        }}
      >
        <Animated.View style={[styles.branchDotGlow, dotStyle]} />
      </View>
    </Animated.View>
  );
}

function OrchardTree() {
  const trunkGrow = useSharedValue(0);
  const haloBreath = useSharedValue(0);
  const centerPulse = useSharedValue(0);

  useEffect(() => {
    trunkGrow.value = withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) });

    haloBreath.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 3000, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 3000, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );

    centerPulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 2000, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );
  }, []);

  const trunkStyle = useAnimatedStyle(() => ({
    opacity: trunkGrow.value,
    transform: [{ scaleY: trunkGrow.value }],
  }));

  const haloStyle = useAnimatedStyle(() => ({
    opacity: interpolate(haloBreath.value, [0, 1], [0.08, 0.22]),
    transform: [
      { scale: interpolate(haloBreath.value, [0, 1], [0.88, 1.12]) },
    ],
  }));

  const outerHaloStyle = useAnimatedStyle(() => ({
    opacity: interpolate(haloBreath.value, [0, 1], [0.04, 0.12]),
    transform: [
      { scale: interpolate(haloBreath.value, [0, 1], [0.82, 1.18]) },
    ],
  }));

  const centerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(centerPulse.value, [0, 1], [0.7, 1.0]),
    transform: [
      { scale: interpolate(centerPulse.value, [0, 1], [0.85, 1.15]) },
    ],
  }));

  const trunkOrbStyle = useAnimatedStyle(() => ({
    opacity: interpolate(centerPulse.value, [0, 1], [0.4, 1.0]) * trunkGrow.value,
    transform: [{ scale: interpolate(centerPulse.value, [0, 1], [0.7, 1.3]) }],
  }));

  return (
    <View style={styles.treeContainer}>
      {/* Outer halo ring */}
      <Animated.View style={[styles.outerHalo, outerHaloStyle]} />
      {/* Inner halo ring */}
      <Animated.View style={[styles.innerHalo, haloStyle]} />

      {/* Branches */}
      {BRANCHES.map((branch, i) => (
        <Branch
          key={i}
          angle={branch.angle}
          length={branch.length}
          animDelay={200 + i * 80}
          breathDelay={i * 180}
        />
      ))}

      {/* Trunk */}
      <Animated.View style={[styles.trunk, trunkStyle]} />

      {/* Orb at trunk tip */}
      <View style={{ position: 'absolute', left: 100 - 10, top: 60 - 10 }}>
        <Animated.View style={[styles.branchDotGlow, trunkOrbStyle]} />
      </View>
      <View style={{ position: 'absolute', left: 100 - 4, top: 60 - 4 }}>
        <Animated.View style={[styles.branchDot, trunkOrbStyle]} />
      </View>

      {/* Center orb */}
      <Animated.View style={[styles.centerOrb, centerStyle]}>
        <View style={styles.centerOrbCore} />
      </Animated.View>
    </View>
  );
}

export default function SplashScreen({ onGetStarted, onSignIn }: SplashScreenProps = {}) {
  const [fontsLoaded] = useFonts({
    PlayfairDisplay_700Bold,
    PlayfairDisplay_400Regular_Italic,
    DMSans_400Regular,
    DMSans_500Medium,
  });

  // Entrance animation values
  const logoOpacity = useSharedValue(0);
  const logoTranslate = useSharedValue(24);
  const taglineOpacity = useSharedValue(0);
  const taglineTranslate = useSharedValue(16);
  const treeOpacity = useSharedValue(0);
  const treeScale = useSharedValue(0.85);
  const descOpacity = useSharedValue(0);
  const descTranslate = useSharedValue(16);
  const buttonsOpacity = useSharedValue(0);
  const buttonsTranslate = useSharedValue(20);
  const footerOpacity = useSharedValue(0);

  useEffect(() => {
    // Staggered entrance sequence
    logoOpacity.value = withDelay(100, withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }));
    logoTranslate.value = withDelay(100, withTiming(0, { duration: 700, easing: Easing.out(Easing.cubic) }));

    taglineOpacity.value = withDelay(500, withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) }));
    taglineTranslate.value = withDelay(500, withTiming(0, { duration: 600, easing: Easing.out(Easing.cubic) }));

    treeOpacity.value = withDelay(900, withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) }));
    treeScale.value = withDelay(900, withSpring(1, { damping: 14, stiffness: 90 }));

    descOpacity.value = withDelay(1400, withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) }));
    descTranslate.value = withDelay(1400, withTiming(0, { duration: 600, easing: Easing.out(Easing.cubic) }));

    buttonsOpacity.value = withDelay(1800, withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) }));
    buttonsTranslate.value = withDelay(1800, withTiming(0, { duration: 600, easing: Easing.out(Easing.cubic) }));

    footerOpacity.value = withDelay(2200, withTiming(1, { duration: 500, easing: Easing.out(Easing.cubic) }));
  }, []);

  const logoAnimStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ translateY: logoTranslate.value }],
  }));

  const taglineAnimStyle = useAnimatedStyle(() => ({
    opacity: taglineOpacity.value,
    transform: [{ translateY: taglineTranslate.value }],
  }));

  const treeAnimStyle = useAnimatedStyle(() => ({
    opacity: treeOpacity.value,
    transform: [{ scale: treeScale.value }],
  }));

  const descAnimStyle = useAnimatedStyle(() => ({
    opacity: descOpacity.value,
    transform: [{ translateY: descTranslate.value }],
  }));

  const buttonsAnimStyle = useAnimatedStyle(() => ({
    opacity: buttonsOpacity.value,
    transform: [{ translateY: buttonsTranslate.value }],
  }));

  const footerAnimStyle = useAnimatedStyle(() => ({
    opacity: footerOpacity.value,
  }));

  const handleGetStarted = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (onGetStarted) {
      onGetStarted();
    } else {
      router.replace('/sign-up');
    }
  };

  const handleSignIn = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (onSignIn) {
      onSignIn();
    } else {
      router.replace('/sign-in');
    }
  };

  const titleFont = fontsLoaded ? 'PlayfairDisplay_700Bold' : undefined;
  const italicFont = fontsLoaded ? 'PlayfairDisplay_400Regular_Italic' : undefined;
  const bodyFont = fontsLoaded ? 'DMSans_400Regular' : undefined;
  const mediumFont = fontsLoaded ? 'DMSans_500Medium' : undefined;

  return (
    <View style={styles.root} testID="splash-screen">
      <StatusBar barStyle="light-content" backgroundColor="#0A0F1E" />
      <Stack.Screen options={{ headerShown: false }} />

      {/* Background gradient */}
      <LinearGradient
        colors={['#0A0F1E', '#0D1428', '#091020']}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFillObject}
      />

      {/* Subtle radial glow at top */}
      <View style={styles.topGlow} />

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.container}>

          {/* TOP: Logo + App Name */}
          <Animated.View style={[styles.logoSection, logoAnimStyle]}>
            {/* Leaf/Orchard Icon */}
            <View style={styles.logoIconWrapper}>
              <LinearGradient
                colors={['#1A2B4A', '#0F1D35']}
                style={styles.logoIconBg}
              />
              {/* Stylized leaf using layered Views */}
              <View style={styles.leafContainer}>
                {/* Outer leaf shape */}
                <View style={styles.leafOuter} />
                {/* Inner leaf vein */}
                <View style={styles.leafVein} />
                {/* Leaf highlight */}
                <View style={styles.leafHighlight} />
                {/* Small accent dot */}
                <View style={styles.leafDot} />
              </View>
            </View>

            <Text style={[styles.appName, { fontFamily: titleFont }]} testID="app-name">
              Blue Orchard Insights
            </Text>
          </Animated.View>

          {/* TAGLINE */}
          <Animated.View style={[styles.taglineSection, taglineAnimStyle]}>
            <Text style={[styles.tagline, { fontFamily: italicFont }]}>
              Clarity in Conversation.
            </Text>
            <Text style={[styles.tagline, { fontFamily: italicFont }]}>
              Insight in Connection.
            </Text>
          </Animated.View>

          {/* CENTER: Animated Orchard Tree */}
          <Animated.View style={[styles.treeSection, treeAnimStyle]}>
            <OrchardTree />
          </Animated.View>

          {/* DESCRIPTION */}
          <Animated.View style={[styles.descSection, descAnimStyle]}>
            <Text style={[styles.description, { fontFamily: bodyFont }]}>
              Understand the patterns behind your conversations and discover the deeper truths shaping your relationships.
            </Text>
          </Animated.View>

          {/* BUTTONS */}
          <Animated.View style={[styles.buttonsSection, buttonsAnimStyle]}>
            {/* Primary: Get Started */}
            <Pressable
              onPress={handleGetStarted}
              testID="get-started-button"
              style={({ pressed }) => [
                styles.primaryButtonWrapper,
                pressed && styles.buttonPressed,
              ]}
            >
              <LinearGradient
                colors={['#4F8EF7', '#6BA3FF', '#5896F8']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.primaryButton}
              >
                <Text style={[styles.primaryButtonText, { fontFamily: mediumFont }]}>
                  Get Started
                </Text>
              </LinearGradient>
            </Pressable>

            {/* Secondary: Sign In */}
            <Pressable
              onPress={handleSignIn}
              testID="sign-in-button"
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={[styles.secondaryButtonText, { fontFamily: mediumFont }]}>
                Sign In
              </Text>
            </Pressable>
          </Animated.View>

          {/* FOOTER */}
          <Animated.View style={[styles.footer, footerAnimStyle]}>
            <Text style={[styles.footerText, { fontFamily: bodyFont }]}>
              Created by Blue Orchard Innovations, Inc
            </Text>
            <Text style={[styles.footerText, { fontFamily: bodyFont }]}>
              www.BlueOrchardInnovations.com
            </Text>
          </Animated.View>

        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0A0F1E',
  },
  topGlow: {
    position: 'absolute',
    top: -60,
    left: SCREEN_WIDTH / 2 - 160,
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: '#4F8EF7',
    opacity: 0.04,
  },
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingTop: 20,
    paddingBottom: 12,
  },

  // Logo section
  logoSection: {
    alignItems: 'center',
    gap: 14,
  },
  logoIconWrapper: {
    width: 72,
    height: 72,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(79, 142, 247, 0.25)',
    shadowColor: '#4F8EF7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  logoIconBg: {
    ...StyleSheet.absoluteFillObject,
  },
  leafContainer: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leafOuter: {
    position: 'absolute',
    width: 28,
    height: 36,
    borderRadius: 14,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 14,
    borderBottomLeftRadius: 4,
    backgroundColor: '#52D9A0',
    opacity: 0.9,
    transform: [{ rotate: '-20deg' }],
  },
  leafVein: {
    position: 'absolute',
    width: 1.5,
    height: 28,
    backgroundColor: 'rgba(10, 15, 30, 0.5)',
    borderRadius: 1,
    transform: [{ rotate: '-20deg' }],
  },
  leafHighlight: {
    position: 'absolute',
    width: 8,
    height: 18,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    top: 4,
    left: 6,
    transform: [{ rotate: '-20deg' }],
  },
  leafDot: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4F8EF7',
    bottom: 4,
    right: 6,
  },
  appName: {
    fontSize: 34,
    color: '#F0F4FF',
    letterSpacing: 0.5,
    textShadowColor: 'rgba(79, 142, 247, 0.4)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 12,
  },

  // Tagline
  taglineSection: {
    alignItems: 'center',
    gap: 2,
  },
  tagline: {
    fontSize: 16,
    color: '#8A9BBF',
    textAlign: 'center',
    letterSpacing: 0.3,
    lineHeight: 24,
  },

  // Tree section
  treeSection: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 200,
  },
  treeContainer: {
    width: 200,
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerHalo: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: 1,
    borderColor: '#4F8EF7',
  },
  innerHalo: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 1,
    borderColor: '#52D9A0',
  },
  branchContainer: {
    /*
     * Fill the 200×200 treeContainer exactly.
     * All lines and dots are positioned with explicit left/top values
     * relative to the center (100, 100), so no overflow clipping is needed.
     */
    position: 'absolute',
    top: 0,
    left: 0,
    width: 200,
    height: 200,
  },
  branchLine: {
    position: 'absolute',
    height: 1.5,
    backgroundColor: '#4F8EF7',
    borderRadius: 1,
    transformOrigin: 'left center',
  },
  branchGlow: {
    position: 'absolute',
    height: 3,
    backgroundColor: '#4F8EF7',
    borderRadius: 2,
    opacity: 0.25,
    transformOrigin: 'left center',
  },
  branchDot: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#52D9A0',
  },
  branchDotGlow: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#52D9A0',
    opacity: 0.2,
  },
  trunk: {
    position: 'absolute',
    width: 1.5,
    height: 40,
    backgroundColor: '#4F8EF7',
    borderRadius: 1,
    bottom: '50%',
    transformOrigin: 'bottom center',
  },
  centerOrb: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(79, 142, 247, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(79, 142, 247, 0.4)',
  },
  centerOrbCore: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#4F8EF7',
    shadowColor: '#4F8EF7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 6,
    elevation: 4,
  },

  // Description
  descSection: {
    paddingHorizontal: 8,
  },
  description: {
    fontSize: 15,
    color: '#8A9BBF',
    textAlign: 'center',
    lineHeight: 24,
    letterSpacing: 0.2,
  },

  // Buttons
  buttonsSection: {
    width: '100%',
    gap: 12,
  },
  primaryButtonWrapper: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#4F8EF7',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  primaryButton: {
    width: '100%',
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  primaryButtonText: {
    fontSize: 17,
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  secondaryButton: {
    width: '100%',
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(79, 142, 247, 0.45)',
    backgroundColor: 'rgba(79, 142, 247, 0.06)',
  },
  secondaryButtonText: {
    fontSize: 17,
    color: '#4F8EF7',
    letterSpacing: 0.3,
  },
  buttonPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.98 }],
  },

  // Footer
  footer: {
    alignItems: 'center',
    gap: 2,
  },
  footerText: {
    fontSize: 11,
    color: 'rgba(138, 155, 191, 0.55)',
    textAlign: 'center',
    letterSpacing: 0.2,
  },
});
