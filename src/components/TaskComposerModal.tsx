import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Crown, Flame, X } from 'lucide-react-native';
import {
  BingoSquare,
  BoardHorizon,
  DraftTaskInput,
  TaskDifficulty,
} from '../types/bingodo';
import { HORIZON_LABEL } from '../engine/bingo';
import {
  addDaysToKey,
  formatClockTime,
  formatLocalDateKey,
  formatShortDate,
} from '../utils/dateUtils';
import {
  CARD_SHADOW,
  COLORS,
  FONTS,
  RADIUS,
  SPACING,
} from '../theme/stationery';

export interface TaskComposerModalProps {
  visible: boolean;
  horizon: BoardHorizon;
  initialSquare?: BingoSquare | null;
  onClose: () => void;
  onSave: (draft: DraftTaskInput) => void;
}

type DeadlinePresetId = '+30m' | '+1h' | '+3h' | '5pm' | '8pm' | '+1d' | '+3d';

const DAILY_DEADLINE_PRESETS: { id: DeadlinePresetId; label: string }[] = [
  { id: '+30m', label: '+30m' },
  { id: '+1h', label: '+1h' },
  { id: '+3h', label: '+3h' },
  { id: '5pm', label: '5pm' },
  { id: '8pm', label: '8pm' },
];

const EXTENDED_DEADLINE_PRESETS: { id: DeadlinePresetId; label: string }[] = [
  { id: '+1h', label: '+1h' },
  { id: '+3h', label: '+3h' },
  { id: '5pm', label: '5pm' },
  { id: '+1d', label: '+1d' },
  { id: '+3d', label: '+3d' },
];

const DIFFICULTIES: { id: TaskDifficulty; label: string }[] = [
  { id: 'easy', label: 'Easy' },
  { id: 'normal', label: 'Normal' },
  { id: 'hard', label: 'Hard' },
];

function computeDeadlineForPreset(preset: DeadlinePresetId): {
  deadlineAt: number;
  hotDurationMs: number;
} {
  const now = Date.now();
  if (preset === '+30m') {
    const duration = 30 * 60 * 1000;
    return { deadlineAt: now + duration, hotDurationMs: duration };
  }
  if (preset === '+1h') {
    const duration = 60 * 60 * 1000;
    return { deadlineAt: now + duration, hotDurationMs: duration };
  }
  if (preset === '+3h') {
    const duration = 3 * 60 * 60 * 1000;
    return { deadlineAt: now + duration, hotDurationMs: duration };
  }
  if (preset === '+1d') {
    const duration = 24 * 60 * 60 * 1000;
    return { deadlineAt: now + duration, hotDurationMs: duration };
  }
  if (preset === '+3d') {
    const duration = 3 * 24 * 60 * 60 * 1000;
    return { deadlineAt: now + duration, hotDurationMs: duration };
  }

  const targetHour = preset === '5pm' ? 17 : 20;
  const target = new Date(now);
  target.setHours(targetHour, 0, 0, 0);
  if (target.getTime() <= now + 5 * 60 * 1000) {
    target.setDate(target.getDate() + 1);
  }
  const deadlineAt = target.getTime();
  const hotDurationMs = Math.max(15 * 60 * 1000, deadlineAt - now);
  return { deadlineAt, hotDurationMs };
}

function formatDeadlinePreview(deadlineAt: number): string {
  const todayKey = formatLocalDateKey(new Date());
  const tomorrowKey = addDaysToKey(todayKey, 1);
  const targetKey = formatLocalDateKey(new Date(deadlineAt));
  if (targetKey === todayKey) {
    return formatClockTime(deadlineAt);
  }
  if (targetKey === tomorrowKey) {
    return `Tomorrow, ${formatClockTime(deadlineAt)}`;
  }
  return `${formatShortDate(targetKey)}, ${formatClockTime(deadlineAt)}`;
}

export function TaskComposerModal({
  visible,
  horizon,
  initialSquare,
  onClose,
  onSave,
}: TaskComposerModalProps) {
  const deadlinePresets =
    horizon === 'daily' ? DAILY_DEADLINE_PRESETS : EXTENDED_DEADLINE_PRESETS;
  const defaultPreset: DeadlinePresetId = horizon === 'daily' ? '+1h' : '+1d';

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [isHot, setIsHot] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<DeadlinePresetId | null>(
    defaultPreset
  );
  const [deadlineAt, setDeadlineAt] = useState<number | undefined>(undefined);
  const [hotDurationMs, setHotDurationMs] = useState<number | undefined>(
    undefined
  );
  const [isBoss, setIsBoss] = useState(false);
  const [difficulty, setDifficulty] = useState<TaskDifficulty>('normal');

  useEffect(() => {
    if (!visible) return;
    const isEditingExisting = Boolean(initialSquare?.title.trim());
    if (isEditingExisting && initialSquare) {
      setTitle(initialSquare.title);
      setNotes(initialSquare.notes ?? '');
      const activeHot = Boolean(
        initialSquare.isHot &&
          initialSquare.deadlineAt &&
          initialSquare.deadlineAt > Date.now()
      );
      setIsHot(activeHot);
      setDeadlineAt(activeHot ? initialSquare.deadlineAt : undefined);
      setHotDurationMs(activeHot ? initialSquare.hotDurationMs : undefined);
      setSelectedPreset(activeHot ? null : defaultPreset);
      setIsBoss(Boolean(initialSquare.isBoss));
      setDifficulty(initialSquare.difficulty ?? 'normal');
    } else {
      setTitle('');
      setNotes('');
      setIsHot(false);
      setSelectedPreset(defaultPreset);
      setDeadlineAt(undefined);
      setHotDurationMs(undefined);
      setIsBoss(false);
      setDifficulty('normal');
    }
  }, [visible, initialSquare, defaultPreset]);

  const handleToggleHot = (nextValue: boolean) => {
    setIsHot(nextValue);
    if (nextValue) {
      const preset = selectedPreset ?? defaultPreset;
      setSelectedPreset(preset);
      const computed = computeDeadlineForPreset(preset);
      setDeadlineAt(computed.deadlineAt);
      setHotDurationMs(computed.hotDurationMs);
    } else {
      setDeadlineAt(undefined);
      setHotDurationMs(undefined);
    }
  };

  const handleSelectPreset = (preset: DeadlinePresetId) => {
    setSelectedPreset(preset);
    const computed = computeDeadlineForPreset(preset);
    setDeadlineAt(computed.deadlineAt);
    setHotDurationMs(computed.hotDurationMs);
  };

  const handleSave = () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;

    let finalDeadline = deadlineAt;
    let finalDuration = hotDurationMs;
    if (isHot && (!finalDeadline || finalDeadline <= Date.now())) {
      const fallback = computeDeadlineForPreset(
        selectedPreset ?? defaultPreset
      );
      finalDeadline = fallback.deadlineAt;
      finalDuration = fallback.hotDurationMs;
    }

    const draft: DraftTaskInput = {
      title: trimmedTitle,
      notes: notes.trim() ? notes.trim() : undefined,
      isHot,
      deadlineAt: isHot ? finalDeadline : undefined,
      hotDurationMs: isHot ? finalDuration : undefined,
      isBoss,
      difficulty,
      habitId: initialSquare?.habitId,
      goalId: initialSquare?.goalId,
      milestoneId: initialSquare?.milestoneId,
    };

    onSave(draft);
  };

  const isEditing = Boolean(initialSquare?.title.trim());
  const canSave = title.trim().length > 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close task composer"
        />

        <View style={[styles.sheet, CARD_SHADOW]}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.kicker}>
                {HORIZON_LABEL[horizon].toUpperCase()}
              </Text>
              <Text style={styles.headerTitle}>
                {isEditing ? 'Edit Square' : 'New Bingo Task'}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <X size={18} color={COLORS.inkSoft} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Title */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Task title</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. Draft design brief, 20m walk, call dentist"
                placeholderTextColor={COLORS.inkMuted}
                style={styles.input}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={() => {
                  if (canSave) handleSave();
                }}
                maxLength={120}
              />
            </View>

            {/* Notes */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Notes (optional)</Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder="Add details, links, or sub-steps..."
                placeholderTextColor={COLORS.inkMuted}
                style={[styles.input, styles.multilineInput]}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                maxLength={400}
              />
            </View>

            {/* Hot / Expiring Toggle */}
            <View style={[styles.toggleCard, isHot && styles.toggleCardHot]}>
              <View style={styles.toggleHeader}>
                <View style={styles.toggleTitleRow}>
                  <View style={[styles.iconBadge, styles.iconBadgeHot]}>
                    <Flame size={15} color={COLORS.hot} strokeWidth={2.2} />
                  </View>
                  <View style={styles.toggleTextWrap}>
                    <Text style={styles.toggleTitle}>Hot Square (2× Speed)</Text>
                    <Text style={styles.toggleSub}>
                      Beat the countdown ring for 2× Speed Bonus XP
                    </Text>
                  </View>
                </View>
                <Switch
                  value={isHot}
                  onValueChange={handleToggleHot}
                  trackColor={{ false: COLORS.lineStrong, true: COLORS.hot }}
                  thumbColor={COLORS.white}
                />
              </View>

              {isHot ? (
                <View style={styles.presetSection}>
                  <View style={styles.presetRow}>
                    {deadlinePresets.map((preset) => {
                      const active = selectedPreset === preset.id;
                      return (
                        <Pressable
                          key={preset.id}
                          onPress={() => handleSelectPreset(preset.id)}
                          style={[
                            styles.presetChip,
                            active && styles.presetChipActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.presetChipText,
                              active && styles.presetChipTextActive,
                            ]}
                          >
                            {preset.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {deadlineAt ? (
                    <Text style={styles.deadlinePreview}>
                      Target stamp time: {formatDeadlinePreview(deadlineAt)}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </View>

            {/* Boss / Gold Toggle */}
            <View style={[styles.toggleCard, isBoss && styles.toggleCardBoss]}>
              <View style={styles.toggleHeader}>
                <View style={styles.toggleTitleRow}>
                  <View style={[styles.iconBadge, styles.iconBadgeBoss]}>
                    <Crown size={15} color={COLORS.boss} strokeWidth={2.2} />
                  </View>
                  <View style={styles.toggleTextWrap}>
                    <Text style={styles.toggleTitle}>Boss / Gold Square</Text>
                    <Text style={styles.toggleSub}>
                      Any bingo line passing through this square earns a 2× Line
                      Multiplier
                    </Text>
                  </View>
                </View>
                <Switch
                  value={isBoss}
                  onValueChange={setIsBoss}
                  trackColor={{
                    false: COLORS.lineStrong,
                    true: COLORS.bossBorder,
                  }}
                  thumbColor={COLORS.white}
                />
              </View>
            </View>

            {/* Difficulty Selector */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Difficulty</Text>
              <View style={styles.segmentRow}>
                {DIFFICULTIES.map((item) => {
                  const active = difficulty === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => setDifficulty(item.id)}
                      style={[
                        styles.segmentBtn,
                        active && styles.segmentBtnActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          active && styles.segmentTextActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={styles.helperCaption}>
                Smart Deal places Easy tasks near corners and Boss/Hot along
                center diagonals.
              </Text>
            </View>
          </ScrollView>

          {/* Footer */}
          <View style={styles.footer}>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [
                styles.cancelBtn,
                pressed && styles.btnPressed,
              ]}
            >
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={handleSave}
              disabled={!canSave}
              style={({ pressed }) => [
                styles.saveBtn,
                !canSave && styles.saveBtnDisabled,
                pressed && canSave && styles.btnPressed,
              ]}
            >
              <Text style={styles.saveBtnText}>
                {isEditing ? 'Save Changes' : 'Add to Board'}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(43, 36, 29, 0.48)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.md,
  },
  sheet: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '90%',
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.paperAlt,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  kicker: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.3,
    color: COLORS.inkMuted,
    marginBottom: 2,
  },
  headerTitle: {
    fontFamily: FONTS.serif,
    fontSize: 19,
    fontWeight: '700',
    color: COLORS.ink,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.inkSoft,
    letterSpacing: 0.2,
  },
  input: {
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14.5,
    color: COLORS.ink,
  },
  multilineInput: {
    minHeight: 74,
    paddingTop: 10,
  },
  toggleCard: {
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 10,
  },
  toggleCardHot: {
    backgroundColor: '#FFF8F5',
    borderColor: COLORS.hotRingTrack,
  },
  toggleCardBoss: {
    backgroundColor: '#FFFDF4',
    borderColor: COLORS.bossBorder,
  },
  toggleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  toggleTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadgeHot: {
    backgroundColor: COLORS.hotSoft,
  },
  iconBadgeBoss: {
    backgroundColor: COLORS.bossSoft,
  },
  toggleTextWrap: {
    flex: 1,
  },
  toggleTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.ink,
  },
  toggleSub: {
    fontSize: 11.5,
    color: COLORS.inkMuted,
    lineHeight: 15.5,
    marginTop: 1,
  },
  presetSection: {
    gap: 8,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: COLORS.hotRingTrack,
    borderStyle: 'dashed',
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  presetChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.hotRingTrack,
  },
  presetChipActive: {
    backgroundColor: COLORS.hot,
    borderColor: COLORS.hot,
  },
  presetChipText: {
    fontFamily: FONTS.mono,
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.hot,
  },
  presetChipTextActive: {
    color: COLORS.white,
  },
  deadlinePreview: {
    fontSize: 11.5,
    color: COLORS.hot,
    fontWeight: '600',
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: COLORS.ink,
    borderColor: COLORS.ink,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.inkSoft,
  },
  segmentTextActive: {
    color: COLORS.card,
    fontWeight: '700',
  },
  helperCaption: {
    fontSize: 11.5,
    color: COLORS.inkMuted,
    lineHeight: 15.5,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    padding: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    backgroundColor: COLORS.card,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    backgroundColor: COLORS.paper,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.inkSoft,
  },
  saveBtn: {
    flex: 1.6,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.stamp,
    alignItems: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.45,
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.white,
  },
  btnPressed: {
    opacity: 0.85,
  },
});

export default TaskComposerModal;
