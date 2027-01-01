import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  ArrowLeftRight,
  Award,
  Camera,
  Check,
  Crown,
  Flame,
  Plus,
  RefreshCw,
  Repeat,
  Shuffle,
  Sparkles,
  User,
} from 'lucide-react-native';
import { CARD_SHADOW, COLORS, FONTS, RADIUS, SPACING } from '@/src/theme/stationery';
import { useBingodoStore } from '@/src/store/useBingodoStore';
import { useAuthStore } from '@/src/store/useAuthStore';
import { evaluateBoardWins } from '@/src/engine/bingo';
import { getLevelInfo } from '@/src/engine/levels';
import { BingoSquare, BoardHorizon, DraftTaskInput } from '@/src/types/bingodo';
import { getPeriodKey } from '@/src/utils/dateUtils';
import {
  triggerLightHaptic,
  triggerStampHaptic,
  triggerWinHaptic,
} from '@/src/utils/haptics';
import { BingoBoard } from '@/src/components/BingoBoard';
import { CelebrationModal } from '@/src/components/CelebrationModal';
import { TaskComposerModal } from '@/src/components/TaskComposerModal';
import { SquareDetailModal } from '@/src/components/SquareDetailModal';
import { AccountModal } from '@/src/components/AccountModal';

const HORIZONS: { key: BoardHorizon; label: string; grid: string }[] = [
  { key: 'daily', label: 'Daily', grid: '3×3' },
  { key: 'weekly', label: 'Weekly', grid: '4×4' },
  { key: 'monthly', label: 'Monthly', grid: '5×5' },
];

export default function BoardsScreen() {
  const router = useRouter();

  const activeHorizon = useBingodoStore((s) => s.activeHorizon);
  const boards = useBingodoStore((s) => s.boards);
  const habits = useBingodoStore((s) => s.habits);
  const xp = useBingodoStore((s) => s.xp);
  const celebration = useBingodoStore((s) => s.celebration);

  const setActiveHorizon = useBingodoStore((s) => s.setActiveHorizon);
  const dismissCelebration = useBingodoStore((s) => s.dismissCelebration);
  const toggleSquare = useBingodoStore((s) => s.toggleSquare);
  const swapSquares = useBingodoStore((s) => s.swapSquares);
  const addTaskToBoard = useBingodoStore((s) => s.addTaskToBoard);
  const updateSquare = useBingodoStore((s) => s.updateSquare);
  const clearSquare = useBingodoStore((s) => s.clearSquare);
  const smartRedealBoard = useBingodoStore((s) => s.smartRedealBoard);
  const dealHabitsToBoard = useBingodoStore((s) => s.dealHabitsToBoard);
  const resetBoard = useBingodoStore((s) => s.resetBoard);
  const coolExpiredHotSquares = useBingodoStore((s) => s.coolExpiredHotSquares);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [swapMode, setSwapMode] = useState(false);
  const [selectedSwapIndex, setSelectedSwapIndex] = useState<number | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [dismissedRolloverKey, setDismissedRolloverKey] = useState<string | null>(null);

  // Composer, Detail & Account modal state
  const authUser = useAuthStore((s) => s.user);
  const [accountModalVisible, setAccountModalVisible] = useState(false);
  const [composerVisible, setComposerVisible] = useState(false);
  const [composerTargetSlot, setComposerTargetSlot] = useState<number | undefined>(undefined);
  const [editingSquareId, setEditingSquareId] = useState<string | null>(null);
  const [detailSquareId, setDetailSquareId] = useState<string | null>(null);

  // Brief stationery toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Live 1-second timer for Hot countdown rings + automatic cooling on expiration
  useEffect(() => {
    coolExpiredHotSquares();
    const timer = setInterval(() => {
      setNowMs(Date.now());
      coolExpiredHotSquares();
    }, 1000);
    return () => clearInterval(timer);
  }, [coolExpiredHotSquares]);

  // Trigger celebratory haptic when a new celebration opens
  useEffect(() => {
    if (celebration) {
      triggerWinHaptic();
    }
  }, [celebration]);

  const activeBoard = boards[activeHorizon];
  const levelInfo = useMemo(() => getLevelInfo(xp), [xp]);
  const currentPeriodKey = getPeriodKey(activeHorizon, new Date(nowMs));
  const rolloverBannerKey = `${activeHorizon}:${activeBoard.periodKey}->${currentPeriodKey}`;
  const showPeriodRollover =
    activeBoard.periodKey !== currentPeriodKey && dismissedRolloverKey !== rolloverBannerKey;

  const liftedSquareTitle = useMemo(() => {
    if (selectedSwapIndex === null) return null;
    const sq = activeBoard.squares[selectedSwapIndex];
    if (!sq) return null;
    const raw = sq.title.trim();
    if (!raw) return 'Empty slot';
    return raw.length > 22 ? `${raw.slice(0, 21)}…` : raw;
  }, [activeBoard.squares, selectedSwapIndex]);

  // Compute progress & active wins per horizon for the segmented switcher
  const horizonSummaries = useMemo(() => {
    const map: Record<
      BoardHorizon,
      { stamped: number; total: number; wins: ReturnType<typeof evaluateBoardWins> }
    > = {
      daily: { stamped: 0, total: 9, wins: [] },
      weekly: { stamped: 0, total: 16, wins: [] },
      monthly: { stamped: 0, total: 25, wins: [] },
    };

    (['daily', 'weekly', 'monthly'] as BoardHorizon[]).forEach((h) => {
      const b = boards[h];
      const stamped = b.squares.filter((sq) => sq.completed || sq.isFreeSpace).length;
      const wins = evaluateBoardWins(b.squares, b.size, h);
      map[h] = { stamped, total: b.squares.length, wins };
    });

    return map;
  }, [boards]);

  const activeWins = horizonSummaries[activeHorizon].wins;

  const editingSquare = useMemo(
    () =>
      editingSquareId
        ? activeBoard.squares.find((s) => s.id === editingSquareId) ?? null
        : null,
    [activeBoard.squares, editingSquareId]
  );

  const detailSquare = useMemo(
    () =>
      detailSquareId
        ? activeBoard.squares.find((s) => s.id === detailSquareId) ?? null
        : null,
    [activeBoard.squares, detailSquareId]
  );

  const handleSelectHorizon = (horizon: BoardHorizon) => {
    if (horizon === activeHorizon) return;
    triggerLightHaptic();
    setActiveHorizon(horizon);
    setSwapMode(false);
    setSelectedSwapIndex(null);
    setConfirmReset(false);
    setDetailSquareId(null);
  };

  const handleToggleSwapMode = () => {
    triggerLightHaptic();
    setConfirmReset(false);
    setSwapMode((prev) => {
      if (prev) {
        setSelectedSwapIndex(null);
      }
      return !prev;
    });
  };

  const handleSmartDeal = () => {
    triggerLightHaptic();
    setSwapMode(false);
    setSelectedSwapIndex(null);
    setConfirmReset(false);
    smartRedealBoard(activeHorizon);
    showToast('Smart dealt — corners friendly, Hot & Boss centered');
  };

  const handleDealHabits = () => {
    if (activeHorizon === 'monthly') return;
    triggerLightHaptic();
    setConfirmReset(false);
    const existingHabitIds = new Set(
      activeBoard.squares.map((s) => s.habitId).filter(Boolean)
    );
    const hasPendingEligible = habits.some(
      (h) =>
        !h.archived &&
        h.autoDealHorizon === activeHorizon &&
        !existingHabitIds.has(h.id)
    );
    const count = dealHabitsToBoard(activeHorizon);
    if (count > 0) {
      showToast(
        `Dealt ${count} ${count === 1 ? 'habit' : 'habits'} onto ${activeHorizon} board`
      );
    } else if (hasPendingEligible) {
      showToast('Board is fully stamped — tap New Card or clear a square to deal habits');
    } else {
      showToast(`All auto-deal ${activeHorizon} habits are already on the card`);
    }
  };

  const handleConfirmResetBoard = () => {
    triggerLightHaptic();
    setConfirmReset(false);
    setSwapMode(false);
    setSelectedSwapIndex(null);
    resetBoard(activeHorizon);
    showToast(`Started a fresh ${activeHorizon} card`);
  };

  const openAddComposer = (targetSlotIndex?: number) => {
    triggerLightHaptic();
    setEditingSquareId(null);
    setComposerTargetSlot(targetSlotIndex);
    setComposerVisible(true);
  };

  const closeComposer = () => {
    setComposerVisible(false);
    setEditingSquareId(null);
    setComposerTargetSlot(undefined);
  };

  const handleSaveTask = (draft: DraftTaskInput) => {
    if (editingSquare) {
      updateSquare(activeHorizon, editingSquare.id, {
        title: draft.title.trim(),
        notes: draft.notes,
        isHot: Boolean(draft.isHot),
        deadlineAt: draft.isHot ? draft.deadlineAt : undefined,
        hotDurationMs: draft.isHot ? draft.hotDurationMs : undefined,
        cooledAt: draft.isHot ? undefined : editingSquare.cooledAt,
        isBoss: Boolean(draft.isBoss),
        difficulty: draft.difficulty ?? editingSquare.difficulty,
      });
      showToast('Updated square');
    } else {
      const hasEmptySlot =
        composerTargetSlot !== undefined ||
        activeBoard.squares.some((sq) => !sq.isFreeSpace && !sq.title.trim());
      const hasOpenSlot =
        hasEmptySlot ||
        activeBoard.squares.some((sq) => !sq.isFreeSpace && !sq.completed);
      if (!hasOpenSlot) {
        showToast('Card is fully stamped — tap New Card or clear a square first');
      } else {
        addTaskToBoard(activeHorizon, draft, composerTargetSlot);
        showToast(
          hasEmptySlot
            ? 'Added task to board'
            : 'Board full — replaced an open square with your new task'
        );
      }
    }
    closeComposer();
  };

  const handlePressSquare = (square: BingoSquare, index: number) => {
    if (swapMode) {
      if (square.isFreeSpace) {
        showToast('Center FREE space stays anchored');
        return;
      }
      if (selectedSwapIndex === null) {
        triggerLightHaptic();
        setSelectedSwapIndex(index);
        return;
      }
      if (selectedSwapIndex === index) {
        triggerLightHaptic();
        setSelectedSwapIndex(null);
        return;
      }
      swapSquares(activeHorizon, selectedSwapIndex, index);
      setSelectedSwapIndex(null);
      triggerStampHaptic();
      showToast('Swapped positions');
      return;
    }

    if (square.isFreeSpace) {
      triggerLightHaptic();
      showToast('Center FREE space counts toward every line!');
      return;
    }

    const isEmpty = !square.title.trim();
    if (isEmpty) {
      openAddComposer(index);
      return;
    }

    if (square.completed) {
      triggerLightHaptic();
      toggleSquare(activeHorizon, square.id);
      const shortTitle =
        square.title.length > 26 ? `${square.title.slice(0, 25)}…` : square.title;
      showToast(`Unstamped “${shortTitle}”`);
      return;
    }

    triggerStampHaptic();
    toggleSquare(activeHorizon, square.id);
  };

  const handleLongPressSquare = (square: BingoSquare, index: number) => {
    if (swapMode) return;
    if (square.isFreeSpace) {
      showToast('Monthly center FREE space is always stamped');
      return;
    }
    if (!square.title.trim()) {
      openAddComposer(index);
      return;
    }
    triggerLightHaptic();
    setDetailSquareId(square.id);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {/* Top Bar: lowercase bingodo serif wordmark + Level & XP pill + Quick Add */}
          <View style={styles.topBar}>
            <View style={styles.brandGroup}>
              <Text style={styles.wordmark}>bingodo</Text>
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  router.navigate('/(tabs)/stats');
                }}
                style={({ pressed }) => [styles.levelPill, pressed && styles.pressed]}
                accessibilityLabel={`Level ${levelInfo.level}, ${levelInfo.totalXp} XP`}
              >
                <Award size={13} color={COLORS.boss} strokeWidth={2.2} />
                <Text style={styles.levelPillText}>
                  Lv.{levelInfo.level} · {levelInfo.totalXp.toLocaleString()} XP
                </Text>
              </Pressable>
            </View>

            <View style={styles.topBarActions}>
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  setAccountModalVisible(true);
                }}
                style={({ pressed }) => [
                  styles.accountBtn,
                  authUser && styles.accountBtnSignedIn,
                  pressed && styles.pressed,
                ]}
                accessibilityLabel={
                  authUser
                    ? `Signed in as ${authUser.displayName || authUser.email}`
                    : 'Sign in with Google'
                }
              >
                {authUser?.photoURL ? (
                  <Image source={{ uri: authUser.photoURL }} style={styles.accountAvatar} />
                ) : authUser ? (
                  <Text style={styles.accountInitial}>
                    {(authUser.displayName || authUser.email || 'G').trim().charAt(0).toUpperCase()}
                  </Text>
                ) : (
                  <User size={15} color={COLORS.inkSoft} strokeWidth={2.1} />
                )}
              </Pressable>

              <Pressable
                onPress={() => openAddComposer()}
                style={({ pressed }) => [styles.quickAddBtn, pressed && styles.pressed]}
              >
                <Plus size={15} color={COLORS.white} strokeWidth={2.4} />
                <Text style={styles.quickAddText}>Add</Text>
              </Pressable>
            </View>
          </View>

          {/* Horizon Segmented Switcher */}
          <View style={styles.horizonSwitcher}>
            {HORIZONS.map((item) => {
              const isSelected = activeHorizon === item.key;
              const summary = horizonSummaries[item.key];
              const winCount = summary.wins.length;

              return (
                <Pressable
                  key={item.key}
                  onPress={() => handleSelectHorizon(item.key)}
                  style={[
                    styles.horizonTab,
                    isSelected && styles.horizonTabActive,
                  ]}
                >
                  <View style={styles.horizonTitleRow}>
                    <Text
                      style={[
                        styles.horizonLabel,
                        isSelected && styles.horizonLabelActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                    <Text
                      style={[
                        styles.horizonGrid,
                        isSelected && styles.horizonGridActive,
                      ]}
                    >
                      {item.grid}
                    </Text>
                  </View>

                  <View style={styles.horizonMetaRow}>
                    <Text
                      style={[
                        styles.horizonCountText,
                        isSelected && styles.horizonCountTextActive,
                      ]}
                    >
                      {summary.stamped}/{summary.total}
                    </Text>
                    {winCount > 0 && (
                      <View style={styles.winMiniPill}>
                        <Text style={styles.winMiniPillText}>{winCount}★</Text>
                      </View>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>

          {/* Subtle Period Rollover Notice */}
          {showPeriodRollover && (
            <View style={styles.rolloverBanner}>
              <Text style={styles.rolloverText}>
                New {activeHorizon === 'daily' ? 'day' : activeHorizon === 'weekly' ? 'week' : 'month'} — start a fresh {activeHorizon} card?
              </Text>
              <View style={styles.rolloverActions}>
                <Pressable
                  onPress={() => setDismissedRolloverKey(rolloverBannerKey)}
                  style={styles.rolloverDismissBtn}
                >
                  <Text style={styles.rolloverDismissText}>Keep</Text>
                </Pressable>
                <Pressable
                  onPress={handleConfirmResetBoard}
                  style={styles.rolloverStartBtn}
                >
                  <Text style={styles.rolloverStartText}>Start Fresh</Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* Action Toolbar */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.toolbarRow}
          >
            <Pressable
              onPress={handleToggleSwapMode}
              style={({ pressed }) => [
                styles.toolBtn,
                swapMode && styles.toolBtnActive,
                pressed && styles.pressed,
              ]}
            >
              {swapMode ? (
                <Check size={14} color={COLORS.white} strokeWidth={2.3} />
              ) : (
                <ArrowLeftRight size={14} color={COLORS.inkSoft} strokeWidth={2} />
              )}
              <Text style={[styles.toolBtnText, swapMode && styles.toolBtnTextActive]}>
                {swapMode ? 'Done Swapping' : 'Swap'}
              </Text>
            </Pressable>

            <Pressable
              onPress={handleSmartDeal}
              style={({ pressed }) => [styles.toolBtn, pressed && styles.pressed]}
            >
              <Shuffle size={14} color={COLORS.navy} strokeWidth={2} />
              <Text style={styles.toolBtnText}>Smart Deal</Text>
            </Pressable>

            {activeHorizon !== 'monthly' && (
              <Pressable
                onPress={handleDealHabits}
                style={({ pressed }) => [styles.toolBtn, pressed && styles.pressed]}
              >
                <Repeat size={14} color={COLORS.sage} strokeWidth={2} />
                <Text style={styles.toolBtnText}>Deal Habits</Text>
              </Pressable>
            )}

            <Pressable
              onPress={() => {
                triggerLightHaptic();
                router.navigate('/(tabs)/scan');
              }}
              style={({ pressed }) => [
                styles.toolBtn,
                styles.toolBtnScan,
                pressed && styles.pressed,
              ]}
            >
              <Camera size={14} color={COLORS.stamp} strokeWidth={2} />
              <Text style={[styles.toolBtnText, styles.toolBtnScanText]}>+ Scan List</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                triggerLightHaptic();
                setSwapMode(false);
                setSelectedSwapIndex(null);
                setConfirmReset((prev) => !prev);
              }}
              style={({ pressed }) => [
                styles.toolBtn,
                confirmReset && styles.toolBtnWarn,
                pressed && styles.pressed,
              ]}
            >
              <RefreshCw
                size={13}
                color={confirmReset ? COLORS.stamp : COLORS.inkMuted}
                strokeWidth={2}
              />
              <Text
                style={[styles.toolBtnText, confirmReset && styles.toolBtnScanText]}
              >
                New Card
              </Text>
            </Pressable>
          </ScrollView>

          {/* Swap Mode Helper Banner */}
          {swapMode && (
            <View style={styles.swapBanner}>
              <ArrowLeftRight size={15} color={COLORS.navy} strokeWidth={2.1} />
              <Text style={styles.swapBannerText}>
                {liftedSquareTitle === null
                  ? 'Tap any two squares to swap positions'
                  : `“${liftedSquareTitle}” lifted — tap another square to swap`}
              </Text>
              <View style={styles.swapBannerActions}>
                {selectedSwapIndex !== null && (
                  <Pressable
                    onPress={() => {
                      triggerLightHaptic();
                      setSelectedSwapIndex(null);
                    }}
                    style={styles.swapDeselectPill}
                  >
                    <Text style={styles.swapDeselectPillText}>Deselect</Text>
                  </Pressable>
                )}
                <Pressable onPress={handleToggleSwapMode} style={styles.swapDonePill}>
                  <Text style={styles.swapDonePillText}>Done</Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* Inline Reset Board Confirmation */}
          {confirmReset && (
            <View style={styles.resetBanner}>
              <Text style={styles.resetBannerText}>
                Clear all squares on this {activeHorizon} card and start fresh?
              </Text>
              <View style={styles.resetActions}>
                <Pressable
                  onPress={() => setConfirmReset(false)}
                  style={styles.resetCancelBtn}
                >
                  <Text style={styles.resetCancelText}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={handleConfirmResetBoard}
                  style={styles.resetConfirmBtn}
                >
                  <Text style={styles.resetConfirmText}>Clear Card</Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* Main Bingo Board (centered, maxWidth 520) */}
          <View style={styles.boardWrap}>
            <BingoBoard
              board={activeBoard}
              wins={activeWins}
              swapMode={swapMode}
              selectedSwapIndex={selectedSwapIndex}
              nowMs={nowMs}
              onPressSquare={handlePressSquare}
              onLongPressSquare={handleLongPressSquare}
            />
          </View>

          {/* Compact Legend & Active Wins Strip */}
          <View style={styles.bottomCard}>
            {/* Active Wins */}
            <View style={styles.winsSection}>
              <View style={styles.winsHeader}>
                <Text style={styles.bottomSectionLabel}>Active Bingo Lines</Text>
                <Text style={styles.winsSummaryMono}>
                  {activeWins.length} {activeWins.length === 1 ? 'win' : 'wins'}
                </Text>
              </View>

              {activeWins.length === 0 ? (
                <Text style={styles.noWinsText}>
                  Stamp any row, column, diagonal, or four corners to complete a bingodo line.
                </Text>
              ) : (
                <View style={styles.winPillsWrap}>
                  {activeWins.map((win) => (
                    <View
                      key={win.id}
                      style={[
                        styles.winPill,
                        win.hasBossMultiplier && styles.winPillGold,
                      ]}
                    >
                      <Text
                        style={[
                          styles.winPillLabel,
                          win.hasBossMultiplier && styles.winPillLabelGold,
                        ]}
                      >
                        {win.label}
                      </Text>
                      {win.hasBossMultiplier && (
                        <View style={styles.winGoldTag}>
                          <Text style={styles.winGoldTagText}>2× GOLD</Text>
                        </View>
                      )}
                      <Text
                        style={[
                          styles.winPillPts,
                          win.hasBossMultiplier && styles.winPillPtsGold,
                        ]}
                      >
                        +{win.totalPoints}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>

            <View style={styles.divider} />

            {/* Compact Legend */}
            <View style={styles.legendRow}>
              <View style={styles.legendItem}>
                <View style={[styles.legendIconBox, { backgroundColor: COLORS.hotSoft }]}>
                  <Flame size={13} color={COLORS.hot} strokeWidth={2.2} />
                </View>
                <View style={styles.legendTextWrap}>
                  <Text style={styles.legendTitle}>Hot 2× Speed Ring</Text>
                  <Text style={styles.legendSub}>Beat the timer for 2× XP before it cools</Text>
                </View>
              </View>

              <View style={styles.legendItem}>
                <View style={[styles.legendIconBox, { backgroundColor: COLORS.bossSoft }]}>
                  <Crown size={13} color={COLORS.boss} strokeWidth={2.2} />
                </View>
                <View style={styles.legendTextWrap}>
                  <Text style={styles.legendTitle}>Boss 2× Gold Line</Text>
                  <Text style={styles.legendSub}>Doubles every bingo line through this square</Text>
                </View>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Floating Confirmation Toast (zero layout shift) */}
      {toastMessage && (
        <View style={styles.toastOverlay} pointerEvents="none">
          <View style={styles.toastBanner}>
            <Sparkles size={13} color={COLORS.bossSoft} strokeWidth={2.1} />
            <Text style={styles.toastText}>{toastMessage}</Text>
          </View>
        </View>
      )}

      {/* Modals */}
      <CelebrationModal celebration={celebration} onClose={dismissCelebration} />

      <TaskComposerModal
        visible={composerVisible}
        horizon={activeHorizon}
        initialSquare={editingSquare}
        onClose={closeComposer}
        onSave={handleSaveTask}
      />

      <SquareDetailModal
        square={detailSquare}
        horizon={activeHorizon}
        onClose={() => setDetailSquareId(null)}
        onToggleComplete={() => {
          if (!detailSquare) return;
          const { id, completed, title } = detailSquare;
          setDetailSquareId(null);
          if (completed) {
            triggerLightHaptic();
            toggleSquare(activeHorizon, id);
            const shortTitle = title.length > 26 ? `${title.slice(0, 25)}…` : title;
            showToast(`Unstamped “${shortTitle}”`);
          } else {
            triggerStampHaptic();
            toggleSquare(activeHorizon, id);
          }
        }}
        onEdit={() => {
          if (!detailSquare) return;
          const id = detailSquare.id;
          setDetailSquareId(null);
          setEditingSquareId(id);
          setComposerTargetSlot(undefined);
          setComposerVisible(true);
        }}
        onClear={() => {
          if (!detailSquare) return;
          const id = detailSquare.id;
          setDetailSquareId(null);
          triggerLightHaptic();
          clearSquare(activeHorizon, id);
          showToast('Cleared square');
        }}
      />

      <AccountModal
        visible={accountModalVisible}
        onClose={() => setAccountModalVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.paper,
  },
  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.xs,
    paddingBottom: SPACING.xl * 1.5,
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 560,
    gap: SPACING.sm + 4,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.xs,
    gap: SPACING.sm,
  },
  topBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  accountBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  accountBtnSignedIn: {
    borderColor: COLORS.sage,
    backgroundColor: COLORS.sageSoft,
  },
  accountAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  accountInitial: {
    fontFamily: FONTS.serif,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.sage,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 2,
    flexWrap: 'wrap',
    flexShrink: 1,
  },
  wordmark: {
    fontFamily: FONTS.serif,
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.ink,
    letterSpacing: -0.5,
  },
  levelPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.bossSoft,
    borderWidth: 1,
    borderColor: '#E5CFA0',
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  levelPillText: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.ink,
  },
  quickAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.stamp,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    ...CARD_SHADOW,
  },
  quickAddText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  horizonSwitcher: {
    flexDirection: 'row',
    backgroundColor: COLORS.paperAlt,
    borderRadius: RADIUS.md,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.line,
    gap: 4,
  },
  horizonTab: {
    flex: 1,
    borderRadius: RADIUS.sm + 2,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 3,
  },
  horizonTabActive: {
    backgroundColor: COLORS.card,
    ...CARD_SHADOW,
  },
  horizonTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  horizonLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.inkMuted,
  },
  horizonLabelActive: {
    color: COLORS.ink,
  },
  horizonGrid: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    color: COLORS.inkMuted,
  },
  horizonGridActive: {
    color: COLORS.stamp,
    fontWeight: '700',
  },
  horizonMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  horizonCountText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    color: COLORS.inkMuted,
  },
  horizonCountTextActive: {
    color: COLORS.inkSoft,
    fontWeight: '600',
  },
  winMiniPill: {
    backgroundColor: COLORS.sageSoft,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  winMiniPillText: {
    fontFamily: FONTS.mono,
    fontSize: 9.5,
    fontWeight: '700',
    color: COLORS.sage,
  },
  rolloverBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    backgroundColor: COLORS.bossSoft,
    borderWidth: 1,
    borderColor: '#E5CFA0',
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: 9,
  },
  rolloverText: {
    flex: 1,
    minWidth: 170,
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.ink,
  },
  rolloverActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rolloverDismissBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
  },
  rolloverDismissText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.inkSoft,
  },
  rolloverStartBtn: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.stamp,
  },
  rolloverStartText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.white,
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingVertical: 2,
  },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  toolBtnActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  toolBtnScan: {
    backgroundColor: COLORS.stampSoft,
    borderColor: '#E9C5BC',
  },
  toolBtnWarn: {
    backgroundColor: COLORS.stampSoft,
    borderColor: COLORS.stamp,
  },
  toolBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.inkSoft,
  },
  toolBtnTextActive: {
    color: COLORS.white,
  },
  toolBtnScanText: {
    color: COLORS.stamp,
    fontWeight: '700',
  },
  swapBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.navySoft,
    borderWidth: 1,
    borderColor: '#C5D3E2',
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: 9,
  },
  swapBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.navy,
  },
  swapBannerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  swapDeselectPill: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: '#B5C7DB',
    borderRadius: RADIUS.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  swapDeselectPillText: {
    color: COLORS.navy,
    fontSize: 11.5,
    fontWeight: '600',
  },
  swapDonePill: {
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  swapDonePillText: {
    color: COLORS.white,
    fontSize: 11.5,
    fontWeight: '700',
  },
  resetBanner: {
    backgroundColor: COLORS.stampSoft,
    borderWidth: 1,
    borderColor: '#E5B9AE',
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    gap: SPACING.sm,
  },
  resetBannerText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.ink,
  },
  resetActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: SPACING.sm,
  },
  resetCancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
  },
  resetCancelText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.inkSoft,
  },
  resetConfirmBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.stamp,
  },
  resetConfirmText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.white,
  },
  toastOverlay: {
    position: 'absolute',
    left: SPACING.md,
    right: SPACING.md,
    bottom: SPACING.md,
    alignItems: 'center',
    zIndex: 50,
  },
  toastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.ink,
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACING.md,
    paddingVertical: 9,
    maxWidth: '94%',
    ...CARD_SHADOW,
  },
  toastText: {
    color: COLORS.paper,
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  boardWrap: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    gap: SPACING.sm,
  },
  bottomCard: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: SPACING.md,
    gap: SPACING.sm + 4,
    ...CARD_SHADOW,
  },
  winsSection: {
    gap: SPACING.sm,
  },
  winsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bottomSectionLabel: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: COLORS.inkMuted,
  },
  winsSummaryMono: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.sage,
  },
  noWinsText: {
    fontSize: 12.5,
    color: COLORS.inkMuted,
    lineHeight: 18,
  },
  winPillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  winPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.sageSoft,
    borderWidth: 1,
    borderColor: '#C5DDD0',
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  winPillGold: {
    backgroundColor: COLORS.bossSoft,
    borderColor: COLORS.bossBorder,
  },
  winPillLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.sage,
  },
  winPillLabelGold: {
    color: COLORS.ink,
  },
  winGoldTag: {
    backgroundColor: COLORS.boss,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  winGoldTagText: {
    fontFamily: FONTS.mono,
    fontSize: 9,
    fontWeight: '700',
    color: COLORS.white,
  },
  winPillPts: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.sage,
  },
  winPillPtsGold: {
    color: COLORS.boss,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.line,
  },
  legendRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    flexWrap: 'wrap',
  },
  legendItem: {
    flex: 1,
    minWidth: 195,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
  legendIconBox: {
    width: 26,
    height: 26,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  legendTextWrap: {
    flex: 1,
    gap: 1,
  },
  legendTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.ink,
  },
  legendSub: {
    fontSize: 11.5,
    color: COLORS.inkMuted,
    lineHeight: 15,
  },
  pressed: {
    opacity: 0.82,
  },
});
