import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { ReactNode } from 'react';
import { View } from 'react-native';

export function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <View className="gap-3">
      <View className="gap-1">
        <Text className="text-sm font-medium text-muted-foreground">{title}</Text>
        {description ? <Text variant="muted">{description}</Text> : null}
      </View>
      {children}
    </View>
  );
}

export function ListRow({
  children,
  last = false,
}: {
  children: ReactNode;
  last?: boolean;
}) {
  return (
    <View>
      <View className="py-3">{children}</View>
      {last ? null : <Separator />}
    </View>
  );
}
