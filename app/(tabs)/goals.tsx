import { Screen } from '@/components/screen';
import { ListRow, Section } from '@/components/section';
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
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { Textarea } from '@/components/ui/textarea';
import { useBingodoStore } from '@/src/store/useBingodoStore';
import { addDaysToKey, formatLocalDateKey, formatShortDate } from '@/src/utils/dateUtils';
import { triggerStampHaptic } from '@/src/utils/haptics';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

export default function GoalsScreen() {
  const goals = useBingodoStore((s) => s.goals);
  const addGoal = useBingodoStore((s) => s.addGoal);
  const addMilestoneToGoal = useBingodoStore((s) => s.addMilestoneToGoal);
  const toggleMilestone = useBingodoStore((s) => s.toggleMilestone);
  const deleteGoal = useBingodoStore((s) => s.deleteGoal);
  const addTask = useBingodoStore((s) => s.addTask);

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [milestones, setMilestones] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const totals = useMemo(() => {
    let total = 0;
    let done = 0;
    for (const goal of goals) {
      total += goal.milestones.length;
      done += goal.milestones.filter((m) => m.completed).length;
    }
    return { total, done };
  }, [goals]);

  const create = () => {
    if (!title.trim()) return;
    triggerStampHaptic();
    addGoal({
      title: title.trim(),
      description: description.trim(),
      category: 'Personal',
      targetDate: addDaysToKey(formatLocalDateKey(), 60),
      milestoneTitles: milestones
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    });
    setOpen(false);
    setTitle('');
    setDescription('');
    setMilestones('');
  };

  return (
    <Screen>
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1 gap-1">
          <Text variant="h3">Goals</Text>
          <Text variant="muted">
            {totals.done} of {totals.total} milestones complete
          </Text>
        </View>
        <Button onPress={() => setOpen(true)}>
          <Text>New goal</Text>
        </Button>
      </View>

      {goals.length === 0 ? (
        <View className="gap-3">
          <Text className="font-medium">No goals yet</Text>
          <Text variant="muted">Break a larger outcome into milestones, then add them as tasks.</Text>
          <Button onPress={() => setOpen(true)}>
            <Text>Create a goal</Text>
          </Button>
        </View>
      ) : (
        goals.map((goal, goalIndex) => {
          const done = goal.milestones.filter((m) => m.completed).length;
          const pct = goal.milestones.length
            ? Math.round((done / goal.milestones.length) * 100)
            : 0;
          return (
            <View key={goal.id} className="gap-4">
              <Section
                title={goal.title}
                description={
                  goal.description
                    ? `${goal.description} · ${formatShortDate(goal.targetDate)}`
                    : formatShortDate(goal.targetDate)
                }
              >
                <Progress value={pct} />
                <View>
                  {goal.milestones.map((milestone, index) => (
                    <ListRow key={milestone.id} last={index === goal.milestones.length - 1}>
                      <View className="gap-2">
                        <View className="flex-row items-center gap-3">
                          <Checkbox
                            checked={milestone.completed}
                            onCheckedChange={() => toggleMilestone(goal.id, milestone.id)}
                          />
                          <Text
                            className={`flex-1 ${milestone.completed ? 'text-muted-foreground line-through' : ''}`}
                          >
                            {milestone.title}
                          </Text>
                        </View>
                        {!milestone.completed ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="self-start"
                            onPress={() =>
                              addTask({
                                title: milestone.title,
                                dueDate: formatLocalDateKey(),
                              })
                            }
                          >
                            <Text>Add as task</Text>
                          </Button>
                        ) : null}
                      </View>
                    </ListRow>
                  ))}
                </View>
                <View className="flex-row gap-2">
                  <Input
                    className="flex-1"
                    value={drafts[goal.id] ?? ''}
                    onChangeText={(value) => setDrafts((prev) => ({ ...prev, [goal.id]: value }))}
                    placeholder="Add milestone"
                  />
                  <Button
                    variant="secondary"
                    onPress={() => {
                      const text = (drafts[goal.id] ?? '').trim();
                      if (!text) return;
                      addMilestoneToGoal(goal.id, text);
                      setDrafts((prev) => ({ ...prev, [goal.id]: '' }));
                    }}
                  >
                    <Text>Add</Text>
                  </Button>
                </View>
                <Button variant="ghost" className="self-start" onPress={() => deleteGoal(goal.id)}>
                  <Text>Delete goal</Text>
                </Button>
              </Section>
              {goalIndex < goals.length - 1 ? <Separator /> : null}
            </View>
          );
        })
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New goal</DialogTitle>
          </DialogHeader>
          <View className="gap-3">
            <View className="gap-1.5">
              <Label>Title</Label>
              <Input value={title} onChangeText={setTitle} />
            </View>
            <View className="gap-1.5">
              <Label>Description</Label>
              <Textarea value={description} onChangeText={setDescription} />
            </View>
            <View className="gap-1.5">
              <Label>Milestones</Label>
              <Textarea
                value={milestones}
                onChangeText={setMilestones}
                placeholder="One milestone per line"
              />
            </View>
          </View>
          <DialogFooter>
            <Button onPress={create}>
              <Text>Create</Text>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Screen>
  );
}
