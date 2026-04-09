import { View, Text, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface ScreenHeaderProps {
  title: string;
  rightAction?: {
    icon: React.ReactNode;
    onPress: () => void;
  };
  subtitle?: string;
}

export function ScreenHeader({ title, rightAction, subtitle }: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
      <View style={styles.row}>
        <Text style={styles.title}>{title}</Text>
        {rightAction ? (
          <Pressable
            onPress={rightAction.onPress}
            style={styles.rightButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            {rightAction.icon}
          </Pressable>
        ) : null}
      </View>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingBottom: 8,
    backgroundColor: "#0A0F1E",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: {
    fontSize: 34,
    fontWeight: "700",
    color: "#F0F4FF",
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    color: "#8A9BBF",
    marginTop: 4,
  },
  rightButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(79, 142, 247, 0.15)",
    justifyContent: "center",
    alignItems: "center",
  },
});
