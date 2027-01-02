import { Screen } from '@/components/screen';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Text } from '@/components/ui/text';
import { CelebrationModal } from '@/src/components/CelebrationModal';
import { squaresToBingo } from '@/src/engine/boardSync';
import { useBingodoStore } from '@/src/store/useBingodoStore';
import { BoardHorizon } from '@/src/types/bingodo';
import { triggerStampHaptic } from '@/src/utils/haptics';
import { Pressable, View } from 'react-native';

const HORIZONS: { key: BoardHorizon; label: string }[] = [
  { key: 'daily', label: 'Daily' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
];

export default function BingoScreen() {
  const boards = useBingodoStore((s) => s.boards);
  const activeHorizon = useBingodoStore((s) => s.activeHorizon);
  const setActiveHorizon = useBingodoStore((s) => s.setActiveHorizon);
  const toggleSquare = useBingodoStore((s) => s.toggleSquare);
  const toggleTask = useBingodoStore((s) => s.toggleTask);
  const toggleHabitToday = useBingodoStore((s) => s.toggleHabitToday);
  const celebration = useBingodoStore((s) => s.celebration);
  const dismissCelebration = useBingodoStore((s) => s.dismissCelebration);

  const board = boards[activeHorizon];
  const hint = squaresToBingo(board.squares, board.size, activeHorizon);

  return (
    <Screen>
      <View className="gap-1">
        <Text variant="h3">Bingo</Text>
        <Text variant="muted">Completing tasks and habits fills these squares.</Text>
      </View>

      <Tabs
        value={activeHorizon}
        onValueChange={(value) => setActiveHorizon(value as BoardHorizon)}
      >
        <TabsList className="w-full">
          {HORIZONS.map((item) => (
            <TabsTrigger key={item.key} value={item.key} className="flex-1">
              <Text>{item.label}</Text>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {hint ? (
        <Badge variant="secondary">
          <Text>{hint.label}</Text>
        </Badge>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>
            {activeHorizon === 'daily' ? 'Today' : activeHorizon === 'weekly' ? 'This week' : 'This month'}
          </CardTitle>
          <CardDescription>
            {board.squares.filter((sq) => sq.title.trim() && !sq.isFreeSpace).length} tasks on the board ·{' '}
            {board.squares.filter((sq) => sq.completed && !sq.isFreeSpace).length} complete
          </CardDescription>
        </CardHeader>
        <CardContent>
          <View className="gap-2">
            {Array.from({ length: board.size }, (_, row) => (
              <View key={row} className="flex-row gap-2">
                {board.squares.slice(row * board.size, row * board.size + board.size).map((square) => {
                  const empty = !square.isFreeSpace && !square.title.trim();
                  return (
                    <Pressable
                      key={square.id}
                      disabled={empty || square.isFreeSpace}
                      onPress={() => {
                        triggerStampHaptic();
                        if (square.taskId) toggleTask(square.taskId);
                        else if (square.habitId) toggleHabitToday(square.habitId);
                        else toggleSquare(activeHorizon, square.id);
                      }}
                      className={`min-h-16 flex-1 items-center justify-center rounded-md border p-1 ${
                        square.completed || square.isFreeSpace
                          ? 'border-primary bg-primary'
                          : 'border-border bg-background'
                      }`}
                    >
                      <Text
                        className={`text-center text-xs ${
                          square.completed || square.isFreeSpace
                            ? 'text-primary-foreground'
                            : 'text-foreground'
                        }`}
                        numberOfLines={3}
                      >
                        {square.isFreeSpace ? 'Free' : square.title || ''}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </CardContent>
      </Card>

      <CelebrationModal celebration={celebration} onClose={dismissCelebration} />
    </Screen>
  );
}
