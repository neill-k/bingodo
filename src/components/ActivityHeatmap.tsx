import { Text } from '@/components/ui/text';
import { HeatmapCell } from '@/src/engine/levels';
import { formatShortDate } from '@/src/utils/dateUtils';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

const INTENSITY_CLASS: Record<HeatmapCell['intensity'], string> = {
  0: 'bg-muted',
  1: 'bg-primary/20',
  2: 'bg-primary/40',
  3: 'bg-primary/70',
  4: 'bg-primary',
};

export function ActivityHeatmap({ cells }: { cells: HeatmapCell[] }) {
  const [selected, setSelected] = useState<HeatmapCell | null>(null);
  const columns = useMemo(() => {
    const padded =
      cells.length >= 70
        ? cells.slice(cells.length - 70)
        : [...Array.from({ length: 70 - cells.length }).fill(null), ...cells];
    const cols: (HeatmapCell | null)[][] = [];
    for (let c = 0; c < 10; c++) {
      cols.push(padded.slice(c * 7, c * 7 + 7) as (HeatmapCell | null)[]);
    }
    return cols;
  }, [cells]);

  return (
    <View className="gap-2">
      <View className="flex-row justify-between gap-1">
        {columns.map((col, colIdx) => (
          <View key={colIdx} className="flex-1 gap-1">
            {col.map((cell, rowIdx) =>
              cell ? (
                <Pressable
                  key={cell.date}
                  onPress={() => setSelected(cell)}
                  className={`aspect-square rounded-sm ${INTENSITY_CLASS[cell.intensity]}`}
                />
              ) : (
                <View key={`empty-${colIdx}-${rowIdx}`} className="aspect-square" />
              )
            )}
          </View>
        ))}
      </View>
      <Text variant="muted">
        {selected
          ? `${formatShortDate(selected.date)} · ${selected.count} completed · ${selected.xp} XP`
          : 'Last 10 weeks'}
      </Text>
    </View>
  );
}
