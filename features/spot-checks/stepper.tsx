import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { Minus, Plus } from 'lucide-react-native';
import { View } from 'react-native';

type StepperProps = {
  /** The value as shown, e.g. `20 min` or `5`. */
  display: string;
  lessLabel: string;
  moreLabel: string;
  onLess: () => void;
  onMore: () => void;
  lessDisabled?: boolean;
  moreDisabled?: boolean;
  disabled?: boolean;
  /** One bordered box with the buttons inside it, to fit half a row (the reveal window). */
  boxed?: boolean;
};

/** A value changed by a step either way (the reveal window, an item's weight). */
export function Stepper({
  display,
  lessLabel,
  moreLabel,
  onLess,
  onMore,
  lessDisabled = false,
  moreDisabled = false,
  disabled = false,
  boxed = false,
}: StepperProps) {
  const buttonVariant = boxed ? 'ghost' : 'outline';
  const buttonClass = boxed ? 'size-11' : 'border-input-edge size-11';
  return (
    <View
      className={
        boxed
          ? 'border-input-edge min-h-12 flex-row items-center justify-between rounded-[14px] border px-0.5'
          : 'flex-row items-center gap-3'
      }
    >
      <Button
        variant={buttonVariant}
        size="icon"
        className={buttonClass}
        accessibilityLabel={lessLabel}
        disabled={disabled || lessDisabled}
        onPress={onLess}
      >
        <Minus className="text-foreground size-4" />
      </Button>
      <Text
        accessibilityRole="adjustable"
        accessibilityLiveRegion="polite"
        numberOfLines={1}
        className={
          boxed
            ? 'font-sans-semibold min-w-0 shrink text-center text-[15px]'
            : 'font-sans-bold min-w-20 text-center text-[17px]'
        }
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {display}
      </Text>
      <Button
        variant={buttonVariant}
        size="icon"
        className={buttonClass}
        accessibilityLabel={moreLabel}
        disabled={disabled || moreDisabled}
        onPress={onMore}
      >
        <Plus className="text-foreground size-4" />
      </Button>
    </View>
  );
}
