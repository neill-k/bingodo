import { Text } from '@/components/ui/text';
import { WeeklyBarPoint } from '@/src/engine/levels';
import { View } from 'react-native';

export function WeeklyXpChart({ data }: { data: WeeklyBarPoint[] }) {
  const maxXp = Math.max(60, ...data.map((point) => point.xp));
  return (
    <View className="gap-2">
      <View className="h-32 flex-row items-end gap-2">
        {data.map((point) => (
          <View key={point.date} className="flex-1 items-center gap-1">
            <View
              className="w-full rounded-sm bg-primary"
              style={{ height: Math.max(4, (point.xp / maxXp) * 96) }}
            />
            <Text variant="muted">{point.dayLabel}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
