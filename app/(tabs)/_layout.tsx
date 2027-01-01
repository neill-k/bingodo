import React from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BarChart3,
  Camera,
  Grid3x3,
  Repeat,
  Target,
} from 'lucide-react-native';
import { COLORS, FONTS } from '@/src/theme/stationery';
import { useAuthStore } from '@/src/store/useAuthStore';
import { LandingPage } from '@/src/components/LandingPage';

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const status = useAuthStore((s) => s.status);
  const bottomInset = Platform.OS === 'web' ? 8 : Math.max(insets.bottom, 8);

  if (status === 'initializing') {
    return (
      <View style={styles.loadingScreen}>
        <Text style={styles.loadingWordmark}>bingodo</Text>
        <ActivityIndicator size="small" color={COLORS.stamp} />
      </View>
    );
  }

  if (status !== 'signed_in') {
    return <LandingPage />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: COLORS.paper },
        tabBarActiveTintColor: COLORS.stamp,
        tabBarInactiveTintColor: COLORS.inkMuted,
        tabBarLabelStyle: styles.tabLabel,
        tabBarStyle: {
          backgroundColor: COLORS.card,
          borderTopWidth: 1,
          borderTopColor: COLORS.line,
          height: 64 + bottomInset,
          paddingTop: 4,
          paddingBottom: bottomInset,
          elevation: 0,
        },
        tabBarItemStyle: styles.tabItem,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Boards',
          tabBarIcon: ({ color, size }) => (
            <Grid3x3 color={color} size={size - 2} strokeWidth={1.9} />
          ),
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: 'Scan',
          tabBarIcon: ({ color, size }) => (
            <Camera color={color} size={size - 2} strokeWidth={1.9} />
          ),
        }}
      />
      <Tabs.Screen
        name="habits"
        options={{
          title: 'Habits',
          tabBarIcon: ({ color, size }) => (
            <Repeat color={color} size={size - 2} strokeWidth={1.9} />
          ),
        }}
      />
      <Tabs.Screen
        name="goals"
        options={{
          title: 'Goals',
          tabBarIcon: ({ color, size }) => (
            <Target color={color} size={size - 2} strokeWidth={1.9} />
          ),
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: 'Stats',
          tabBarIcon: ({ color, size }) => (
            <BarChart3 color={color} size={size - 2} strokeWidth={1.9} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    backgroundColor: COLORS.paper,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  loadingWordmark: {
    fontFamily: FONTS.serif,
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.ink,
    letterSpacing: -0.4,
  },
  tabLabel: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
    letterSpacing: 0.2,
    marginTop: 0,
    marginBottom: 2,
  },
  tabItem: {
    paddingVertical: 0,
    justifyContent: 'center',
  },
});
