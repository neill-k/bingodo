import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  ArrowRight,
  Award,
  Check,
  Flame,
  Layers,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react-native';
import { useBingodoStore } from '@/src/store/useBingodoStore';
import {
  CARD_SHADOW,
  COLORS,
  FONTS,
  RADIUS,
  SPACING,
} from '@/src/theme/stationery';
import { Habit } from '@/src/types/bingodo';
import {
  computeCurrentStreak,
  formatLocalDateKey,
  getLastNDaysKeys,
} from '@/src/utils/dateUtils';
import {
  triggerLightHaptic,
  triggerStampHaptic,
} from '@/src/utils/haptics';

const STATIONERY_ICONS = ['☀', '✎', '✿', '◈', '§', '♪', '★', '❖'];
const TARGET_OPTIONS = [1, 2, 3, 4, 5, 6, 7];

function getAutoDealLabel(horizon: Habit['autoDealHorizon']): string {
  if (horizon === 'daily') return 'Daily Board';
  if (horizon === 'weekly') return 'Weekly Board';
  return 'Tracker Only';
}

export default function HabitsScreen() {
  const router = useRouter();
  const habits = useBingodoStore((s) => s.habits);
  const boards = useBingodoStore((s) => s.boards);
  const toggleHabitToday = useBingodoStore((s) => s.toggleHabitToday);
  const addHabit = useBingodoStore((s) => s.addHabit);
  const updateHabit = useBingodoStore((s) => s.updateHabit);
  const deleteHabit = useBingodoStore((s) => s.deleteHabit);
  const dealHabitsToBoard = useBingodoStore((s) => s.dealHabitsToBoard);
  const setActiveHorizon = useBingodoStore((s) => s.setActiveHorizon);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [dealFeedback, setDealFeedback] = useState<{
    message: string;
    horizon: 'daily' | 'weekly';
  } | null>(null);

  // Add / Edit Habit form state
  const [title, setTitle] = useState('');
  const [selectedIcon, setSelectedIcon] = useState(STATIONERY_ICONS[0]);
  const [cadence, setCadence] = useState<'daily' | 'weekly'>('daily');
  const [targetPerWeek, setTargetPerWeek] = useState(6);
  const [autoDealHorizon, setAutoDealHorizon] = useState<'daily' | 'weekly' | 'none'>('daily');

  const todayKey = formatLocalDateKey();
  const last14Keys = useMemo(() => getLastNDaysKeys(14), []);
  const last7Set = useMemo(() => new Set(last14Keys.slice(-7)), [last14Keys]);

  const activeHabits = useMemo(
    () => habits.filter((h) => !h.archived),
    [habits]
  );

  const stampedTodayCount = useMemo(
    () => activeHabits.filter((h) => h.completedDates.includes(todayKey)).length,
    [activeHabits, todayKey]
  );

  const linkedDailyIds = useMemo(
    () => new Set(boards.daily.squares.map((sq) => sq.habitId).filter(Boolean)),
    [boards.daily.squares]
  );
  const linkedWeeklyIds = useMemo(
    () => new Set(boards.weekly.squares.map((sq) => sq.habitId).filter(Boolean)),
    [boards.weekly.squares]
  );

  const pendingDailyCount = useMemo(
    () =>
      activeHabits.filter(
        (h) => h.autoDealHorizon === 'daily' && !linkedDailyIds.has(h.id)
      ).length,
    [activeHabits, linkedDailyIds]
  );

  const pendingWeeklyCount = useMemo(
    () =>
      activeHabits.filter(
        (h) => h.autoDealHorizon === 'weekly' && !linkedWeeklyIds.has(h.id)
      ).length,
    [activeHabits, linkedWeeklyIds]
  );

  const resetForm = () => {
    setEditingHabitId(null);
    setTitle('');
    setSelectedIcon(STATIONERY_ICONS[0]);
    setCadence('daily');
    setTargetPerWeek(6);
    setAutoDealHorizon('daily');
  };

  const handleOpenModal = () => {
    triggerLightHaptic();
    resetForm();
    setModalVisible(true);
  };

  const handleOpenEditModal = (habit: Habit) => {
    triggerLightHaptic();
    setEditingHabitId(habit.id);
    setTitle(habit.title);
    setSelectedIcon(habit.icon || STATIONERY_ICONS[0]);
    setCadence(habit.cadence);
    setTargetPerWeek(habit.targetPerWeek);
    setAutoDealHorizon(habit.autoDealHorizon);
    setConfirmDeleteId(null);
    setModalVisible(true);
  };

  const handleSaveHabit = () => {
    const trimmed = title.trim();
    if (!trimmed) return;
    triggerStampHaptic();
    if (editingHabitId) {
      updateHabit(editingHabitId, {
        title: trimmed,
        icon: selectedIcon,
        cadence,
        targetPerWeek,
        autoDealHorizon,
      });
    } else {
      addHabit({
        title: trimmed,
        icon: selectedIcon,
        cadence,
        targetPerWeek,
        autoDealHorizon,
      });
    }
    setModalVisible(false);
    resetForm();
  };

  const handleToggleToday = (habit: Habit) => {
    const wasDone = habit.completedDates.includes(todayKey);
    if (wasDone) {
      triggerLightHaptic();
    } else {
      triggerStampHaptic();
    }
    toggleHabitToday(habit.id);
  };

  const handleDealHabits = (horizon: 'daily' | 'weekly') => {
    const pendingCount =
      horizon === 'daily' ? pendingDailyCount : pendingWeeklyCount;
    const count = dealHabitsToBoard(horizon);
    const label = horizon === 'daily' ? 'Daily 3×3' : 'Weekly 4×4';
    if (count > 0) {
      triggerStampHaptic();
      setDealFeedback({
        message: `Dealt ${count} habit${count === 1 ? '' : 's'} onto your ${label} board.`,
        horizon,
      });
    } else if (pendingCount > 0) {
      triggerLightHaptic();
      setDealFeedback({
        message: `Your ${label} board is fully stamped — clear or unstamp a square to deal habits.`,
        horizon,
      });
    } else {
      triggerLightHaptic();
      setDealFeedback({
        message: `All ${horizon} auto-deal habits are already on the ${label} board.`,
        horizon,
      });
    }
  };

  const handleOpenBoard = (horizon: 'daily' | 'weekly') => {
    triggerLightHaptic();
    setActiveHorizon(horizon);
    router.push('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageWrap}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerTextCol}>
              <Text style={styles.headerTitle}>habits</Text>
              <Text style={styles.headerSubtitle}>
                {stampedTodayCount} of {activeHabits.length} stamped today
              </Text>
            </View>
            <Pressable
              onPress={handleOpenModal}
              style={({ pressed }) => [
                styles.newBtn,
                pressed && styles.pressedOpacity,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Create new habit"
            >
              <Plus size={16} color={COLORS.white} strokeWidth={2.4} />
              <Text style={styles.newBtnText}>New Habit</Text>
            </Pressable>
          </View>

          {/* Auto-Deal to Board Banner */}
          <View style={[styles.syncBanner, CARD_SHADOW]}>
            <View style={styles.syncHeader}>
              <View style={styles.syncIconBadge}>
                <Layers size={15} color={COLORS.sage} strokeWidth={2.1} />
              </View>
              <View style={styles.syncTitleWrap}>
                <Text style={styles.syncTitle}>Auto-Deal to Board</Text>
                <Text style={styles.syncDesc}>
                  Habits sync two ways with your bingodo squares — stamp here or on the board and both stay updated.
                </Text>
              </View>
            </View>

            <View style={styles.syncActionsRow}>
              <Pressable
                onPress={() => handleDealHabits('daily')}
                style={({ pressed }) => [
                  styles.dealBtn,
                  styles.dealBtnDaily,
                  pressed && styles.pressedOpacity,
                ]}
              >
                <Text style={styles.dealBtnDailyText}>
                  Deal Daily{pendingDailyCount > 0 ? ` (${pendingDailyCount})` : ''}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => handleDealHabits('weekly')}
                style={({ pressed }) => [
                  styles.dealBtn,
                  styles.dealBtnWeekly,
                  pressed && styles.pressedOpacity,
                ]}
              >
                <Text style={styles.dealBtnWeeklyText}>
                  Deal Weekly{pendingWeeklyCount > 0 ? ` (${pendingWeeklyCount})` : ''}
                </Text>
              </Pressable>
            </View>

            {dealFeedback ? (
              <View style={styles.feedbackRow}>
                <Text style={styles.feedbackText}>{dealFeedback.message}</Text>
                <Pressable
                  onPress={() => handleOpenBoard(dealFeedback.horizon)}
                  style={styles.feedbackLink}
                >
                  <Text style={styles.feedbackLinkText}>Open Board</Text>
                  <ArrowRight size={13} color={COLORS.stamp} />
                </Pressable>
              </View>
            ) : null}
          </View>

          {/* Habit Cards List */}
          {activeHabits.length === 0 ? (
            <View style={[styles.emptyCard, CARD_SHADOW]}>
              <Text style={styles.emptySymbol}>✿</Text>
              <Text style={styles.emptyTitle}>No habits in your ledger yet</Text>
              <Text style={styles.emptyDesc}>
                Add a daily or weekly ritual to track streaks and auto-deal onto your bingodo cards.
              </Text>
              <Pressable onPress={handleOpenModal} style={styles.emptyBtn}>
                <Text style={styles.emptyBtnText}>+ Add your first habit</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.cardsList}>
              {activeHabits.map((habit) => {
                const completedSet = new Set(habit.completedDates);
                const isStampedToday = completedSet.has(todayKey);
                const currentStreak = computeCurrentStreak(
                  habit.completedDates,
                  todayKey,
                  habit.cadence
                );
                const bestStreak = Math.max(habit.bestStreak, currentStreak);
                const streakUnit = habit.cadence === 'weekly' ? 'w' : 'd';
                const thisWeekCount = habit.completedDates.filter((d) =>
                  last7Set.has(d)
                ).length;
                const isOnBoard =
                  linkedDailyIds.has(habit.id) || linkedWeeklyIds.has(habit.id);
                const isConfirmingDelete = confirmDeleteId === habit.id;

                return (
                  <View
                    key={habit.id}
                    style={[
                      styles.habitCard,
                      CARD_SHADOW,
                      isStampedToday && styles.habitCardStamped,
                    ]}
                  >
                    <View style={styles.habitTopRow}>
                      {/* Tactile Stamp Check Button */}
                      <Pressable
                        onPress={() => handleToggleToday(habit)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: isStampedToday }}
                        accessibilityLabel={`Stamp ${habit.title} for today`}
                        style={({ pressed }) => [
                          styles.stampBtn,
                          isStampedToday
                            ? styles.stampBtnStamped
                            : styles.stampBtnOpen,
                          pressed && styles.stampBtnPressed,
                        ]}
                      >
                        {isStampedToday ? (
                          <View style={styles.stampInnerRing}>
                            <Check size={20} color={COLORS.white} strokeWidth={2.8} />
                          </View>
                        ) : (
                          <Text style={styles.stampSymbol}>{habit.icon}</Text>
                        )}
                      </Pressable>

                      {/* Title & Badges */}
                      <View style={styles.habitInfo}>
                        <View style={styles.habitTitleRow}>
                          {isStampedToday ? (
                            <Text style={styles.habitIconInline}>{habit.icon}</Text>
                          ) : null}
                          <Text
                            style={[
                              styles.habitTitle,
                              isStampedToday && styles.habitTitleStamped,
                            ]}
                            numberOfLines={2}
                          >
                            {habit.title}
                          </Text>
                        </View>

                        <View style={styles.badgeRow}>
                          <View style={styles.cadencePill}>
                            <Text style={styles.cadencePillText}>
                              {habit.cadence === 'daily' ? 'Daily' : 'Weekly'} ·{' '}
                              {thisWeekCount}/{habit.targetPerWeek} wk
                            </Text>
                          </View>

                          <View
                            style={[
                              styles.boardBadge,
                              habit.autoDealHorizon === 'daily'
                                ? styles.boardBadgeDaily
                                : habit.autoDealHorizon === 'weekly'
                                  ? styles.boardBadgeWeekly
                                  : styles.boardBadgeNone,
                            ]}
                          >
                            <Text
                              style={[
                                styles.boardBadgeText,
                                habit.autoDealHorizon === 'daily'
                                  ? styles.boardBadgeTextDaily
                                  : habit.autoDealHorizon === 'weekly'
                                    ? styles.boardBadgeTextWeekly
                                    : styles.boardBadgeTextNone,
                              ]}
                            >
                              {getAutoDealLabel(habit.autoDealHorizon)}
                              {isOnBoard ? ' · Live' : ''}
                            </Text>
                          </View>
                        </View>
                      </View>

                      {/* Edit & Delete actions */}
                      {isConfirmingDelete ? (
                        <View style={styles.confirmRow}>
                          <Pressable
                            onPress={() => {
                              triggerLightHaptic();
                              deleteHabit(habit.id);
                              setConfirmDeleteId(null);
                            }}
                            style={styles.confirmDeleteBtn}
                          >
                            <Text style={styles.confirmDeleteText}>Remove</Text>
                          </Pressable>
                          <Pressable
                            onPress={() => setConfirmDeleteId(null)}
                            hitSlop={8}
                            style={styles.confirmCancelBtn}
                          >
                            <X size={14} color={COLORS.inkSoft} />
                          </Pressable>
                        </View>
                      ) : (
                        <View style={styles.cardActionIcons}>
                          <Pressable
                            onPress={() => handleOpenEditModal(habit)}
                            hitSlop={8}
                            accessibilityRole="button"
                            accessibilityLabel={`Edit ${habit.title}`}
                            style={styles.deleteIconBtn}
                          >
                            <Pencil size={15} color={COLORS.inkMuted} />
                          </Pressable>
                          <Pressable
                            onPress={() => {
                              triggerLightHaptic();
                              setConfirmDeleteId(habit.id);
                            }}
                            hitSlop={8}
                            accessibilityRole="button"
                            accessibilityLabel={`Delete ${habit.title}`}
                            style={styles.deleteIconBtn}
                          >
                            <Trash2 size={15} color={COLORS.inkMuted} />
                          </Pressable>
                        </View>
                      )}
                    </View>

                    {/* Streak Pills */}
                    <View style={styles.streakRow}>
                      <View
                        style={[
                          styles.streakPill,
                          currentStreak > 0
                            ? styles.streakPillActive
                            : styles.streakPillIdle,
                        ]}
                      >
                        <Flame
                          size={13}
                          color={currentStreak > 0 ? COLORS.stamp : COLORS.inkMuted}
                        />
                        <Text
                          style={[
                            styles.streakPillText,
                            currentStreak > 0 && styles.streakPillTextActive,
                          ]}
                        >
                          {currentStreak}
                          {streakUnit} current
                        </Text>
                      </View>

                      <View style={styles.bestStreakPill}>
                        <Award size={13} color={COLORS.boss} />
                        <Text style={styles.bestStreakText}>
                          Best {bestStreak}
                          {streakUnit}
                        </Text>
                      </View>

                      {isStampedToday ? (
                        <View style={styles.stampedTag}>
                          <Text style={styles.stampedTagText}>STAMPED</Text>
                        </View>
                      ) : null}
                    </View>

                    {/* 14-Day Stationery Ink Dot Strip */}
                    <View style={styles.stripSection}>
                      <View style={styles.stripLabels}>
                        <Text style={styles.stripCaption}>Last 14 days</Text>
                        <Text style={styles.stripCaption}>Today</Text>
                      </View>
                      <View style={styles.stripDotsRow}>
                        {last14Keys.map((dateKey, idx) => {
                          const stamped = completedSet.has(dateKey);
                          const isToday = idx === last14Keys.length - 1;
                          return (
                            <View
                              key={dateKey}
                              style={[
                                styles.dayDot,
                                stamped
                                  ? isToday
                                    ? styles.dayDotTodayStamped
                                    : styles.dayDotStamped
                                  : styles.dayDotEmpty,
                                isToday && !stamped && styles.dayDotTodayOpen,
                              ]}
                            >
                              {stamped ? (
                                <View style={styles.dayDotInkCenter} />
                              ) : null}
                            </View>
                          );
                        })}
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Add / Edit Habit Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setModalVisible(false)}
          />
          <View style={[styles.modalSheet, CARD_SHADOW]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingHabitId ? 'edit habit' : 'new habit'}
              </Text>
              <Pressable
                onPress={() => setModalVisible(false)}
                hitSlop={10}
                style={styles.modalCloseBtn}
              >
                <X size={18} color={COLORS.inkSoft} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.modalScrollContent}
            >
              <Text style={styles.fieldLabel}>Habit title</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. 15 min morning pages"
                placeholderTextColor={COLORS.inkMuted}
                style={styles.textInput}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={handleSaveHabit}
              />

              <Text style={styles.fieldLabel}>Stationery symbol</Text>
              <View style={styles.iconGrid}>
                {STATIONERY_ICONS.map((sym) => {
                  const active = selectedIcon === sym;
                  return (
                    <Pressable
                      key={sym}
                      onPress={() => {
                        triggerLightHaptic();
                        setSelectedIcon(sym);
                      }}
                      style={[
                        styles.iconChoice,
                        active && styles.iconChoiceActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.iconChoiceText,
                          active && styles.iconChoiceTextActive,
                        ]}
                      >
                        {sym}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Cadence</Text>
              <View style={styles.segmentedRow}>
                {(['daily', 'weekly'] as const).map((item) => {
                  const active = cadence === item;
                  return (
                    <Pressable
                      key={item}
                      onPress={() => {
                        triggerLightHaptic();
                        setCadence(item);
                        if (!editingHabitId) {
                          if (item === 'weekly') {
                            setTargetPerWeek(1);
                            setAutoDealHorizon('weekly');
                          } else {
                            setTargetPerWeek(6);
                            setAutoDealHorizon('daily');
                          }
                        }
                      }}
                      style={[
                        styles.segmentBtn,
                        active && styles.segmentBtnActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentBtnText,
                          active && styles.segmentBtnTextActive,
                        ]}
                      >
                        {item === 'daily' ? 'Daily' : 'Weekly'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>
                Weekly target ({targetPerWeek}× per week)
              </Text>
              <View style={styles.targetRow}>
                {TARGET_OPTIONS.map((num) => {
                  const active = targetPerWeek === num;
                  return (
                    <Pressable
                      key={num}
                      onPress={() => {
                        triggerLightHaptic();
                        setTargetPerWeek(num);
                      }}
                      style={[
                        styles.targetPill,
                        active && styles.targetPillActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.targetPillText,
                          active && styles.targetPillTextActive,
                        ]}
                      >
                        {num}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Auto-deal to board</Text>
              <View style={styles.boardChoiceRow}>
                {(
                  [
                    { key: 'daily', label: 'Daily 3×3' },
                    { key: 'weekly', label: 'Weekly 4×4' },
                    { key: 'none', label: 'None' },
                  ] as const
                ).map((opt) => {
                  const active = autoDealHorizon === opt.key;
                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => {
                        triggerLightHaptic();
                        setAutoDealHorizon(opt.key);
                      }}
                      style={[
                        styles.boardChoiceBtn,
                        active && styles.boardChoiceBtnActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.boardChoiceText,
                          active && styles.boardChoiceTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <Pressable
                onPress={() => setModalVisible(false)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleSaveHabit}
                disabled={!title.trim()}
                style={[
                  styles.saveBtn,
                  !title.trim() && styles.saveBtnDisabled,
                ]}
              >
                <Text style={styles.saveBtnText}>
                  {editingHabitId ? 'Save Changes' : 'Add Habit'}
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.paper,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xl + 24,
  },
  pageWrap: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
    gap: SPACING.sm,
  },
  headerTextCol: {
    flex: 1,
  },
  headerTitle: {
    fontFamily: FONTS.serif,
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.ink,
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 13,
    color: COLORS.inkSoft,
    marginTop: 2,
  },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.stamp,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
  },
  newBtnText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 13,
  },
  pressedOpacity: {
    opacity: 0.82,
  },
  syncBanner: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
  },
  syncHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  syncIconBadge: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.sageSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  syncTitleWrap: {
    flex: 1,
  },
  syncTitle: {
    fontFamily: FONTS.serif,
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.ink,
  },
  syncDesc: {
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.inkSoft,
    marginTop: 2,
  },
  syncActionsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  dealBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  dealBtnDaily: {
    backgroundColor: COLORS.sageSoft,
    borderColor: COLORS.sage,
  },
  dealBtnDailyText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.sage,
  },
  dealBtnWeekly: {
    backgroundColor: COLORS.navySoft,
    borderColor: COLORS.navy,
  },
  dealBtnWeeklyText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy,
  },
  feedbackRow: {
    marginTop: SPACING.sm,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    flexWrap: 'wrap',
  },
  feedbackText: {
    fontSize: 12,
    color: COLORS.inkSoft,
    flex: 1,
  },
  feedbackLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  feedbackLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.stamp,
  },
  cardsList: {
    gap: SPACING.md,
  },
  habitCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: SPACING.md,
  },
  habitCardStamped: {
    backgroundColor: COLORS.cardStamped,
    borderColor: COLORS.lineStrong,
  },
  habitTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm + 4,
  },
  stampBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stampBtnOpen: {
    backgroundColor: COLORS.paper,
    borderWidth: 1.5,
    borderColor: COLORS.lineStrong,
    borderStyle: 'dashed',
  },
  stampBtnStamped: {
    backgroundColor: COLORS.stamp,
    borderWidth: 2,
    borderColor: COLORS.stamp,
    transform: [{ rotate: '-5deg' }],
  },
  stampBtnPressed: {
    transform: [{ scale: 0.94 }],
  },
  stampInnerRing: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stampSymbol: {
    fontSize: 18,
    color: COLORS.inkSoft,
  },
  habitInfo: {
    flex: 1,
  },
  habitTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  habitIconInline: {
    fontSize: 14,
    color: COLORS.inkSoft,
  },
  habitTitle: {
    fontFamily: FONTS.serif,
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.ink,
    flex: 1,
  },
  habitTitleStamped: {
    color: COLORS.inkSoft,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  cadencePill: {
    backgroundColor: COLORS.paperAlt,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  cadencePillText: {
    fontSize: 11,
    color: COLORS.inkSoft,
    fontWeight: '600',
  },
  boardBadge: {
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  boardBadgeDaily: {
    backgroundColor: COLORS.sageSoft,
  },
  boardBadgeWeekly: {
    backgroundColor: COLORS.navySoft,
  },
  boardBadgeNone: {
    backgroundColor: COLORS.paperAlt,
  },
  boardBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  boardBadgeTextDaily: {
    color: COLORS.sage,
  },
  boardBadgeTextWeekly: {
    color: COLORS.navy,
  },
  boardBadgeTextNone: {
    color: COLORS.inkMuted,
  },
  cardActionIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  deleteIconBtn: {
    padding: 4,
  },
  confirmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  confirmDeleteBtn: {
    backgroundColor: COLORS.stampSoft,
    borderWidth: 1,
    borderColor: COLORS.stamp,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  confirmDeleteText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.stamp,
  },
  confirmCancelBtn: {
    padding: 4,
  },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  streakPillActive: {
    backgroundColor: COLORS.stampSoft,
  },
  streakPillIdle: {
    backgroundColor: COLORS.paperAlt,
  },
  streakPillText: {
    fontSize: 11,
    fontFamily: FONTS.mono,
    fontWeight: '600',
    color: COLORS.inkMuted,
  },
  streakPillTextActive: {
    color: COLORS.stamp,
  },
  bestStreakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.bossSoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  bestStreakText: {
    fontSize: 11,
    fontFamily: FONTS.mono,
    fontWeight: '600',
    color: COLORS.boss,
  },
  stampedTag: {
    marginLeft: 'auto',
    borderWidth: 1,
    borderColor: COLORS.sage,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 7,
    paddingVertical: 2,
    backgroundColor: COLORS.sageSoft,
  },
  stampedTagText: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: COLORS.sage,
  },
  stripSection: {
    marginTop: SPACING.md,
    paddingTop: SPACING.sm + 2,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },
  stripLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  stripCaption: {
    fontSize: 10,
    color: COLORS.inkMuted,
    letterSpacing: 0.3,
  },
  stripDotsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 4,
  },
  dayDot: {
    flex: 1,
    maxWidth: 26,
    aspectRatio: 1,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayDotEmpty: {
    backgroundColor: COLORS.paperAlt,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  dayDotStamped: {
    backgroundColor: COLORS.sage,
  },
  dayDotTodayStamped: {
    backgroundColor: COLORS.stamp,
  },
  dayDotTodayOpen: {
    borderWidth: 1.5,
    borderColor: COLORS.stamp,
    backgroundColor: COLORS.paper,
  },
  dayDotInkCenter: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  emptyCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: SPACING.xl,
    alignItems: 'center',
  },
  emptySymbol: {
    fontSize: 28,
    color: COLORS.sage,
    marginBottom: SPACING.sm,
  },
  emptyTitle: {
    fontFamily: FONTS.serif,
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.ink,
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.inkSoft,
    textAlign: 'center',
    marginTop: SPACING.xs,
    marginBottom: SPACING.md,
  },
  emptyBtn: {
    backgroundColor: COLORS.stamp,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
  },
  emptyBtnText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 13,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.md,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(43, 36, 29, 0.42)',
  },
  modalSheet: {
    width: '100%',
    maxWidth: 500,
    maxHeight: '88%',
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    padding: SPACING.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  modalTitle: {
    fontFamily: FONTS.serif,
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.ink,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.paperAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.inkSoft,
    marginTop: SPACING.md,
    marginBottom: SPACING.xs + 2,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  textInput: {
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 11,
    fontSize: 15,
    color: COLORS.ink,
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  iconChoice: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconChoiceActive: {
    backgroundColor: COLORS.stampSoft,
    borderColor: COLORS.stamp,
    borderWidth: 1.5,
  },
  iconChoiceText: {
    fontSize: 18,
    color: COLORS.inkSoft,
  },
  iconChoiceTextActive: {
    color: COLORS.stamp,
  },
  segmentedRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: COLORS.ink,
    borderColor: COLORS.ink,
  },
  segmentBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  segmentBtnTextActive: {
    color: COLORS.white,
  },
  targetRow: {
    flexDirection: 'row',
    gap: 6,
  },
  targetPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
  },
  targetPillActive: {
    backgroundColor: COLORS.sage,
    borderColor: COLORS.sage,
  },
  targetPillText: {
    fontFamily: FONTS.mono,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  targetPillTextActive: {
    color: COLORS.white,
  },
  boardChoiceRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  boardChoiceBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
  },
  boardChoiceBtnActive: {
    backgroundColor: COLORS.sageSoft,
    borderColor: COLORS.sage,
    borderWidth: 1.5,
  },
  boardChoiceText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  boardChoiceTextActive: {
    color: COLORS.sage,
  },
  modalScrollContent: {
    paddingBottom: SPACING.sm,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: SPACING.sm,
    marginTop: SPACING.md,
    paddingTop: SPACING.sm + 2,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },
  cancelBtn: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 11,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.paperAlt,
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  saveBtn: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: 11,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.stamp,
  },
  saveBtnDisabled: {
    opacity: 0.45,
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.white,
  },
});
