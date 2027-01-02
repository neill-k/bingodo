import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Text } from '@/components/ui/text';
import { CompletionCelebration } from '@/src/types/bingodo';
import { View } from 'react-native';

export function CelebrationModal({
  celebration,
  onClose,
}: {
  celebration: CompletionCelebration | null;
  onClose: () => void;
}) {
  const open = Boolean(celebration);
  const title = celebration?.newWins.some((win) => win.type === 'blackout')
    ? 'Blackout'
    : 'Bingo';

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {celebration
              ? `${celebration.squareTitle} completed a line. +${celebration.totalXpGained} XP.`
              : ''}
          </DialogDescription>
        </DialogHeader>
        <View className="gap-2">
          {celebration?.breakdown.map((item) => (
            <View key={item.label} className="flex-row items-center justify-between">
              <Text className="text-sm">{item.label}</Text>
              <Text className="text-sm text-muted-foreground">+{item.points}</Text>
            </View>
          ))}
        </View>
        <DialogFooter>
          <Button onPress={onClose}>
            <Text>Continue</Text>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
