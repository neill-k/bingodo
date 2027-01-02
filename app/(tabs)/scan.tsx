import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Text } from '@/components/ui/text';
import { Textarea } from '@/components/ui/textarea';
import { useBingodoStore } from '@/src/store/useBingodoStore';
import { parseHandwrittenList } from '@/src/utils/ocrParser';
import { extractTasksFromImage, SAMPLE_HANDWRITTEN_NOTES } from '@/src/utils/ocrService';
import { formatLocalDateKey } from '@/src/utils/dateUtils';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

export default function ScanScreen() {
  const router = useRouter();
  const ocrSettings = useBingodoStore((s) => s.ocrSettings);
  const addTasksFromTitles = useBingodoStore((s) => s.addTasksFromTitles);

  const [rawText, setRawText] = useState('');
  const [titles, setTitles] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyText = (text: string) => {
    setRawText(text);
    setTitles(parseHandwrittenList(text).map((chip) => chip.title).filter(Boolean));
  };

  const runOcr = async (uri: string) => {
    setBusy(true);
    setError(null);
    try {
      const result = await extractTasksFromImage(uri, ocrSettings, (nextStatus, nextProgress) => {
        setStatus(nextStatus);
        setProgress(nextProgress);
      });
      applyText(result.rawText);
      if (result.warning) setError(result.warning);
    } catch {
      setError('Could not read that image. Paste the list instead.');
    } finally {
      setBusy(false);
      setProgress(1);
    }
  };

  return (
    <Screen>
      <View className="gap-1">
        <Text variant="h3">Scan a list</Text>
        <Text variant="muted">Turn a photo or pasted list into tasks for today.</Text>
      </View>

      <View className="flex-row gap-2">
        <Button
          className="flex-1"
          disabled={busy}
          onPress={async () => {
            const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85 });
            if (!result.canceled && result.assets[0]?.uri) await runOcr(result.assets[0].uri);
          }}
        >
          <Text>Take photo</Text>
        </Button>
        <Button
          className="flex-1"
          variant="outline"
          disabled={busy}
          onPress={async () => {
            const result = await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              quality: 0.85,
            });
            if (!result.canceled && result.assets[0]?.uri) await runOcr(result.assets[0].uri);
          }}
        >
          <Text>Upload</Text>
        </Button>
      </View>

      {busy ? (
        <Card>
          <CardContent className="gap-2 pt-6">
            <Text>{status || 'Reading list…'}</Text>
            <Progress value={Math.round(progress * 100)} />
          </CardContent>
        </Card>
      ) : null}

      {error ? <Text className="text-destructive">{error}</Text> : null}

      <Card>
        <CardHeader>
          <CardTitle>Paste a list</CardTitle>
        </CardHeader>
        <CardContent className="gap-3">
          <Textarea
            value={rawText}
            onChangeText={setRawText}
            placeholder="One task per line"
          />
          <Button variant="secondary" onPress={() => applyText(rawText)}>
            <Text>Parse list</Text>
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Samples</CardTitle>
        </CardHeader>
        <CardContent className="gap-2">
          {SAMPLE_HANDWRITTEN_NOTES.map((sample) => (
            <Button key={sample.id} variant="outline" onPress={() => applyText(sample.rawText)}>
              <Text>{sample.label}</Text>
            </Button>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tasks to add</CardTitle>
          <CardDescription>
            {titles.length === 0 ? 'Nothing parsed yet.' : `${titles.length} tasks`}
          </CardDescription>
        </CardHeader>
        <CardContent className="gap-2">
          {titles.map((title, index) => (
            <Input
              key={`${title}-${index}`}
              value={title}
              onChangeText={(value) =>
                setTitles((prev) => prev.map((item, i) => (i === index ? value : item)))
              }
            />
          ))}
          <Button
            disabled={titles.filter((title) => title.trim()).length === 0}
            onPress={() => {
              addTasksFromTitles(
                titles,
                formatLocalDateKey()
              );
              router.replace('/(tabs)');
            }}
          >
            <Text>Add to Today</Text>
          </Button>
        </CardContent>
      </Card>
    </Screen>
  );
}
