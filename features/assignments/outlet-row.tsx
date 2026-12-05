import { Text } from '@/shared/components/ui/text';
import { cn } from '@/shared/lib/utils';
import { ChevronRight } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

type OutletRowProps = {
  /** Authored content: shown as typed. */
  name: string;
  /** What this outlet is doing, e.g. "Running · Kiran". */
  status: string;
  first: boolean;
  disabled?: boolean;
  /** Opens the outlet's team, or picks it in the Add outlet sheet. */
  onPress: () => void;
};

/** One outlet in a list: its name and state; tapping goes further. */
function OutletRow({
  name,
  status,
  first,
  disabled = false,
  onPress,
}: OutletRowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${status}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={cn(
        'min-h-14 flex-row items-center gap-3 px-4 py-2',
        !first && 'border-border border-t',
        !disabled && 'active:bg-accent',
        disabled && 'opacity-60',
      )}
    >
      <View className="min-w-0 flex-1">
        <Text className="font-sans-medium text-[15px] leading-snug">
          {name}
        </Text>
        <Text className="mt-0.5 text-[13px] leading-snug">{status}</Text>
      </View>
      <ChevronRight className="text-muted-foreground size-5 shrink-0" />
    </Pressable>
  );
}

export { OutletRow };
