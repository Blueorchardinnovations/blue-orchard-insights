import { Stack, router } from 'expo-router';
import { useState, useEffect } from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getEntries, clearEntries, subscribeToLog, type LogEntry } from '@/lib/error-log';

type CheckResult = {
  name: string;
  status: 'ok' | 'fail';
  detail: string;
};

// Metro requires static string literals in require() — no dynamic require(variable)
const MODULE_CHECKS: { name: string; load: () => unknown }[] = [
  { name: 'expo-web-browser',     load: () => require('expo-web-browser') },
  { name: 'expo-secure-store',    load: () => require('expo-secure-store') },
  { name: 'expo-document-picker', load: () => require('expo-document-picker') },
  { name: 'expo-av',              load: () => require('expo-av') },
  { name: 'expo-splash-screen',   load: () => require('expo-splash-screen') },
  { name: '@better-auth/expo/client', load: () => require('@better-auth/expo/client') },
];

export default function DebugScreen() {
  const [checks, setChecks] = useState<CheckResult[]>([]);
  const [env, setEnv] = useState<Record<string, string>>({});
  const [logEntries, setLogEntries] = useState<LogEntry[]>(getEntries());

  useEffect(() => {
    const results: CheckResult[] = MODULE_CHECKS.map(({ name, load }) => {
      try {
        const mod = load() as Record<string, unknown>;
        const keys = Object.keys(mod);
        return {
          name,
          status: 'ok',
          detail: `Loaded. Exports: ${keys.slice(0, 5).join(', ')}${keys.length > 5 ? '…' : ''}`,
        };
      } catch (e) {
        return {
          name,
          status: 'fail',
          detail: e instanceof Error ? e.message : String(e),
        };
      }
    });
    setChecks(results);

    setEnv({
      BACKEND_URL: process.env.EXPO_PUBLIC_BACKEND_URL ?? '(not set)',
      VIBECODE_BACKEND_URL: process.env.EXPO_PUBLIC_VIBECODE_BACKEND_URL ?? '(not set)',
      REVENUECAT_APPLE: process.env.EXPO_PUBLIC_VIBECODE_REVENUECAT_APPLE_KEY ? '(set)' : '(not set)',
    });
  }, []);

  useEffect(() => {
    setLogEntries(getEntries());
    return subscribeToLog(() => setLogEntries(getEntries()));
  }, []);

  const passCount = checks.filter(c => c.status === 'ok').length;
  const failCount = checks.filter(c => c.status === 'fail').length;

  return (
    <SafeAreaView className="flex-1 bg-black">
      <Stack.Screen options={{
        title: 'Debug',
        headerShown: true,
        headerStyle: { backgroundColor: '#000' },
        headerTintColor: '#fff',
        headerLeft: () => (
          <Pressable onPress={() => router.replace('/sign-in')} style={{ paddingRight: 16 }}>
            <Text style={{ color: '#fff', fontSize: 16 }}>← Sign In</Text>
          </Pressable>
        ),
      }} />
      <ScrollView className="flex-1 px-4 py-2">

        {/* Summary */}
        <View className="flex-row gap-3 mb-4">
          <View className="flex-1 bg-green-900 rounded-xl p-3 items-center">
            <Text className="text-green-400 text-2xl font-bold">{passCount}</Text>
            <Text className="text-green-400 text-xs">Passing</Text>
          </View>
          <View className="flex-1 bg-red-900 rounded-xl p-3 items-center">
            <Text className="text-red-400 text-2xl font-bold">{failCount}</Text>
            <Text className="text-red-400 text-xs">Failing</Text>
          </View>
        </View>

        {/* Module checks */}
        <Text className="text-gray-400 text-xs uppercase tracking-widest mb-2">Package Checks</Text>
        {checks.map(check => (
          <View key={check.name} className="bg-gray-900 rounded-xl p-3 mb-2">
            <View className="flex-row items-center gap-2 mb-1">
              <Text className={check.status === 'ok' ? 'text-green-400' : 'text-red-400'}>
                {check.status === 'ok' ? '✓' : '✗'}
              </Text>
              <Text className="text-white text-sm flex-1" numberOfLines={1}>{check.name}</Text>
            </View>
            <Text className="text-gray-400 text-xs" numberOfLines={3}>{check.detail}</Text>
          </View>
        ))}

        {/* Env vars */}
        <Text className="text-gray-400 text-xs uppercase tracking-widest mb-2 mt-4">Environment</Text>
        {Object.entries(env).map(([key, val]) => (
          <View key={key} className="bg-gray-900 rounded-xl p-3 mb-2">
            <Text className="text-gray-400 text-xs">{key}</Text>
            <Text className="text-white text-sm" numberOfLines={2}>{val}</Text>
          </View>
        ))}

        {/* Error Log */}
        <View className="flex-row items-center justify-between mb-2 mt-4">
          <Text className="text-gray-400 text-xs uppercase tracking-widest">Error Log ({logEntries.length})</Text>
          {logEntries.length > 0 && (
            <Pressable onPress={() => { clearEntries(); setLogEntries([]); }}>
              <Text className="text-red-400 text-xs">Clear</Text>
            </Pressable>
          )}
        </View>
        {logEntries.length === 0 ? (
          <View className="bg-gray-900 rounded-xl p-3 mb-2">
            <Text className="text-gray-500 text-xs">No errors captured yet.</Text>
          </View>
        ) : (
          logEntries.map((entry, i) => (
            <View key={i} className="bg-gray-900 rounded-xl p-3 mb-2">
              <View className="flex-row items-center gap-2 mb-1">
                <Text className={entry.level === 'error' ? 'text-red-400 text-xs' : 'text-yellow-400 text-xs'}>
                  {entry.level.toUpperCase()}
                </Text>
                <Text className="text-gray-500 text-xs flex-1" numberOfLines={1}>
                  {new Date(entry.timestamp).toLocaleTimeString()}
                </Text>
              </View>
              <Text className="text-gray-300 text-xs font-mono" numberOfLines={6}>{entry.message}</Text>
            </View>
          ))
        )}

      </ScrollView>
    </SafeAreaView>
  );
}
