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
  Calendar,
  Check,
  Plus,
  Star,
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
import { BigGoal, BoardHorizon, GoalMilestone } from '@/src/types/bingodo';
import {
  addDaysToKey,
  formatLocalDateKey,
  formatShortDate,
} from '@/src/utils/dateUtils';
import {
  triggerLightHaptic,
  triggerStampHaptic,
} from '@/src/utils/haptics';

const CATEGORIES: BigGoal['category'][] = [
  'Health',
  'Career',
  'Home',
  'Creative',
  'Finance',
  'Personal',
];

const CATEGORY_STYLES: Record<
  BigGoal['category'],
  { bg: string; fg: string }
> = {
  Health: { bg: COLORS.sageSoft, fg: COLORS.sage },
  Career: { bg: COLORS.navySoft, fg: COLORS.navy },
  Home: { bg: COLORS.bossSoft, fg: COLORS.boss },
  Creative: { bg: COLORS.stampSoft, fg: COLORS.stamp },
  Finance: { bg: COLORS.paperAlt, fg: COLORS.ink },
  Personal: { bg: COLORS.hotSoft, fg: COLORS.hot },
};

type DatePreset = '30d' | '60d' | '90d' | 'custom';

function getLinkedBoardLabel(horizon: BoardHorizon): string {
  if (horizon === 'monthly') return 'On Monthly Board';
  if (horizon === 'weekly') return 'On Weekly Board';
  return 'On Daily Board';
}

export default function GoalsScreen() {
  const router = useRouter();
  const goals = useBingodoStore((s) => s.goals);
  const boards = useBingodoStore((s) => s.boards);
  const addGoal = useBingodoStore((s) => s.addGoal);
  const addMilestoneToGoal = useBingodoStore((s) => s.addMilestoneToGoal);
  const toggleMilestone = useBingodoStore((s) => s.toggleMilestone);
  const sendMilestoneToBoard = useBingodoStore((s) => s.sendMilestoneToBoard);
  const deleteGoal = useBingodoStore((s) => s.deleteGoal);
  const setActiveHorizon = useBingodoStore((s) => s.setActiveHorizon);

  const [modalVisible, setModalVisible] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [milestoneDrafts, setMilestoneDrafts] = useState<Record<string, string>>({});
  const [dealNotice, setDealNotice] = useState<{
    message: string;
    horizon: BoardHorizon;
  } | null>(null);

  // New Goal modal state
  const [goalTitle, setGoalTitle] = useState('');
  const [goalDesc, setGoalDesc] = useState('');
  const [category, setCategory] = useState<BigGoal['category']>('Personal');
  const [datePreset, setDatePreset] = useState<DatePreset>('60d');
  const [customDate, setCustomDate] = useState('');
  const [milestonesMultiline, setMilestonesMultiline] = useState('');

  const todayKey = formatLocalDateKey();

  const { totalMilestones, completedMilestones } = useMemo(() => {
    let total = 0;
    let done = 0;
    for (const g of goals) {
      total += g.milestones.length;
      done += g.milestones.filter((m) => m.completed).length;
    }
    return { totalMilestones: total, completedMilestones: done };
  }, [goals]);

  const liveMilestoneBoardMap = useMemo(() => {
    const map = new Map<string, BoardHorizon>();
    (['monthly', 'weekly', 'daily'] as BoardHorizon[]).forEach((h) => {
      for (const sq of boards[h].squares) {
        if (sq.milestoneId && !map.has(sq.milestoneId)) {
          map.set(sq.milestoneId, h);
        }
      }
    });
    return map;
  }, [boards]);

  const resolvedTargetDate = useMemo(() => {
    if (datePreset === '30d') return addDaysToKey(todayKey, 30);
    if (datePreset === '60d') return addDaysToKey(todayKey, 60);
    if (datePreset === '90d') return addDaysToKey(todayKey, 90);
    const trimmed = customDate.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    return addDaysToKey(todayKey, 45);
  }, [datePreset, customDate, todayKey]);

  const resetModal = () => {
    setGoalTitle('');
    setGoalDesc('');
    setCategory('Personal');
    setDatePreset('60d');
    setCustomDate(addDaysToKey(todayKey, 45));
    setMilestonesMultiline('');
  };

  const handleOpenModal = () => {
    triggerLightHaptic();
    resetModal();
    setModalVisible(true);
  };

  const handleCreateGoal = () => {
    const trimmedTitle = goalTitle.trim();
    if (!trimmedTitle) return;
    const milestoneTitles = milestonesMultiline
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    triggerStampHaptic();
    addGoal({
      title: trimmedTitle,
      description: goalDesc.trim(),
      category,
      targetDate: resolvedTargetDate,
      milestoneTitles,
    });
    setModalVisible(false);
    resetModal();
  };

  const handleAddInlineMilestone = (goalId: string) => {
    const text = (milestoneDrafts[goalId] ?? '').trim();
    if (!text) return;
    triggerLightHaptic();
    addMilestoneToGoal(goalId, text);
    setMilestoneDrafts((prev) => ({ ...prev, [goalId]: '' }));
  };

  const handleDealMilestone = (
    goalId: string,
    ms: GoalMilestone,
    horizon: BoardHorizon,
    asBoss: boolean
  ) => {
    const placed = sendMilestoneToBoard(goalId, ms.id, horizon, asBoss);
    if (placed) {
      triggerStampHaptic();
      setDealNotice(null);
      router.push('/(tabs)');
    } else {
      triggerLightHaptic();
      const boardName =
        horizon === 'monthly'
          ? 'Monthly 5×5'
          : horizon === 'weekly'
            ? 'Weekly 4×4'
            : 'Daily 3×3';
      setDealNotice({
        message: `Could not deal "${ms.title}" — your ${boardName} board is fully stamped. Clear or unstamp a square first.`,
        horizon,
      });
    }
  };

  const handleJumpToBoard = (horizon: BoardHorizon) => {
    triggerLightHaptic();
    setActiveHorizon(horizon);
    router.push('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flexOne}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.pageWrap}>
            {/* Header */}
            <View style={styles.headerRow}>
              <View style={styles.headerTextCol}>
                <Text style={styles.headerTitle}>big goals</Text>
                <Text style={styles.headerSubtitle}>
                  {completedMilestones} of {totalMilestones} milestones completed
                </Text>
              </View>
              <Pressable
                onPress={handleOpenModal}
                style={({ pressed }) => [
                  styles.newBtn,
                  pressed && styles.pressedOpacity,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Create new big goal"
              >
                <Plus size={16} color={COLORS.white} strokeWidth={2.4} />
                <Text style={styles.newBtnText}>New Goal</Text>
              </Pressable>
            </View>

            {dealNotice ? (
              <View style={[styles.dealNoticeBanner, CARD_SHADOW]}>
                <Text style={styles.dealNoticeText}>{dealNotice.message}</Text>
                <View style={styles.dealNoticeActions}>
                  <Pressable
                    onPress={() => {
                      const h = dealNotice.horizon;
                      setDealNotice(null);
                      handleJumpToBoard(h);
                    }}
                  >
                    <Text style={styles.dealNoticeLink}>Open Board</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setDealNotice(null)}
                    hitSlop={8}
                  >
                    <X size={15} color={COLORS.inkMuted} />
                  </Pressable>
                </View>
              </View>
            ) : null}

            {/* Goals List */}
            {goals.length === 0 ? (
              <View style={[styles.emptyCard, CARD_SHADOW]}>
                <Text style={styles.emptySymbol}>★</Text>
                <Text style={styles.emptyTitle}>Sketch your first big goal</Text>
                <Text style={styles.emptyDesc}>
                  Break ambitious targets into milestones and deal them straight onto your Weekly or Monthly bingodo boards as Boss squares.
                </Text>
                <Pressable onPress={handleOpenModal} style={styles.emptyBtn}>
                  <Text style={styles.emptyBtnText}>+ Create a Big Goal</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.goalsList}>
                {goals.map((goal) => {
                  const total = goal.milestones.length;
                  const done = goal.milestones.filter((m) => m.completed).length;
                  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                  const catStyle = CATEGORY_STYLES[goal.category];
                  const isConfirmingDelete = confirmDeleteId === goal.id;
                  const draftText = milestoneDrafts[goal.id] ?? '';

                  return (
                    <View key={goal.id} style={[styles.goalCard, CARD_SHADOW]}>
                      {/* Top metadata row */}
                      <View style={styles.cardMetaRow}>
                        <View
                          style={[
                            styles.categoryPill,
                            { backgroundColor: catStyle.bg },
                          ]}
                        >
                          <Text
                            style={[
                              styles.categoryPillText,
                              { color: catStyle.fg },
                            ]}
                          >
                            {goal.category}
                          </Text>
                        </View>

                        <View style={styles.datePill}>
                          <Calendar size={12} color={COLORS.inkMuted} />
                          <Text style={styles.datePillText}>
                            Target {formatShortDate(goal.targetDate)}
                          </Text>
                        </View>

                        <View style={styles.metaSpacer} />

                        {isConfirmingDelete ? (
                          <View style={styles.confirmRow}>
                            <Pressable
                              onPress={() => {
                                triggerLightHaptic();
                                deleteGoal(goal.id);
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
                          <Pressable
                            onPress={() => {
                              triggerLightHaptic();
                              setConfirmDeleteId(goal.id);
                            }}
                            hitSlop={8}
                            accessibilityRole="button"
                            accessibilityLabel={`Delete goal ${goal.title}`}
                          >
                            <Trash2 size={15} color={COLORS.inkMuted} />
                          </Pressable>
                        )}
                      </View>

                      {/* Title & Description */}
                      <Text style={styles.goalTitle}>{goal.title}</Text>
                      {goal.description ? (
                        <Text style={styles.goalDesc}>{goal.description}</Text>
                      ) : null}

                      {/* Warm stationery progress bar */}
                      <View style={styles.progressSection}>
                        <View style={styles.progressHeader}>
                          <Text style={styles.progressMeta}>
                            {done}/{total} milestones · {pct}%
                          </Text>
                          {pct === 100 && total > 0 ? (
                            <Text style={styles.completeBadge}>COMPLETE ★</Text>
                          ) : null}
                        </View>
                        <View style={styles.progressTrack}>
                          <View
                            style={[
                              styles.progressFill,
                              {
                                width: `${pct}%`,
                                backgroundColor:
                                  pct === 100 ? COLORS.boss : COLORS.sage,
                              },
                            ]}
                          />
                        </View>
                      </View>

                      {/* Milestones List */}
                      <View style={styles.milestonesList}>
                        {goal.milestones.map((ms) => {
                          const linkedHorizon = liveMilestoneBoardMap.get(ms.id);
                          const showActionRow = Boolean(linkedHorizon) || !ms.completed;

                          return (
                            <View
                              key={ms.id}
                              style={[
                                styles.milestoneItem,
                                ms.completed && styles.milestoneItemDone,
                              ]}
                            >
                              <Pressable
                                onPress={() => {
                                  if (ms.completed) {
                                    triggerLightHaptic();
                                  } else {
                                    triggerStampHaptic();
                                  }
                                  toggleMilestone(goal.id, ms.id);
                                }}
                                hitSlop={6}
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: ms.completed }}
                                accessibilityLabel={`Toggle milestone ${ms.title}`}
                                style={({ pressed }) => [
                                  styles.milestoneMainRow,
                                  pressed && styles.pressedOpacity,
                                ]}
                              >
                                <View
                                  style={[
                                    styles.checkbox,
                                    ms.completed && styles.checkboxChecked,
                                  ]}
                                >
                                  {ms.completed ? (
                                    <Check
                                      size={13}
                                      color={COLORS.white}
                                      strokeWidth={3}
                                    />
                                  ) : null}
                                </View>

                                <Text
                                  style={[
                                    styles.milestoneTitle,
                                    ms.completed && styles.milestoneTitleDone,
                                  ]}
                                >
                                  {ms.title}
                                </Text>
                              </Pressable>

                              {/* Linked Badge or Deal Actions */}
                              {showActionRow ? (
                                <View style={styles.milestoneActionRow}>
                                  {linkedHorizon ? (
                                    <Pressable
                                      onPress={() => handleJumpToBoard(linkedHorizon)}
                                      style={({ pressed }) => [
                                        styles.linkedBadge,
                                        linkedHorizon === 'monthly'
                                          ? styles.linkedBadgeMonthly
                                          : styles.linkedBadgeWeekly,
                                        pressed && styles.pressedOpacity,
                                      ]}
                                    >
                                      {linkedHorizon === 'monthly' ? (
                                        <Star
                                          size={11}
                                          color={COLORS.boss}
                                          fill={COLORS.boss}
                                        />
                                      ) : null}
                                      <Text
                                        style={[
                                          styles.linkedBadgeText,
                                          linkedHorizon === 'monthly'
                                            ? styles.linkedBadgeTextMonthly
                                            : styles.linkedBadgeTextWeekly,
                                        ]}
                                      >
                                        {getLinkedBoardLabel(linkedHorizon)}
                                      </Text>
                                    </Pressable>
                                  ) : (
                                    <View style={styles.dealPillsGroup}>
                                      <Pressable
                                        onPress={() =>
                                          handleDealMilestone(
                                            goal.id,
                                            ms,
                                            'monthly',
                                            true
                                          )
                                        }
                                        style={({ pressed }) => [
                                          styles.bossActionPill,
                                          pressed && styles.pressedOpacity,
                                        ]}
                                      >
                                        <Text style={styles.bossActionText}>
                                          Deal as Boss ★
                                        </Text>
                                      </Pressable>

                                      <Pressable
                                        onPress={() =>
                                          handleDealMilestone(
                                            goal.id,
                                            ms,
                                            'weekly',
                                            false
                                          )
                                        }
                                        style={({ pressed }) => [
                                          styles.weeklyActionPill,
                                          pressed && styles.pressedOpacity,
                                        ]}
                                      >
                                        <Text style={styles.weeklyActionText}>
                                          + Weekly
                                        </Text>
                                      </Pressable>
                                    </View>
                                  )}
                                </View>
                              ) : null}
                            </View>
                          );
                        })}
                      </View>

                      {/* Inline "+ Add milestone" input */}
                      <View style={styles.inlineAddRow}>
                        <TextInput
                          value={draftText}
                          onChangeText={(txt) =>
                            setMilestoneDrafts((prev) => ({
                              ...prev,
                              [goal.id]: txt,
                            }))
                          }
                          placeholder="+ Add milestone..."
                          placeholderTextColor={COLORS.inkMuted}
                          style={styles.inlineInput}
                          returnKeyType="done"
                          onSubmitEditing={() => handleAddInlineMilestone(goal.id)}
                        />
                        <Pressable
                          onPress={() => handleAddInlineMilestone(goal.id)}
                          disabled={!draftText.trim()}
                          style={[
                            styles.inlineAddBtn,
                            !draftText.trim() && styles.inlineAddBtnDisabled,
                          ]}
                        >
                          <Text style={styles.inlineAddBtnText}>Add</Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Add Goal Modal */}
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
              <Text style={styles.modalTitle}>new big goal</Text>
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
              <Text style={styles.fieldLabel}>Goal title</Text>
              <TextInput
                value={goalTitle}
                onChangeText={setGoalTitle}
                placeholder="e.g. Launch my side project"
                placeholderTextColor={COLORS.inkMuted}
                style={styles.textInput}
                autoFocus
              />

              <Text style={styles.fieldLabel}>Description</Text>
              <TextInput
                value={goalDesc}
                onChangeText={setGoalDesc}
                placeholder="Why this matters and what finished looks like"
                placeholderTextColor={COLORS.inkMuted}
                style={[styles.textInput, styles.multilineInput]}
                multiline
                numberOfLines={2}
              />

              <Text style={styles.fieldLabel}>Category</Text>
              <View style={styles.categoryGrid}>
                {CATEGORIES.map((cat) => {
                  const active = category === cat;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => {
                        triggerLightHaptic();
                        setCategory(cat);
                      }}
                      style={[
                        styles.catChoicePill,
                        active && styles.catChoicePillActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.catChoiceText,
                          active && styles.catChoiceTextActive,
                        ]}
                      >
                        {cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>
                Target date ({formatShortDate(resolvedTargetDate)})
              </Text>
              <View style={styles.presetRow}>
                {(
                  [
                    { key: '30d', label: '+30d' },
                    { key: '60d', label: '+60d' },
                    { key: '90d', label: '+90d' },
                    { key: 'custom', label: 'Custom' },
                  ] as const
                ).map((preset) => {
                  const active = datePreset === preset.key;
                  return (
                    <Pressable
                      key={preset.key}
                      onPress={() => {
                        triggerLightHaptic();
                        setDatePreset(preset.key);
                      }}
                      style={[
                        styles.presetBtn,
                        active && styles.presetBtnActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.presetBtnText,
                          active && styles.presetBtnTextActive,
                        ]}
                      >
                        {preset.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {datePreset === 'custom' ? (
                <TextInput
                  value={customDate}
                  onChangeText={setCustomDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.inkMuted}
                  style={[styles.textInput, styles.customDateInput]}
                />
              ) : null}

              <Text style={styles.fieldLabel}>
                Initial milestones (one per line)
              </Text>
              <TextInput
                value={milestonesMultiline}
                onChangeText={setMilestonesMultiline}
                placeholder={
                  'Outline core scope\nBuild first draft\nShip final release'
                }
                placeholderTextColor={COLORS.inkMuted}
                style={[styles.textInput, styles.milestonesTextarea]}
                multiline
                textAlignVertical="top"
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <Pressable
                onPress={() => setModalVisible(false)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleCreateGoal}
                disabled={!goalTitle.trim()}
                style={[
                  styles.saveBtn,
                  !goalTitle.trim() && styles.saveBtnDisabled,
                ]}
              >
                <Text style={styles.saveBtnText}>Create Goal</Text>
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
    marginBottom: SPACING.lg,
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
    opacity: 0.8,
  },
  goalsList: {
    gap: SPACING.lg,
  },
  goalCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: SPACING.md + 2,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  categoryPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  categoryPillText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  datePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.paperAlt,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  datePillText: {
    fontSize: 11,
    fontFamily: FONTS.mono,
    color: COLORS.inkSoft,
  },
  metaSpacer: {
    flex: 1,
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
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  confirmDeleteText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.stamp,
  },
  confirmCancelBtn: {
    padding: 3,
  },
  goalTitle: {
    fontFamily: FONTS.serif,
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.ink,
  },
  goalDesc: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.inkSoft,
    marginTop: 4,
  },
  progressSection: {
    marginTop: SPACING.md,
    marginBottom: SPACING.md,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressMeta: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.inkSoft,
  },
  completeBadge: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.boss,
    letterSpacing: 0.7,
  },
  progressTrack: {
    height: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.paperAlt,
    borderWidth: 1,
    borderColor: COLORS.line,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: RADIUS.pill,
  },
  milestonesList: {
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    paddingTop: SPACING.sm,
    gap: SPACING.sm,
  },
  milestoneItem: {
    backgroundColor: COLORS.paper,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: SPACING.sm + 2,
    gap: SPACING.xs + 3,
  },
  milestoneItemDone: {
    backgroundColor: COLORS.cardStamped,
    borderColor: COLORS.line,
  },
  milestoneMainRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm + 2,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: COLORS.lineStrong,
    backgroundColor: COLORS.card,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxChecked: {
    backgroundColor: COLORS.sage,
    borderColor: COLORS.sage,
  },
  milestoneTitle: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    color: COLORS.ink,
  },
  milestoneTitleDone: {
    textDecorationLine: 'line-through',
    color: COLORS.inkMuted,
    fontWeight: '500',
  },
  milestoneActionRow: {
    paddingLeft: 32,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  dealPillsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  bossActionPill: {
    backgroundColor: COLORS.bossSoft,
    borderWidth: 1,
    borderColor: COLORS.bossBorder,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  bossActionText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.boss,
  },
  weeklyActionPill: {
    backgroundColor: COLORS.navySoft,
    borderWidth: 1,
    borderColor: COLORS.navy,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  weeklyActionText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.navy,
  },
  linkedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
  },
  linkedBadgeMonthly: {
    backgroundColor: COLORS.bossSoft,
    borderColor: COLORS.bossBorder,
  },
  linkedBadgeWeekly: {
    backgroundColor: COLORS.sageSoft,
    borderColor: COLORS.sage,
  },
  linkedBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  linkedBadgeTextMonthly: {
    color: COLORS.boss,
  },
  linkedBadgeTextWeekly: {
    color: COLORS.sage,
  },
  inlineAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.md,
    paddingTop: SPACING.sm + 2,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },
  inlineInput: {
    flex: 1,
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.sm + 4,
    paddingVertical: 8,
    fontSize: 13,
    color: COLORS.ink,
  },
  inlineAddBtn: {
    backgroundColor: COLORS.ink,
    paddingHorizontal: SPACING.md,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
  },
  inlineAddBtnDisabled: {
    opacity: 0.35,
  },
  inlineAddBtnText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '700',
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
    color: COLORS.boss,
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
    maxHeight: '90%',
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
    marginBottom: SPACING.sm,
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
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.inkSoft,
    marginTop: SPACING.md,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  textInput: {
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.ink,
  },
  multilineInput: {
    minHeight: 58,
    textAlignVertical: 'top',
  },
  customDateInput: {
    marginTop: SPACING.sm,
    fontFamily: FONTS.mono,
  },
  milestonesTextarea: {
    minHeight: 92,
    lineHeight: 20,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  catChoicePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  catChoicePillActive: {
    backgroundColor: COLORS.ink,
    borderColor: COLORS.ink,
  },
  catChoiceText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  catChoiceTextActive: {
    color: COLORS.white,
  },
  presetRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  presetBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
  },
  presetBtnActive: {
    backgroundColor: COLORS.sageSoft,
    borderColor: COLORS.sage,
    borderWidth: 1.5,
  },
  presetBtnText: {
    fontFamily: FONTS.mono,
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  presetBtnTextActive: {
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
  flexOne: {
    flex: 1,
  },
  dealNoticeBanner: {
    backgroundColor: COLORS.hotSoft,
    borderWidth: 1,
    borderColor: COLORS.hot,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    gap: SPACING.sm,
  },
  dealNoticeText: {
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.ink,
    fontWeight: '600',
  },
  dealNoticeActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dealNoticeLink: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.stamp,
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
