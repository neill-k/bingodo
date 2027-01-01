import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Crown,
  FileText,
  Flame,
  Plus,
  RefreshCw,
  Sparkles,
  Upload,
  X,
} from 'lucide-react-native';
import { CARD_SHADOW, COLORS, FONTS, RADIUS, SPACING } from '@/src/theme/stationery';
import { useBingodoStore } from '@/src/store/useBingodoStore';
import { BoardHorizon, DraftTaskInput, ParsedTaskChip } from '@/src/types/bingodo';
import { parseHandwrittenList } from '@/src/utils/ocrParser';
import {
  extractTasksFromImage,
  SAMPLE_HANDWRITTEN_NOTES,
  SampleHandwrittenNote,
} from '@/src/utils/ocrService';
import { triggerLightHaptic, triggerWinHaptic } from '@/src/utils/haptics';

const HORIZON_OPTIONS: { key: BoardHorizon; label: string; grid: string; slots: number }[] = [
  { key: 'daily', label: 'Daily', grid: '3×3', slots: 9 },
  { key: 'weekly', label: 'Weekly', grid: '4×4', slots: 16 },
  { key: 'monthly', label: 'Monthly', grid: '5×5', slots: 24 },
];

function computeNext5Pm(): { deadlineAt: number; hotDurationMs: number } {
  const now = new Date();
  const target = new Date(now.getTime());
  target.setHours(17, 0, 0, 0);
  if (target.getTime() <= now.getTime() + 60_000) {
    target.setDate(target.getDate() + 1);
  }
  const hotDurationMs = Math.max(15 * 60_000, target.getTime() - now.getTime());
  return { deadlineAt: target.getTime(), hotDurationMs };
}

function cycleChipHotState(chip: ParsedTaskChip): ParsedTaskChip {
  const now = Date.now();
  if (chip.isHot && chip.deadlineLabel === '+1h') {
    return {
      ...chip,
      isHot: true,
      deadlineLabel: '+3h',
      hotDurationMs: 3 * 3600_000,
      deadlineAt: now + 3 * 3600_000,
    };
  }
  if (chip.isHot && chip.deadlineLabel === '+3h') {
    const next5 = computeNext5Pm();
    return {
      ...chip,
      isHot: true,
      deadlineLabel: '5pm',
      hotDurationMs: next5.hotDurationMs,
      deadlineAt: next5.deadlineAt,
    };
  }
  if (chip.isHot && chip.deadlineLabel === '5pm') {
    return {
      ...chip,
      isHot: false,
      deadlineLabel: undefined,
      hotDurationMs: undefined,
      deadlineAt: undefined,
    };
  }
  // From off OR any custom auto-parsed deadline -> cycle into +1h -> +3h -> 5pm -> off
  return {
    ...chip,
    isHot: true,
    deadlineLabel: '+1h',
    hotDurationMs: 3600_000,
    deadlineAt: now + 3600_000,
  };
}

export default function ScanScreen() {
  const router = useRouter();
  const ocrSettings = useBingodoStore((s) => s.ocrSettings);
  const activeHorizon = useBingodoStore((s) => s.activeHorizon);
  const boards = useBingodoStore((s) => s.boards);
  const dealTasksToBoard = useBingodoStore((s) => s.dealTasksToBoard);

  const ocrRunIdRef = useRef(0);

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);
  const [sampleLoadedCue, setSampleLoadedCue] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [ocrStatus, setOcrStatus] = useState('');
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrWarning, setOcrWarning] = useState<string | null>(null);

  const [rawText, setRawText] = useState('');
  const [rawExpanded, setRawExpanded] = useState(false);
  const [chips, setChips] = useState<ParsedTaskChip[]>([]);

  const [targetHorizon, setTargetHorizon] = useState<BoardHorizon>(activeHorizon);
  const [replaceOpen, setReplaceOpen] = useState(true);

  const validChips = useMemo(
    () => chips.filter((c) => c.title.trim().length > 0),
    [chips]
  );

  const targetBoardStats = useMemo(() => {
    const board = boards[targetHorizon];
    let openSlots = 0;
    let stampedSlots = 0;
    let emptySlots = 0;
    for (const sq of board.squares) {
      if (sq.isFreeSpace) continue;
      if (sq.completed) {
        stampedSlots += 1;
      } else {
        openSlots += 1;
        if (!sq.title.trim()) {
          emptySlots += 1;
        }
      }
    }
    return {
      openSlots,
      stampedSlots,
      emptySlots,
      filledOpenSlots: openSlots - emptySlots,
    };
  }, [boards, targetHorizon]);

  const runOcrOnUri = async (uri: string) => {
    const runId = ++ocrRunIdRef.current;
    setImageUri(uri);
    setActiveSampleId(null);
    setSampleLoadedCue(null);
    setOcrWarning(null);
    setIsProcessing(true);
    setOcrStatus('Preparing handwritten sheet…');
    setOcrProgress(0.12);

    try {
      const result = await extractTasksFromImage(uri, ocrSettings, (status, progress) => {
        if (ocrRunIdRef.current !== runId) return;
        setOcrStatus(status);
        setOcrProgress(progress);
      });
      if (ocrRunIdRef.current !== runId) return;
      setRawText(result.rawText);
      setChips(result.chips);
      setOcrWarning(result.warning ?? null);
      if (result.chips.length === 0) {
        setRawExpanded(true);
      }
      if (result.chips.length > 0) {
        triggerLightHaptic();
      }
    } finally {
      if (ocrRunIdRef.current === runId) {
        setIsProcessing(false);
        setOcrProgress(1);
      }
    }
  };

  const handleSnapPhoto = async () => {
    if (isProcessing) return;
    triggerLightHaptic();
    setOcrWarning(null);
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setOcrWarning(
            'Camera permission was denied. You can still upload an image or try a handwritten sample below.'
          );
          return;
        }
      }
      const res = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.85,
        allowsEditing: false,
      });
      if (!res.canceled && res.assets?.[0]?.uri) {
        await runOcrOnUri(res.assets[0].uri);
      }
    } catch {
      setOcrWarning(
        'Camera capture is not available on this device. Use "Upload Image" or tap a sample note below.'
      );
    }
  };

  const handleUploadImage = async () => {
    if (isProcessing) return;
    triggerLightHaptic();
    setOcrWarning(null);
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setOcrWarning(
            'Photo library permission was denied. Try pasting text into Raw List Text or using a sample note.'
          );
          return;
        }
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
        allowsEditing: false,
      });
      if (!res.canceled && res.assets?.[0]?.uri) {
        await runOcrOnUri(res.assets[0].uri);
      }
    } catch {
      setOcrWarning('Could not open image library. Try pasting lines directly below.');
    }
  };

  const handleLoadSample = (sample: SampleHandwrittenNote) => {
    ocrRunIdRef.current += 1;
    setIsProcessing(false);
    triggerLightHaptic();
    setImageUri(null);
    setActiveSampleId(sample.id);
    setOcrWarning(null);
    setRawText(sample.rawText);
    const parsed = parseHandwrittenList(sample.rawText);
    setChips(parsed);
    setTargetHorizon(sample.horizonHint);
    setSampleLoadedCue(
      `Loaded ${parsed.length} ${parsed.length === 1 ? 'task' : 'tasks'} below ↓`
    );
  };

  const handleReparseRawText = () => {
    ocrRunIdRef.current += 1;
    setIsProcessing(false);
    setSampleLoadedCue(null);
    triggerLightHaptic();
    setOcrWarning(null);
    const parsed = parseHandwrittenList(rawText);
    setChips(parsed);
    if (parsed.length === 0 && rawText.trim().length > 0) {
      setOcrWarning('No task lines detected. Put each task on its own line.');
    }
  };

  const handleClearChips = () => {
    ocrRunIdRef.current += 1;
    setIsProcessing(false);
    triggerLightHaptic();
    setChips([]);
    setActiveSampleId(null);
    setSampleLoadedCue(null);
  };

  const handleUpdateChipTitle = (id: string, title: string) => {
    setChips((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c)));
  };

  const handleCycleHot = (id: string) => {
    triggerLightHaptic();
    setChips((prev) => prev.map((c) => (c.id === id ? cycleChipHotState(c) : c)));
  };

  const handleToggleBoss = (id: string) => {
    triggerLightHaptic();
    setChips((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              isBoss: !c.isBoss,
              difficulty: !c.isBoss ? 'hard' : 'normal',
            }
          : c
      )
    );
  };

  const handleRemoveChip = (id: string) => {
    triggerLightHaptic();
    setChips((prev) => prev.filter((c) => c.id !== id));
  };

  const handleAddBlankChip = () => {
    triggerLightHaptic();
    const newChip: ParsedTaskChip = {
      id: `chip-manual-${Date.now().toString(36)}`,
      title: '',
      rawLine: '',
      isHot: false,
      isBoss: false,
      difficulty: 'normal',
      clues: [],
    };
    setChips((prev) => [...prev, newChip]);
  };

  const handleDealToBoard = () => {
    if (validChips.length === 0 || targetBoardStats.openSlots === 0) return;
    const drafts: DraftTaskInput[] = validChips.map((chip) => ({
      title: chip.title.trim(),
      isHot: chip.isHot,
      deadlineAt: chip.isHot ? chip.deadlineAt : undefined,
      hotDurationMs: chip.isHot ? chip.hotDurationMs : undefined,
      isBoss: chip.isBoss,
      difficulty: chip.difficulty,
    }));

    dealTasksToBoard(targetHorizon, drafts, replaceOpen);
    triggerWinHaptic();
    router.navigate('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.kicker}>bingodo · ocr desk</Text>
              <Text style={styles.title}>photo to board</Text>
              <Text style={styles.subtitle}>
                Snap or upload a handwritten todo list. bingodo spots times, stars, underlines, and
                urgency marks automatically.
              </Text>
            </View>

            {/* Capture & Upload Actions */}
            <View style={styles.captureRow}>
              <Pressable
                onPress={handleSnapPhoto}
                disabled={isProcessing}
                style={({ pressed }) => [
                  styles.captureBtn,
                  styles.captureBtnPrimary,
                  isProcessing && styles.captureBtnDisabled,
                  pressed && !isProcessing && styles.pressed,
                ]}
              >
                <Camera size={20} color={COLORS.white} strokeWidth={2} />
                <View style={styles.captureBtnTextWrap}>
                  <Text style={styles.captureBtnPrimaryTitle} numberOfLines={1}>
                    Snap Photo
                  </Text>
                  <Text style={styles.captureBtnPrimarySub} numberOfLines={1}>
                    Use camera
                  </Text>
                </View>
              </Pressable>

              <Pressable
                onPress={handleUploadImage}
                disabled={isProcessing}
                style={({ pressed }) => [
                  styles.captureBtn,
                  styles.captureBtnSecondary,
                  isProcessing && styles.captureBtnDisabled,
                  pressed && !isProcessing && styles.pressed,
                ]}
              >
                <Upload size={20} color={COLORS.ink} strokeWidth={2} />
                <View style={styles.captureBtnTextWrap}>
                  <Text style={styles.captureBtnSecondaryTitle} numberOfLines={1}>
                    Upload Image
                  </Text>
                  <Text style={styles.captureBtnSecondarySub} numberOfLines={1}>
                    From library
                  </Text>
                </View>
              </Pressable>
            </View>

            {/* Selected Image Preview + Live OCR Progress */}
            {(imageUri || isProcessing) && (
              <View style={styles.previewCard}>
                {imageUri && (
                  <View style={styles.previewImageWrap}>
                    <Image
                      source={{ uri: imageUri }}
                      style={styles.previewImage}
                      resizeMode="cover"
                    />
                    <Pressable
                      onPress={() => setImageUri(null)}
                      style={styles.clearImageBtn}
                      accessibilityLabel="Remove selected image"
                    >
                      <X size={14} color={COLORS.white} />
                    </Pressable>
                  </View>
                )}

                {isProcessing && (
                  <View style={styles.progressBox}>
                    <View style={styles.progressHeader}>
                      <View style={styles.progressLabelRow}>
                        <ActivityIndicator size="small" color={COLORS.stamp} />
                        <Text style={styles.progressText}>
                          {ocrStatus || 'Reading handwritten list…'}
                        </Text>
                      </View>
                      <Text style={styles.progressPct}>{Math.round(ocrProgress * 100)}%</Text>
                    </View>
                    <View style={styles.progressTrack}>
                      <View
                        style={[
                          styles.progressFill,
                          { width: `${Math.max(8, Math.round(ocrProgress * 100))}%` },
                        ]}
                      />
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* Warning Banner */}
            {ocrWarning && (
              <View style={styles.warningBanner}>
                <Text style={styles.warningText}>{ocrWarning}</Text>
              </View>
            )}

            {/* Interactive Handwritten Sample Cards */}
            <View style={styles.section}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Try a handwritten sample</Text>
                <Text style={styles.sectionHint}>tap a note</Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.samplesRow}
              >
                {SAMPLE_HANDWRITTEN_NOTES.map((sample) => {
                  const isActive = activeSampleId === sample.id;
                  const previewLines = sample.rawText
                    .split('\n')
                    .map((l) => l.trim())
                    .filter((l) => l && !/^[_\-=~]{3,}$/.test(l))
                    .slice(1, 5);

                  return (
                    <Pressable
                      key={sample.id}
                      onPress={() => handleLoadSample(sample)}
                      style={({ pressed }) => [
                        styles.sampleCard,
                        isActive && styles.sampleCardActive,
                        pressed && styles.pressed,
                      ]}
                    >
                      {/* Red notebook margin line */}
                      <View style={styles.notebookMargin} />
                      <View style={styles.sampleContent}>
                        <View style={styles.sampleTopRow}>
                          <Text style={styles.sampleLabel} numberOfLines={1}>
                            {sample.label}
                          </Text>
                          <View style={styles.sampleHorizonPill}>
                            <Text style={styles.sampleHorizonText}>{sample.horizonHint}</Text>
                          </View>
                        </View>
                        <Text style={styles.sampleSubtitle} numberOfLines={1}>
                          {sample.subtitle}
                        </Text>

                        <View style={styles.ruledLinesBox}>
                          {previewLines.map((line, i) => (
                            <View key={i} style={styles.ruledLineRow}>
                              <Text style={styles.ruledLineText} numberOfLines={1}>
                                {line}
                              </Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
              {sampleLoadedCue && (
                <View style={styles.sampleCuePill}>
                  <Sparkles size={12} color={COLORS.sage} strokeWidth={2.2} />
                  <Text style={styles.sampleCueText}>{sampleLoadedCue}</Text>
                </View>
              )}
            </View>

            {/* Collapsible Raw List Text Box */}
            <View style={styles.rawCard}>
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  setRawExpanded((prev) => !prev);
                }}
                style={styles.rawHeader}
              >
                <View style={styles.rawHeaderLeft}>
                  <FileText size={16} color={COLORS.inkSoft} strokeWidth={1.9} />
                  <Text style={styles.rawHeaderTitle}>Raw List Text</Text>
                  {rawText.trim().length > 0 ? (
                    <View style={styles.rawCountPill}>
                      <Text style={styles.rawCountText}>
                        {rawText.split('\n').filter((l) => l.trim()).length} lines
                      </Text>
                    </View>
                  ) : (
                    <Text style={styles.sectionHint}>paste or type</Text>
                  )}
                </View>
                {rawExpanded ? (
                  <ChevronUp size={18} color={COLORS.inkMuted} />
                ) : (
                  <ChevronDown size={18} color={COLORS.inkMuted} />
                )}
              </Pressable>

              {rawExpanded && (
                <View style={styles.rawBody}>
                  <TextInput
                    value={rawText}
                    onChangeText={setRawText}
                    multiline
                    textAlignVertical="top"
                    placeholder={
                      'Paste or type a todo list here:\n- Send invoice by 5pm!!\n- ★ File tax receipts ★\n- Water plants'
                    }
                    placeholderTextColor={COLORS.inkMuted}
                    style={styles.rawInput}
                  />
                  <View style={styles.rawFooter}>
                    <Text style={styles.rawTip}>
                      Tip: use “by 5pm”, “in 2h”, “!!”, “★”, or “___” to auto-tag Hot & Boss clues.
                    </Text>
                    <Pressable
                      onPress={handleReparseRawText}
                      style={({ pressed }) => [styles.reparseBtn, pressed && styles.pressed]}
                    >
                      <RefreshCw size={14} color={COLORS.white} strokeWidth={2.1} />
                      <Text style={styles.reparseBtnText}>Re-parse Clues</Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </View>

            {/* Editable Task Chips Review List */}
            <View style={styles.section}>
              <View style={styles.sectionHeaderRow}>
                <View style={styles.chipsTitleRow}>
                  <Text style={styles.sectionTitle}>Task Chips</Text>
                  <View style={styles.chipCountBadge}>
                    <Text style={styles.chipCountText}>{validChips.length}</Text>
                  </View>
                </View>
                <View style={styles.chipsHeaderActions}>
                  {chips.length > 0 && (
                    <Pressable
                      onPress={handleClearChips}
                      style={({ pressed }) => [styles.clearChipsBtn, pressed && styles.pressed]}
                    >
                      <Text style={styles.clearChipsBtnText}>Clear</Text>
                    </Pressable>
                  )}
                  <Pressable
                    onPress={handleAddBlankChip}
                    style={({ pressed }) => [styles.addChipBtn, pressed && styles.pressed]}
                  >
                    <Plus size={14} color={COLORS.stamp} strokeWidth={2.3} />
                    <Text style={styles.addChipBtnText}>Add Chip</Text>
                  </Pressable>
                </View>
              </View>

              {chips.length === 0 ? (
                <View style={styles.emptyChipsCard}>
                  <Sparkles size={20} color={COLORS.inkMuted} strokeWidth={1.8} />
                  <Text style={styles.emptyChipsTitle}>No tasks queued yet</Text>
                  <Text style={styles.emptyChipsSub}>
                    Snap a handwritten note, tap a sample above, or add chips manually to deal onto
                    your bingodo card.
                  </Text>
                </View>
              ) : (
                <View style={styles.chipsList}>
                  {chips.map((chip, idx) => (
                    <View
                      key={chip.id}
                      style={[
                        styles.chipCard,
                        chip.isBoss && styles.chipCardBoss,
                        chip.isHot && !chip.isBoss && styles.chipCardHot,
                      ]}
                    >
                      <View style={styles.chipTopRow}>
                        <Text style={styles.chipIndex}>{idx + 1}.</Text>
                        <TextInput
                          value={chip.title}
                          onChangeText={(text) => handleUpdateChipTitle(chip.id, text)}
                          placeholder="Task title…"
                          placeholderTextColor={COLORS.inkMuted}
                          style={styles.chipInput}
                        />
                        <Pressable
                          onPress={() => handleRemoveChip(chip.id)}
                          hitSlop={8}
                          style={styles.removeChipBtn}
                          accessibilityLabel="Remove task chip"
                        >
                          <X size={15} color={COLORS.inkMuted} />
                        </Pressable>
                      </View>

                      {/* Clue Badges */}
                      {chip.clues.length > 0 && (
                        <View style={styles.cluesRow}>
                          {chip.clues.map((clue, cIdx) => (
                            <View key={`${chip.id}-clue-${cIdx}`} style={styles.cluePill}>
                              <Text style={styles.clueText}>{clue}</Text>
                            </View>
                          ))}
                        </View>
                      )}

                      {/* Hot & Boss Toggle Pills */}
                      <View style={styles.chipActionsRow}>
                        <Pressable
                          onPress={() => handleCycleHot(chip.id)}
                          style={({ pressed }) => [
                            styles.togglePill,
                            chip.isHot && styles.togglePillHotActive,
                            pressed && styles.pressed,
                          ]}
                        >
                          <Flame
                            size={13}
                            color={chip.isHot ? COLORS.hot : COLORS.inkMuted}
                            strokeWidth={2.1}
                          />
                          <Text
                            style={[
                              styles.togglePillText,
                              chip.isHot && styles.togglePillHotText,
                            ]}
                          >
                            {chip.isHot
                              ? `Hot · ${chip.deadlineLabel ?? 'timer'}`
                              : 'Hot timer'}
                          </Text>
                        </Pressable>

                        <Pressable
                          onPress={() => handleToggleBoss(chip.id)}
                          style={({ pressed }) => [
                            styles.togglePill,
                            chip.isBoss && styles.togglePillBossActive,
                            pressed && styles.pressed,
                          ]}
                        >
                          <Crown
                            size={13}
                            color={chip.isBoss ? COLORS.boss : COLORS.inkMuted}
                            strokeWidth={2.1}
                          />
                          <Text
                            style={[
                              styles.togglePillText,
                              chip.isBoss && styles.togglePillBossText,
                            ]}
                          >
                            Boss 2×
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>

            {/* Target Board Horizon & Deal Mode */}
            <View style={styles.dealConfigCard}>
              <Text style={styles.configLabel}>target bingodo board</Text>
              <View style={styles.horizonRow}>
                {HORIZON_OPTIONS.map((opt) => {
                  const selected = targetHorizon === opt.key;
                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => {
                        triggerLightHaptic();
                        setTargetHorizon(opt.key);
                      }}
                      style={[styles.horizonPill, selected && styles.horizonPillActive]}
                    >
                      <Text
                        style={[styles.horizonPillTitle, selected && styles.horizonPillTitleActive]}
                      >
                        {opt.label}
                      </Text>
                      <Text
                        style={[styles.horizonPillGrid, selected && styles.horizonPillGridActive]}
                      >
                        {opt.grid}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.configLabel, { marginTop: SPACING.md }]}>deal mode</Text>
              <View style={styles.modeToggleRow}>
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    setReplaceOpen(true);
                  }}
                  style={[styles.modeBtn, replaceOpen && styles.modeBtnActive]}
                >
                  <Text style={[styles.modeBtnText, replaceOpen && styles.modeBtnTextActive]}>
                    Replace open tasks
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    setReplaceOpen(false);
                  }}
                  style={[styles.modeBtn, !replaceOpen && styles.modeBtnActive]}
                >
                  <Text style={[styles.modeBtnText, !replaceOpen && styles.modeBtnTextActive]}>
                    Keep existing open
                  </Text>
                </Pressable>
              </View>

              {/* Live board capacity guidance */}
              {(() => {
                const opt = HORIZON_OPTIONS.find((h) => h.key === targetHorizon);
                if (!opt) return null;
                if (targetBoardStats.openSlots === 0) {
                  return (
                    <View style={styles.capacityWarnBox}>
                      <Text style={styles.capacityWarnText}>
                        {opt.label} ({opt.grid}) is fully stamped (0 open slots). Pick another
                        horizon above or tap New Card on Boards first.
                      </Text>
                    </View>
                  );
                }
                const overflowNote =
                  validChips.length > targetBoardStats.openSlots
                    ? ` · top ${targetBoardStats.openSlots} of ${validChips.length} will fit`
                    : '';
                const modeNote = replaceOpen
                  ? 'Stamped squares stay safe.'
                  : 'New tasks deal first; stamped squares stay safe.';
                return (
                  <Text style={styles.capacityHint}>
                    {opt.label} ({opt.grid}): {targetBoardStats.openSlots} open{' '}
                    {targetBoardStats.openSlots === 1 ? 'slot' : 'slots'} ·{' '}
                    {targetBoardStats.stampedSlots} stamped{overflowNote}. {modeNote}
                  </Text>
                );
              })()}

              {/* Primary Deal CTA */}
              <Pressable
                onPress={handleDealToBoard}
                disabled={validChips.length === 0 || targetBoardStats.openSlots === 0}
                style={({ pressed }) => [
                  styles.dealCtaBtn,
                  (validChips.length === 0 || targetBoardStats.openSlots === 0) &&
                    styles.dealCtaBtnDisabled,
                  pressed &&
                    validChips.length > 0 &&
                    targetBoardStats.openSlots > 0 &&
                    styles.pressed,
                ]}
              >
                <Sparkles size={18} color={COLORS.white} strokeWidth={2} />
                <Text style={styles.dealCtaText}>
                  {targetBoardStats.openSlots === 0
                    ? 'Board Fully Stamped'
                    : validChips.length === 1
                    ? 'Deal 1 Task onto Board'
                    : `Deal ${Math.min(validChips.length, targetBoardStats.openSlots)} ${
                        Math.min(validChips.length, targetBoardStats.openSlots) === 1
                          ? 'Task'
                          : 'Tasks'
                      } onto Board`}
                </Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.paper,
  },
  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xl * 2,
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 620,
    gap: SPACING.md,
  },
  header: {
    gap: 4,
    paddingTop: SPACING.xs,
  },
  kicker: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    letterSpacing: 0.9,
    color: COLORS.stamp,
    textTransform: 'lowercase',
  },
  title: {
    fontFamily: FONTS.serif,
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.ink,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 19,
    color: COLORS.inkSoft,
  },
  captureRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  captureBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingVertical: 14,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    ...CARD_SHADOW,
  },
  captureBtnTextWrap: {
    flexShrink: 1,
  },
  captureBtnDisabled: {
    opacity: 0.55,
  },
  captureBtnPrimary: {
    backgroundColor: COLORS.stamp,
  },
  captureBtnPrimaryTitle: {
    color: COLORS.white,
    fontSize: 14.5,
    fontWeight: '700',
  },
  captureBtnPrimarySub: {
    color: COLORS.stampSoft,
    fontSize: 11.5,
  },
  captureBtnSecondary: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
  },
  captureBtnSecondaryTitle: {
    color: COLORS.ink,
    fontSize: 14.5,
    fontWeight: '700',
  },
  captureBtnSecondarySub: {
    color: COLORS.inkMuted,
    fontSize: 11.5,
  },
  previewCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.line,
    overflow: 'hidden',
    ...CARD_SHADOW,
  },
  previewImageWrap: {
    position: 'relative',
    width: '100%',
    height: 190,
    backgroundColor: COLORS.paperAlt,
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  clearImageBtn: {
    position: 'absolute',
    top: SPACING.sm,
    right: SPACING.sm,
    width: 28,
    height: 28,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(43, 36, 29, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressBox: {
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  progressLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flex: 1,
  },
  progressText: {
    fontSize: 13,
    color: COLORS.inkSoft,
    fontWeight: '600',
  },
  progressPct: {
    fontFamily: FONTS.mono,
    fontSize: 12,
    color: COLORS.stamp,
    fontWeight: '700',
  },
  progressTrack: {
    height: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.paperAlt,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.stamp,
  },
  warningBanner: {
    backgroundColor: COLORS.hotSoft,
    borderWidth: 1,
    borderColor: COLORS.hotRingTrack,
    borderRadius: RADIUS.sm,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
  },
  warningText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.ink,
  },
  section: {
    gap: SPACING.sm,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontFamily: FONTS.serif,
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.ink,
  },
  sectionHint: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    color: COLORS.inkMuted,
  },
  samplesRow: {
    gap: SPACING.sm,
    paddingVertical: 2,
  },
  sampleCard: {
    width: 240,
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.line,
    overflow: 'hidden',
    flexDirection: 'row',
    ...CARD_SHADOW,
  },
  sampleCardActive: {
    borderColor: COLORS.stamp,
    borderWidth: 1.5,
    backgroundColor: '#FFFBF5',
  },
  notebookMargin: {
    width: 14,
    borderRightWidth: 1,
    borderRightColor: '#E8B7AE',
    backgroundColor: COLORS.paperAlt,
  },
  sampleContent: {
    flex: 1,
    padding: SPACING.sm + 2,
    gap: 4,
  },
  sampleTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  sampleLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.ink,
    flex: 1,
  },
  sampleHorizonPill: {
    backgroundColor: COLORS.paperAlt,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  sampleHorizonText: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    color: COLORS.inkSoft,
    textTransform: 'uppercase',
  },
  sampleSubtitle: {
    fontSize: 11,
    color: COLORS.inkMuted,
    marginBottom: 4,
  },
  ruledLinesBox: {
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },
  ruledLineRow: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
    paddingVertical: 4,
  },
  ruledLineText: {
    fontFamily: FONTS.serif,
    fontSize: 11.5,
    color: COLORS.inkSoft,
  },
  sampleCuePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: COLORS.sageSoft,
    borderWidth: 1,
    borderColor: '#C5DDD0',
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  sampleCueText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.sage,
  },
  rawCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.line,
    overflow: 'hidden',
  },
  rawHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: SPACING.md,
  },
  rawHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  rawHeaderTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.ink,
  },
  rawCountPill: {
    backgroundColor: COLORS.paperAlt,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  rawCountText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    color: COLORS.inkMuted,
  },
  rawBody: {
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  rawInput: {
    minHeight: 112,
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm + 2,
    fontFamily: FONTS.mono,
    fontSize: 12.5,
    lineHeight: 19,
    color: COLORS.ink,
  },
  rawFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    flexWrap: 'wrap',
  },
  rawTip: {
    flex: 1,
    minWidth: 180,
    fontSize: 11.5,
    color: COLORS.inkMuted,
    lineHeight: 16,
  },
  reparseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.navy,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
  },
  reparseBtnText: {
    color: COLORS.white,
    fontSize: 12.5,
    fontWeight: '600',
  },
  chipsTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  chipCountBadge: {
    backgroundColor: COLORS.paperAlt,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  chipCountText: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  chipsHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  clearChipsBtn: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.paperAlt,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  clearChipsBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.inkMuted,
  },
  addChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.stampSoft,
  },
  addChipBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.stamp,
  },
  emptyChipsCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.lineStrong,
    padding: SPACING.lg,
    alignItems: 'center',
    gap: 6,
  },
  emptyChipsTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.ink,
  },
  emptyChipsSub: {
    fontSize: 12.5,
    color: COLORS.inkMuted,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 340,
  },
  chipsList: {
    gap: SPACING.sm,
  },
  chipCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: SPACING.sm + 4,
    gap: 8,
    ...CARD_SHADOW,
  },
  chipCardBoss: {
    borderColor: COLORS.bossBorder,
    backgroundColor: '#FFFDF6',
  },
  chipCardHot: {
    borderColor: COLORS.hotRingTrack,
  },
  chipTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  chipIndex: {
    fontFamily: FONTS.mono,
    fontSize: 12,
    color: COLORS.inkMuted,
    width: 22,
  },
  chipInput: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '600',
    color: COLORS.ink,
    paddingVertical: 4,
    paddingHorizontal: 6,
    backgroundColor: COLORS.paper,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  removeChipBtn: {
    padding: 4,
  },
  cluesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingLeft: 30,
  },
  cluePill: {
    backgroundColor: COLORS.paperAlt,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  clueText: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    color: COLORS.inkSoft,
  },
  chipActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    paddingLeft: 30,
  },
  togglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.paperAlt,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  togglePillHotActive: {
    backgroundColor: COLORS.hotSoft,
    borderColor: COLORS.hot,
  },
  togglePillBossActive: {
    backgroundColor: COLORS.bossSoft,
    borderColor: COLORS.bossBorder,
  },
  togglePillText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.inkMuted,
  },
  togglePillHotText: {
    color: COLORS.hot,
  },
  togglePillBossText: {
    color: COLORS.boss,
  },
  dealConfigCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: SPACING.md,
    ...CARD_SHADOW,
  },
  configLabel: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.4,
    color: COLORS.inkMuted,
    marginBottom: SPACING.sm,
  },
  horizonRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  horizonPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.line,
    gap: 2,
  },
  horizonPillActive: {
    backgroundColor: COLORS.stampSoft,
    borderColor: COLORS.stamp,
  },
  horizonPillTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  horizonPillTitleActive: {
    color: COLORS.stamp,
  },
  horizonPillGrid: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    color: COLORS.inkMuted,
  },
  horizonPillGridActive: {
    color: COLORS.stamp,
  },
  modeToggleRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    backgroundColor: COLORS.paper,
    padding: 4,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  modeBtnActive: {
    backgroundColor: COLORS.card,
    ...CARD_SHADOW,
  },
  modeBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.inkMuted,
    textAlign: 'center',
  },
  modeBtnTextActive: {
    color: COLORS.ink,
  },
  capacityHint: {
    marginTop: SPACING.sm,
    fontSize: 11.5,
    color: COLORS.inkSoft,
    textAlign: 'center',
    lineHeight: 16,
  },
  capacityWarnBox: {
    marginTop: SPACING.sm,
    backgroundColor: COLORS.hotSoft,
    borderWidth: 1,
    borderColor: COLORS.hotRingTrack,
    borderRadius: RADIUS.sm,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  capacityWarnText: {
    fontSize: 12,
    color: COLORS.ink,
    lineHeight: 17,
    textAlign: 'center',
  },
  dealCtaBtn: {
    marginTop: SPACING.md,
    backgroundColor: COLORS.stamp,
    borderRadius: RADIUS.md,
    paddingVertical: 15,
    paddingHorizontal: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    ...CARD_SHADOW,
  },
  dealCtaBtnDisabled: {
    backgroundColor: COLORS.lineStrong,
    opacity: 0.75,
  },
  dealCtaText: {
    color: COLORS.white,
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  pressed: {
    opacity: 0.84,
  },
});
