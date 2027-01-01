import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { HeatmapCell } from '@/src/engine/levels';
import { COLORS, FONTS, RADIUS, SPACING } from '@/src/theme/stationery';
import { formatShortDate } from '@/src/utils/dateUtils';
import { triggerLightHaptic } from '@/src/utils/haptics';

interface ActivityHeatmapProps {
  cells: HeatmapCell[];
}

const HEATMAP_SWATCHES: Record<HeatmapCell['intensity'], string> = {
  0: '#EFE8DC',
  1: '#D8E6DD',
  2: '#98BFA9',
  3: '#5B9275',
  4: '#3A6B54',
};

const INTENSITY_LEVELS: HeatmapCell['intensity'][] = [0, 1, 2, 3, 4];
const COLUMNS = 10;
const ROWS = 7;

export function ActivityHeatmap({ cells }: ActivityHeatmapProps) {
  const [selectedCell, setSelectedCell] = useState<HeatmapCell | null>(null);

  const { columns, activeDays, totalStamps } = useMemo(() => {
    const padded: (HeatmapCell | null)[] =
      cells.length >= COLUMNS * ROWS
        ? cells.slice(cells.length - COLUMNS * ROWS)
        : [
            ...Array.from<null>({ length: COLUMNS * ROWS - cells.length }).fill(null),
            ...cells,
          ];

    const gridCols: (HeatmapCell | null)[][] = [];
    for (let c = 0; c < COLUMNS; c++) {
      const colCells: (HeatmapCell | null)[] = [];
      for (let r = 0; r < ROWS; r++) {
        colCells.push(padded[c * ROWS + r] ?? null);
      }
      gridCols.push(colCells);
    }

    let active = 0;
    let stamps = 0;
    for (const cell of cells) {
      if (cell.count > 0 || cell.xp > 0) {
        active += 1;
      }
      stamps += cell.count;
    }

    return { columns: gridCols, activeDays: active, totalStamps: stamps };
  }, [cells]);

  const latestDate = cells.length > 0 ? cells[cells.length - 1].date : null;

  return (
    <View style={styles.container}>
      <View style={styles.summaryRow}>
        <Text style={styles.summaryText}>
          <Text style={styles.summaryStrong}>{activeDays}</Text> active days in last{' '}
          {cells.length} · <Text style={styles.summaryStrong}>{totalStamps}</Text> stamps
        </Text>
        {selectedCell ? (
          <View style={styles.inspectPill}>
            <Text style={styles.inspectText}>
              {formatShortDate(selectedCell.date)} · {selectedCell.count} · {selectedCell.xp} XP
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.gridFrame}>
        <View style={styles.columnsRow}>
          {columns.map((col, colIdx) => (
            <View key={`col-${colIdx}`} style={styles.column}>
              {col.map((cell, rowIdx) => {
                if (!cell) {
                  return <View key={`empty-${colIdx}-${rowIdx}`} style={styles.cellPlaceholder} />;
                }
                const isSelected = selectedCell?.date === cell.date;
                const isToday = cell.date === latestDate;
                return (
                  <Pressable
                    key={cell.date}
                    accessibilityRole="button"
                    accessibilityLabel={`${formatShortDate(cell.date)}: ${cell.count} stamped, ${cell.xp} XP`}
                    onPress={() => {
                      triggerLightHaptic();
                      setSelectedCell((prev) => (prev?.date === cell.date ? null : cell));
                    }}
                    style={[
                      styles.cell,
                      { backgroundColor: HEATMAP_SWATCHES[cell.intensity] },
                      cell.intensity === 0 && styles.cellEmptyBorder,
                      isToday && styles.cellToday,
                      isSelected && styles.cellSelected,
                    ]}
                  />
                );
              })}
            </View>
          ))}
        </View>
      </View>

      <View style={styles.footerRow}>
        <Text style={styles.axisHint}>10 weeks ago</Text>
        <View style={styles.legend}>
          <Text style={styles.legendLabel}>Less</Text>
          <View style={styles.swatchRow}>
            {INTENSITY_LEVELS.map((lvl) => (
              <View
                key={`swatch-${lvl}`}
                style={[
                  styles.legendSwatch,
                  { backgroundColor: HEATMAP_SWATCHES[lvl] },
                  lvl === 0 && styles.cellEmptyBorder,
                ]}
              />
            ))}
          </View>
          <Text style={styles.legendLabel}>More</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: SPACING.xs,
    marginBottom: SPACING.sm,
  },
  summaryText: {
    fontSize: 12,
    color: COLORS.inkSoft,
  },
  summaryStrong: {
    fontFamily: FONTS.mono,
    fontWeight: '700',
    color: COLORS.ink,
  },
  inspectPill: {
    backgroundColor: COLORS.paperAlt,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
  },
  inspectText: {
    fontSize: 11,
    fontFamily: FONTS.mono,
    color: COLORS.inkSoft,
  },
  gridFrame: {
    backgroundColor: COLORS.paper,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: SPACING.sm + 2,
  },
  columnsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 5,
  },
  column: {
    flex: 1,
    gap: 5,
  },
  cell: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 4,
  },
  cellPlaceholder: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 4,
    opacity: 0,
  },
  cellEmptyBorder: {
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  cellToday: {
    borderWidth: 1.5,
    borderColor: COLORS.stamp,
  },
  cellSelected: {
    borderWidth: 2,
    borderColor: COLORS.ink,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.sm,
  },
  axisHint: {
    fontSize: 11,
    color: COLORS.inkMuted,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendLabel: {
    fontSize: 11,
    color: COLORS.inkMuted,
  },
  swatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendSwatch: {
    width: 11,
    height: 11,
    borderRadius: 3,
  },
});
