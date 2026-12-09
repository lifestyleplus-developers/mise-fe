import { Text } from '@/shared/components/ui/text';
import { cn } from '@/shared/lib/utils';
import { Pressable, View } from 'react-native';

type TimeFieldProps = {
  label: string;
  /** The time as the person reads it ("4:30 PM"); empty when none is chosen. */
  value: string;
  /** Shown instead of a time when none is chosen. */
  placeholder: string;
  onPress: () => void;
  disabled?: boolean;
  /** Shown under the field, in red. */
  error?: string;
  /** A narrower field, for sitting beside another. */
  compact?: boolean;
};

/**
 * A time of day shown large, in a card, with a clock and "Change". Tapping it opens
 * the time picker. Used wherever a form picks one time of day.
 */
function TimeField({
  label,
  value,
  placeholder,
  onPress,
  disabled = false,
  error,
  compact = false,
}: TimeFieldProps) {
  return (
    <View className={compact ? 'gap-1.5' : undefined}>
      {compact ? (
        <Text className="font-sans-semibold text-[13px]">{label}</Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value || placeholder}`}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        className={cn(
          'bg-card rounded-2xl border px-4',
          compact ? 'h-14 justify-center' : 'gap-1 py-3',
          error ? 'border-destructive' : 'border-input-edge',
          disabled ? 'opacity-50' : 'active:bg-accent',
        )}
      >
        {compact ? null : (
          <Text className="text-muted-foreground text-[12px]">{label}</Text>
        )}
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          className={cn(
            'font-sans-bold tracking-tight',
            compact ? 'text-center text-[22px]' : 'text-[34px]',
            value ? '' : 'text-muted-foreground',
          )}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {value || placeholder}
        </Text>
      </Pressable>
      {error ? (
        <Text
          accessibilityRole="alert"
          className="text-destructive-soft-foreground mt-1 px-1 text-[13px]"
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export { TimeField };
export type { TimeFieldProps };
