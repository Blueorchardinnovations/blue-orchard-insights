import { Stack } from "expo-router";
import { PremiumGuard } from "@/lib/subscription/PremiumGuard";

export default function AppLayout() {
  return (
    <PremiumGuard>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="new-session"
          options={{
            presentation: "modal",
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="session/[id]/index"
          options={{
            headerShown: true,
            headerStyle: { backgroundColor: "#0A0F1E" },
            headerTintColor: "#4F8EF7",
            headerTitle: "",
            headerBackTitle: "Sessions",
          }}
        />
        <Stack.Screen
          name="session/[id]/questions"
          options={{
            headerShown: true,
            headerStyle: { backgroundColor: "#0A0F1E" },
            headerTintColor: "#4F8EF7",
            headerTitle: "Questions",
          }}
        />
        <Stack.Screen
          name="session/[id]/debrief"
          options={{
            headerShown: true,
            headerStyle: { backgroundColor: "#0A0F1E" },
            headerTintColor: "#4F8EF7",
            headerTitle: "Debrief",
          }}
        />
        <Stack.Screen
          name="attachment-flow/new-assessment"
          options={{
            headerShown: true,
            headerStyle: { backgroundColor: "#0A0F1E" },
            headerTintColor: "#4F8EF7",
            headerTitle: "New Assessment",
          }}
        />
        <Stack.Screen
          name="attachment-flow/record"
          options={{
            headerShown: true,
            headerStyle: { backgroundColor: "#0A0F1E" },
            headerTintColor: "#4F8EF7",
            headerTitle: "Record",
          }}
        />
        <Stack.Screen
          name="attachment-flow/upload"
          options={{
            headerShown: true,
            headerStyle: { backgroundColor: "#0A0F1E" },
            headerTintColor: "#4F8EF7",
            headerTitle: "Upload",
          }}
        />
        <Stack.Screen
          name="attachment-flow/[id]/result"
          options={{
            headerShown: true,
            headerStyle: { backgroundColor: "#0A0F1E" },
            headerTintColor: "#4F8EF7",
            headerTitle: "Result",
          }}
        />
        <Stack.Screen
          name="prospects/[id]/index"
          options={{
            headerShown: true,
            headerStyle: { backgroundColor: "#0A0F1E" },
            headerTintColor: "#4F8EF7",
            headerTitle: "",
            headerBackTitle: "People",
          }}
        />
        <Stack.Screen
          name="event-log"
          options={{
            headerShown: true,
            headerStyle: { backgroundColor: "#0A0F1E" },
            headerTintColor: "#4F8EF7",
            headerTitle: "Event Log",
          }}
        />
      </Stack>
    </PremiumGuard>
  );
}
