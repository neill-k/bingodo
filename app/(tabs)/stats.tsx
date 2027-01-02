import { Screen } from '@/components/screen';
import { ListRow, Section } from '@/components/section';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Text } from '@/components/ui/text';
import { ActivityHeatmap } from '@/src/components/ActivityHeatmap';
import { GoogleAccountCard } from '@/src/components/GoogleAccountCard';
import { WeeklyXpChart } from '@/src/components/WeeklyXpChart';
import { buildActivityHeatmap, buildWeeklyChartData, getLevelInfo } from '@/src/engine/levels';
import { useBingodoStore } from '@/src/store/useBingodoStore';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

export default function StatsScreen() {
  const xp = useBingodoStore((s) => s.xp);
  const totalBingos = useBingodoStore((s) => s.totalBingos);
  const totalTasksCompleted = useBingodoStore((s) => s.totalTasksCompleted);
  const activityByDate = useBingodoStore((s) => s.activityByDate);
  const winLog = useBingodoStore((s) => s.winLog);
  const ocrSettings = useBingodoStore((s) => s.ocrSettings);
  const setOcrSettings = useBingodoStore((s) => s.setOcrSettings);
  const clearAllData = useBingodoStore((s) => s.clearAllData);

  const [confirmClear, setConfirmClear] = useState(false);
  const level = useMemo(() => getLevelInfo(xp), [xp]);
  const heatmap = useMemo(() => buildActivityHeatmap(activityByDate, 70), [activityByDate]);
  const weekly = useMemo(() => buildWeeklyChartData(activityByDate), [activityByDate]);

  return (
    <Screen>
      <View className="gap-1">
        <Text variant="h3">Stats</Text>
        <Text variant="muted">Progress from tasks, habits, and bingo lines.</Text>
      </View>

      <GoogleAccountCard />

      <Section title={`Level ${level.level}`} description={`${level.totalXp.toLocaleString()} XP`}>
        <Progress value={Math.round(level.progress * 100)} />
        <Text variant="muted">
          {level.currentLevelXp} / {level.nextLevelXp} XP to the next level
        </Text>
      </Section>

      <View className="flex-row gap-8">
        <View className="flex-1 gap-1">
          <Text variant="muted">Tasks done</Text>
          <Text className="text-2xl font-semibold">{totalTasksCompleted}</Text>
        </View>
        <View className="flex-1 gap-1">
          <Text variant="muted">Bingos</Text>
          <Text className="text-2xl font-semibold">{totalBingos}</Text>
        </View>
      </View>

      <Section title="Activity">
        <ActivityHeatmap cells={heatmap} />
      </Section>

      <Section title="Last 7 days">
        <WeeklyXpChart data={weekly} />
      </Section>

      <Section title="Recent bingos">
        {winLog.length === 0 ? (
          <Text variant="muted">Complete a bingo line to see it here.</Text>
        ) : (
          <View>
            {winLog.slice(0, 8).map((entry, index, list) => (
              <ListRow key={entry.id} last={index === list.length - 1}>
                <View className="flex-row justify-between gap-2">
                  <Text className="flex-1">{entry.label}</Text>
                  <Text variant="muted">+{entry.points} XP</Text>
                </View>
              </ListRow>
            ))}
          </View>
        )}
      </Section>

      <Section title="Scan settings" description="On-device scanning works without an API key.">
        <View className="flex-row flex-wrap gap-2">
          {(['on-device', 'openai', 'gemini'] as const).map((provider) => (
            <Button
              key={provider}
              size="sm"
              variant={ocrSettings.provider === provider ? 'default' : 'outline'}
              onPress={() => setOcrSettings({ provider })}
            >
              <Text>{provider}</Text>
            </Button>
          ))}
        </View>
        {ocrSettings.provider !== 'on-device' ? (
          <View className="gap-1.5">
            <Label>API key</Label>
            <Input
              value={ocrSettings.apiKey}
              onChangeText={(apiKey) => setOcrSettings({ apiKey })}
              secureTextEntry
              autoCapitalize="none"
            />
          </View>
        ) : null}
      </Section>

      <Section
        title="Reset"
        description="Clears tasks, habits, goals, boards, and stats on this account."
      >
        {confirmClear ? (
          <View className="flex-row gap-2">
            <Button variant="outline" onPress={() => setConfirmClear(false)}>
              <Text>Cancel</Text>
            </Button>
            <Button
              variant="destructive"
              onPress={() => {
                clearAllData();
                setConfirmClear(false);
              }}
            >
              <Text>Clear all data</Text>
            </Button>
          </View>
        ) : (
          <Button variant="outline" className="self-start" onPress={() => setConfirmClear(true)}>
            <Text>Clear all data</Text>
          </Button>
        )}
      </Section>
    </Screen>
  );
}
