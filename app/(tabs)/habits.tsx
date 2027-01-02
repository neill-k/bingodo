import { Screen } from '@/components/screen';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  WEEKDAY_LABELS,
  computeHabitStreak,
  scheduleLabel,
} from '@/src/engine/habitSchedule';
import { useBingodoStore } from '@/src/store/useBingodoStore';
import { Habit } from '@/src/types/bingodo';
import { formatLocalDateKey } from '@/src/utils/dateUtils';
import { triggerLightHaptic, triggerStampHaptic } from '@/src/utils/haptics';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

export default function HabitsScreen() {
  const habits = useBingodoStore((s) => s.habits);
  const addHabit = useBingodoStore((s) => s.addHabit);
  const updateHabit = useBingodoStore((s) => s.updateHabit);
  const deleteHabit = useBingodoStore((s) => s.deleteHabit);
  const toggleHabitToday = useBingodoStore((s) => s.toggleHabitToday);

  const todayKey = formatLocalDateKey();
  const active = habits.filter((habit) => !habit.archived);
  const doneToday = active.filter((habit) => habit.completedDates.includes(todayKey)).length;

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [title, setTitle] = useState('');
  const [weekdays, setWeekdays] = useState<string[]>([]);

  const reset = () => {
    setEditing(null);
    setTitle('');
    setWeekdays([]);
  };

  const openCreate = () => {
    reset();
    setOpen(true);
  };

  const openEdit = (habit: Habit) => {
    setEditing(habit);
    setTitle(habit.title);
    setWeekdays((habit.weekdays ?? []).map(String));
    setOpen(true);
  };

  const save = () => {
    const trimmed = title.trim();
    if (!trimmed) return;
    const days = weekdays.map(Number);
    triggerStampHaptic();
    if (editing) {
      updateHabit(editing.id, {
        title: trimmed,
        weekdays: days,
        cadence: days.length > 0 && days.length < 7 ? 'weekly' : 'daily',
        targetPerWeek: days.length || 7,
      });
    } else {
      addHabit({
        title: trimmed,
        icon: '',
        cadence: days.length > 0 && days.length < 7 ? 'weekly' : 'daily',
        targetPerWeek: days.length || 7,
        autoDealHorizon: 'daily',
        weekdays: days,
      });
    }
    setOpen(false);
    reset();
  };

  return (
    <Screen>
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1 gap-1">
          <Text variant="h3">Habits</Text>
          <Text variant="muted">
            {doneToday} of {active.length} checked in today
          </Text>
        </View>
        <Button onPress={openCreate}>
          <Text>New habit</Text>
        </Button>
      </View>

      {active.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No habits yet</CardTitle>
            <CardDescription>Add a daily check-in or pick specific weekdays.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onPress={openCreate}>
              <Text>Add your first habit</Text>
            </Button>
          </CardContent>
        </Card>
      ) : (
        active.map((habit) => {
          const done = habit.completedDates.includes(todayKey);
          return (
            <Card key={habit.id}>
              <CardContent className="flex-row items-center gap-3 pt-6">
                <Checkbox
                  checked={done}
                  onCheckedChange={() => {
                    triggerLightHaptic();
                    toggleHabitToday(habit.id);
                  }}
                />
                <Pressable className="flex-1 gap-1" onPress={() => openEdit(habit)}>
                  <Text className={done ? 'text-muted-foreground line-through' : ''}>
                    {habit.title}
                  </Text>
                  <View className="flex-row flex-wrap gap-2">
                    <Badge variant="secondary">
                      <Text>{scheduleLabel(habit)}</Text>
                    </Badge>
                    <Badge variant="outline">
                      <Text>{computeHabitStreak(habit, todayKey)} day streak</Text>
                    </Badge>
                  </View>
                </Pressable>
              </CardContent>
            </Card>
          );
        })
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit habit' : 'New habit'}</DialogTitle>
          </DialogHeader>
          <View className="gap-3">
            <View className="gap-1.5">
              <Label>Name</Label>
              <Input value={title} onChangeText={setTitle} placeholder="Morning walk" />
            </View>
            <View className="gap-1.5">
              <Label>Schedule</Label>
              <Text variant="muted">Leave all days off for every day.</Text>
              <ToggleGroup
                type="multiple"
                variant="outline"
                value={weekdays}
                onValueChange={setWeekdays}
                className="flex-wrap"
              >
                {WEEKDAY_LABELS.map((label, index) => (
                  <ToggleGroupItem
                    key={label}
                    value={String(index)}
                    isFirst={index === 0}
                    isLast={index === 6}
                  >
                    <Text>{label}</Text>
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </View>
          </View>
          <DialogFooter>
            {editing ? (
              <Button
                variant="destructive"
                onPress={() => {
                  deleteHabit(editing.id);
                  setOpen(false);
                  reset();
                }}
              >
                <Text>Delete</Text>
              </Button>
            ) : null}
            <Button onPress={save}>
              <Text>Save</Text>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Screen>
  );
}
