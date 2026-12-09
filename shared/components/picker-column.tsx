import { Text } from '@/shared/components/ui/text';
import * as React from 'react';
import {
  Animated,
  PixelRatio,
  Pressable,
  ScrollView,
  View,
} from 'react-native';

/**
 * A row's height, a whole number of screen pixels. At 44 on a phone whose density
 * makes that a half pixel, every row is laid out a half pixel off the snap distance,
 * and the error adds up row by row: by minute 50 the chosen one sat well below the
 * middle.
 */
const ITEM_HEIGHT = Math.round(44 * PixelRatio.get()) / PixelRatio.get();
const VISIBLE_ROWS = 5;
/** Empty rows above and below, so the first and last options can reach the middle. */
const PAD_ROWS = (VISIBLE_ROWS - 1) / 2;

type PickerColumnOption = { value: number; label: string };

type PickerColumnProps = {
  /** The column's heading, also its accessibility label. */
  label: string;
  options: readonly PickerColumnOption[];
  value: number;
  onChange: (value: number) => void;
};

/**
 * One column of a wheel picker. The chosen option sits in a band in the middle and
 * stays there: scrolling moves the options through it, they shrink and fade the
 * further they are from it, and the one that stops in the band is chosen. Every
 * option is also a button, so it works with a screen reader and without any
 * gesture; tapping one rolls it into the band.
 */
function PickerColumn({ label, options, value, onChange }: PickerColumnProps) {
  const scroll = React.useRef<ScrollView>(null);
  const placed = React.useRef(false);

  const indexOf = (target: number) =>
    Math.max(
      0,
      options.findIndex((option) => option.value === target),
    );

  // Starts where the chosen option is, so it already reads as chosen before any scroll.
  const [offset] = React.useState(
    () => new Animated.Value(indexOf(value) * ITEM_HEIGHT),
  );

  function placeOnSelected() {
    if (placed.current) return;
    placed.current = true;
    offset.setValue(indexOf(value) * ITEM_HEIGHT);
    scroll.current?.scrollTo({
      y: indexOf(value) * ITEM_HEIGHT,
      animated: false,
    });
  }

  function settle(y: number) {
    const index = Math.min(
      options.length - 1,
      Math.max(0, Math.round(y / ITEM_HEIGHT)),
    );
    const next = options[index];
    if (next && next.value !== value) onChange(next.value);
  }

  function roll(index: number) {
    scroll.current?.scrollTo({ y: index * ITEM_HEIGHT, animated: true });
    const next = options[index];
    if (next) onChange(next.value);
  }

  return (
    <View className="min-w-0 flex-1">
      <Text
        accessibilityRole="header"
        className="text-muted-foreground mb-1 text-center text-[12px]"
      >
        {label}
      </Text>
      <View
        style={{ height: ITEM_HEIGHT * VISIBLE_ROWS }}
        className="border-border bg-background overflow-hidden rounded-2xl border"
      >
        <View
          pointerEvents="none"
          style={{ top: ITEM_HEIGHT * PAD_ROWS, height: ITEM_HEIGHT }}
          className="bg-secondary border-border absolute inset-x-1.5 rounded-xl border"
        />
        <Animated.ScrollView
          ref={scroll as React.Ref<never>}
          onLayout={placeOnSelected}
          accessibilityRole="radiogroup"
          accessibilityLabel={label}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled
          snapToInterval={ITEM_HEIGHT}
          decelerationRate="fast"
          scrollEventThrottle={16}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: offset } } }],
            { useNativeDriver: true },
          )}
          onMomentumScrollEnd={(event) =>
            settle(event.nativeEvent.contentOffset.y)
          }
          onScrollEndDrag={(event) => settle(event.nativeEvent.contentOffset.y)}
          contentContainerStyle={{ paddingVertical: ITEM_HEIGHT * PAD_ROWS }}
        >
          {options.map((option, index) => {
            const at = index * ITEM_HEIGHT;
            const range = [
              at - 2 * ITEM_HEIGHT,
              at - ITEM_HEIGHT,
              at,
              at + ITEM_HEIGHT,
              at + 2 * ITEM_HEIGHT,
            ];
            const opacity = offset.interpolate({
              inputRange: range,
              outputRange: [0.2, 0.5, 1, 0.5, 0.2],
              extrapolate: 'clamp',
            });
            const scale = offset.interpolate({
              inputRange: range,
              outputRange: [0.75, 0.88, 1, 0.88, 0.75],
              extrapolate: 'clamp',
            });
            const selected = option.value === value;
            return (
              <Animated.View
                key={option.value}
                style={{ height: ITEM_HEIGHT, opacity, transform: [{ scale }] }}
              >
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => roll(index)}
                  className="h-full items-center justify-center"
                >
                  <Text className="font-sans-semibold text-[18px]">
                    {option.label}
                  </Text>
                </Pressable>
              </Animated.View>
            );
          })}
        </Animated.ScrollView>
      </View>
    </View>
  );
}

/** Whole numbers from `from` to `to`, optionally zero-padded to two digits. */
function numberOptions(
  from: number,
  to: number,
  padded = false,
): PickerColumnOption[] {
  return Array.from({ length: to - from + 1 }, (_, index) => {
    const value = from + index;
    return {
      value,
      label: padded ? String(value).padStart(2, '0') : String(value),
    };
  });
}

export { PickerColumn, numberOptions };
export type { PickerColumnOption };
