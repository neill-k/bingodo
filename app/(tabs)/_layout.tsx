import { LandingPage } from '@/src/components/LandingPage';
import { useAuthStore } from '@/src/store/useAuthStore';
import { Tabs } from 'expo-router';
import {
  BarChart3,
  CalendarCheck,
  Grid3x3,
  Repeat,
  Target,
} from 'lucide-react-native';
import { useColorScheme } from 'nativewind';
import { ActivityIndicator, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { THEME } from '@/lib/theme';

export default function TabsLayout() {
  const status = useAuthStore((s) => s.status);
  const { colorScheme } = useColorScheme();
  const scheme = colorScheme === 'dark' ? 'dark' : 'light';
  const colors = THEME[scheme];

  if (status === 'initializing') {
    return (
      <View className="flex-1 items-center justify-center gap-3 bg-background">
        <Text className="text-lg font-semibold">bingodo</Text>
        <ActivityIndicator />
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
        tabBarActiveTintColor: colors.foreground,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
        },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Today',
          tabBarIcon: ({ color, size }) => <CalendarCheck color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="bingo"
        options={{
          title: 'Bingo',
          tabBarIcon: ({ color, size }) => <Grid3x3 color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="habits"
        options={{
          title: 'Habits',
          tabBarIcon: ({ color, size }) => <Repeat color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="goals"
        options={{
          title: 'Goals',
          tabBarIcon: ({ color, size }) => <Target color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: 'Stats',
          tabBarIcon: ({ color, size }) => <BarChart3 color={color} size={size} />,
        }}
      />
      <Tabs.Screen name="scan" options={{ href: null, title: 'Scan' }} />
    </Tabs>
  );
}
