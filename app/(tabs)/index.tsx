import { Screen } from '@/components/screen';
import { ListRow, Section } from '@/components/section';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Text } from '@/components/ui/text';
import { Textarea } from '@/components/ui/textarea';
import { CelebrationModal } from '@/src/components/CelebrationModal';
import { squaresToBingo } from '@/src/engine/boardSync';
import { computeHabitStreak, isHabitDueToday } from '@/src/engine/habitSchedule';
import { overdueLabel, todayTasks, upcomingTasks } from '@/src/engine/taskList';
import { useBingodoStore } from '@/src/store/useBingodoStore';
import { Task } from '@/src/types/bingodo';
import { addDaysToKey, formatLocalDateKey, formatShortDate } from '@/src/utils/dateUtils';
import { triggerLightHaptic, triggerStampHaptic } from '@/src/utils/haptics';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

export default function TodayScreen() {
  const router = useRouter();
  const tasks = useBingodoStore((s) => s.tasks);
  const habits = useBingodoStore((s) => s.habits);
  const boards = useBingodoStore((s) => s.boards);
  const celebration = useBingodoStore((s) => s.celebration);
  const addTask = useBingodoStore((s) => s.addTask);
  const updateTask = useBingodoStore((s) => s.updateTask);
  const toggleTask = useBingodoStore((s) => s.toggleTask);
  const deleteTask = useBingodoStore((s) => s.deleteTask);
  const toggleHabitToday = useBingodoStore((s) => s.toggleHabitToday);
  const dismissCelebration = useBingodoStore((s) => s.dismissCelebration);

  const todayKey = formatLocalDateKey();
  const [view, setView] = useState('today');
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState<Task | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editDue, setEditDue] = useState('');

  const visibleTasks = useMemo(
    () => (view === 'today' ? todayTasks(tasks, todayKey) : upcomingTasks(tasks, todayKey)),
    [tasks, todayKey, view]
  );
  const dueHabits = useMemo(
    () => habits.filter((habit) => isHabitDueToday(habit, todayKey)),
    [habits, todayKey]
  );
  const bingoHint = squaresToBingo(boards.daily.squares, 3, 'daily');

  const openEditor = (task: Task) => {
    setEditing(task);
    setEditTitle(task.title);
    setEditNotes(task.notes ?? '');
    setEditDue(task.dueDate ?? '');
  };

  const saveEditor = () => {
    if (!editing) return;
    updateTask(editing.id, {
      title: editTitle,
      notes: editNotes,
      dueDate: editDue,
    });
    setEditing(null);
  };

  return (
    <Screen>
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1 gap-1">
          <Text variant="h3">Today</Text>
          <Text variant="muted">{formatShortDate(todayKey)}</Text>
        </View>
        <Button variant="outline" size="sm" onPress={() => router.push('/(tabs)/scan')}>
          <Text>Scan list</Text>
        </Button>
      </View>

      {bingoHint ? (
        <Pressable onPress={() => router.push('/(tabs)/bingo')}>
          <Badge variant="secondary">
            <Text>{bingoHint.label}</Text>
          </Badge>
        </Pressable>
      ) : null}

      <View className="flex-row gap-2">
        <Input
          className="flex-1"
          value={draft}
          onChangeText={setDraft}
          placeholder="Add a task"
          returnKeyType="done"
          onSubmitEditing={() => {
            if (!draft.trim()) return;
            addTask({ title: draft, dueDate: view === 'today' ? todayKey : addDaysToKey(todayKey, 1) });
            setDraft('');
          }}
        />
        <Button
          onPress={() => {
            if (!draft.trim()) return;
            triggerStampHaptic();
            addTask({
              title: draft,
              dueDate: view === 'today' ? todayKey : addDaysToKey(todayKey, 1),
            });
            setDraft('');
          }}
        >
          <Text>Add</Text>
        </Button>
      </View>

      <Tabs value={view} onValueChange={setView}>
        <TabsList className="w-full">
          <TabsTrigger value="today" className="flex-1">
            <Text>Today</Text>
          </TabsTrigger>
          <TabsTrigger value="upcoming" className="flex-1">
            <Text>Upcoming</Text>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {view === 'today' ? (
        <Section
          title="Habits"
          description={
            dueHabits.length === 0
              ? 'No habits scheduled for today.'
              : `${dueHabits.filter((h) => h.completedDates.includes(todayKey)).length} of ${dueHabits.length} checked in`
          }
        >
          {dueHabits.length === 0 ? (
            <Button variant="outline" onPress={() => router.push('/(tabs)/habits')}>
              <Text>Add a habit</Text>
            </Button>
          ) : (
            <View>
              {dueHabits.map((habit, index) => {
                const done = habit.completedDates.includes(todayKey);
                return (
                  <ListRow key={habit.id} last={index === dueHabits.length - 1}>
                    <Pressable
                      className="flex-row items-center gap-3"
                      onPress={() => {
                        triggerLightHaptic();
                        toggleHabitToday(habit.id);
                      }}
                    >
                      <Checkbox checked={done} onCheckedChange={() => toggleHabitToday(habit.id)} />
                      <View className="flex-1 gap-0.5">
                        <Text className={done ? 'text-muted-foreground line-through' : ''}>
                          {habit.title}
                        </Text>
                        <Text variant="muted">
                          {computeHabitStreak(habit, todayKey)} day streak
                        </Text>
                      </View>
                    </Pressable>
                  </ListRow>
                );
              })}
            </View>
          )}
        </Section>
      ) : null}

      <Section
        title={view === 'today' ? 'Tasks' : 'Upcoming'}
        description={
          visibleTasks.length === 0
            ? view === 'today'
              ? 'Nothing due today. Add a task above.'
              : 'No upcoming tasks yet.'
            : `${visibleTasks.filter((task) => !task.completed).length} open`
        }
      >
        {visibleTasks.length > 0 ? (
          <View>
            {visibleTasks.map((task, index) => (
              <ListRow key={task.id} last={index === visibleTasks.length - 1}>
                <View className="flex-row items-start gap-3">
                  <Checkbox
                    checked={task.completed}
                    onCheckedChange={() => {
                      triggerStampHaptic();
                      toggleTask(task.id);
                    }}
                  />
                  <Pressable className="flex-1 gap-0.5" onPress={() => openEditor(task)}>
                    <Text className={task.completed ? 'text-muted-foreground line-through' : ''}>
                      {task.title}
                    </Text>
                    <Text variant="muted">
                      {[
                        overdueLabel(task, todayKey),
                        task.dueDate ? formatShortDate(task.dueDate) : 'No date',
                        task.notes,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </Pressable>
                </View>
              </ListRow>
            ))}
          </View>
        ) : null}
      </Section>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit task</DialogTitle>
          </DialogHeader>
          <View className="gap-3">
            <View className="gap-1.5">
              <Label>Title</Label>
              <Input value={editTitle} onChangeText={setEditTitle} />
            </View>
            <View className="gap-1.5">
              <Label>Notes</Label>
              <Textarea value={editNotes} onChangeText={setEditNotes} />
            </View>
            <View className="gap-1.5">
              <Label>Due date</Label>
              <Input
                value={editDue}
                onChangeText={setEditDue}
                placeholder="YYYY-MM-DD"
                autoCapitalize="none"
              />
              <View className="flex-row flex-wrap gap-2">
                <Button size="sm" variant="outline" onPress={() => setEditDue(todayKey)}>
                  <Text>Today</Text>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onPress={() => setEditDue(addDaysToKey(todayKey, 1))}
                >
                  <Text>Tomorrow</Text>
                </Button>
                <Button size="sm" variant="ghost" onPress={() => setEditDue('')}>
                  <Text>No date</Text>
                </Button>
              </View>
            </View>
          </View>
          <DialogFooter>
            <Button
              variant="destructive"
              onPress={() => {
                if (!editing) return;
                deleteTask(editing.id);
                setEditing(null);
              }}
            >
              <Text>Delete</Text>
            </Button>
            <Button onPress={saveEditor}>
              <Text>Save</Text>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CelebrationModal celebration={celebration} onClose={dismissCelebration} />
    </Screen>
  );
}
