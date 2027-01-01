import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Stack } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { COLORS } from '@/src/theme/stationery';
import { useAuthStore } from '@/src/store/useAuthStore';

WebBrowser.maybeCompleteAuthSession();

export default function RootLayout() {
  const initAuth = useAuthStore((s) => s.initAuth);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  return (
    <SafeAreaProvider style={{ flex: 1, backgroundColor: COLORS.paper }}>
      <StatusBar style="dark" backgroundColor={COLORS.paper} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: COLORS.paper },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
    </SafeAreaProvider>
  );
}
