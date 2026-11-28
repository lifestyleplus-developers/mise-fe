import { Text } from '@/shared/components/ui/text';
import { cn } from '@/shared/lib/utils';
import * as React from 'react';
import { Pressable } from 'react-native';

/** An on/off filter chip, e.g. "Show archived". */
export function ToggleChip({
  label,
  on,
  onPress,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      onPress={onPress}
      className={cn(
        'min-h-11 justify-center rounded-full border px-4',
        on ? 'border-primary bg-primary' : 'border-input-edge bg-card',
      )}
    >
      <Text
        className={cn(
          'font-sans-semibold text-[14px]',
          on && 'text-primary-foreground',
        )}
      >
        {label}
      </Text>
    </Pressable>
  );
}
