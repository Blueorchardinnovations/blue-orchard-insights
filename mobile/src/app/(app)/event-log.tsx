import React from "react";
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { Stack } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/api";

const NAVY = "#0A0F1E";
const CARD_BG = "#131929";
const TEXT_PRIMARY = "#F0F4FF";
const TEXT_SECONDARY = "#8A9BBF";
const BORDER = "rgba(255,255,255,0.08)";
const PRIMARY = "#4F8EF7";

type EventItem = {
  id: string;
  event: string;
  screen?: string | null;
  data?: Record<string, unknown> | null;
  createdAt: string;
};

function relativeTime(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffMs = now - then;
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 10) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export default function EventLogScreen() {
  const { data: events, isLoading } = useQuery({
    queryKey: ["events"],
    queryFn: () => api.get<EventItem[]>("/api/events"),
  });

  const sorted = (events ?? []).slice().sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return (
    <View style={{ flex: 1, backgroundColor: NAVY }} testID="event-log-screen">
      <Stack.Screen
        options={{
          title: "Event Log",
          headerStyle: { backgroundColor: NAVY },
          headerTintColor: PRIMARY,
        }}
      />
      {isLoading ? (
        <View
          testID="loading-indicator"
          style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        >
          <ActivityIndicator color={PRIMARY} size="large" />
        </View>
      ) : sorted.length === 0 ? (
        <View
          testID="empty-state"
          style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 40 }}
        >
          <Text
            style={{
              fontSize: 17,
              fontWeight: "600",
              color: TEXT_PRIMARY,
              marginBottom: 8,
              textAlign: "center",
            }}
          >
            No events recorded yet
          </Text>
          <Text
            style={{
              fontSize: 14,
              color: TEXT_SECONDARY,
              textAlign: "center",
              lineHeight: 21,
            }}
          >
            Events will appear here as you navigate through the app.
          </Text>
        </View>
      ) : (
        <ScrollView
          testID="event-list"
          contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
        >
          <View
            style={{
              backgroundColor: CARD_BG,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: BORDER,
              overflow: "hidden",
            }}
          >
            {sorted.map((item, index) => (
              <React.Fragment key={item.id}>
                <View
                  testID="event-row"
                  style={{
                    paddingHorizontal: 16,
                    paddingVertical: 13,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "700",
                        color: TEXT_PRIMARY,
                        letterSpacing: -0.1,
                        marginBottom: item.screen ? 3 : 0,
                      }}
                      numberOfLines={1}
                    >
                      {item.event}
                    </Text>
                    {item.screen ? (
                      <Text
                        style={{ fontSize: 12, color: TEXT_SECONDARY }}
                        numberOfLines={1}
                      >
                        {item.screen}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={{ fontSize: 12, color: TEXT_SECONDARY, flexShrink: 0 }}>
                    {relativeTime(item.createdAt)}
                  </Text>
                </View>
                {index < sorted.length - 1 ? (
                  <View
                    style={{
                      height: 0.5,
                      backgroundColor: BORDER,
                      marginLeft: 16,
                    }}
                  />
                ) : null}
              </React.Fragment>
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
}
