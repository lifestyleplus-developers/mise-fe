import * as React from 'react';
import { Keyboard, View, type GestureResponderEvent } from 'react-native';

/** A finger that moves further than this is a scroll or a swipe, not a tap. */
const TAP_SLOP = 10;

// Set by an Input when a touch ends on it. Touch events bubble from the
// innermost view out, so the Input's handler always runs before the wrapper's.
let touchEndedOnInput = false;

/** Called by Input: a touch ending on a text field must keep the keyboard up. */
export function markTouchOnInput() {
  touchEndedOnInput = true;
}

/**
 * Hides the keyboard when the user taps anywhere that is not a text field.
 *
 * It only listens: it never takes the touch, so buttons, scrolling and every
 * other gesture work exactly as before and the tap is not swallowed. Tapping
 * another field keeps the keyboard up, and a drag (scroll) leaves it alone.
 * It cannot see inside a Modal, which is a separate native window.
 */
export function DismissKeyboardOnTap({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: React.ComponentProps<typeof View>['style'];
}) {
  const start = React.useRef({ x: 0, y: 0 });

  function onTouchStart(event: GestureResponderEvent) {
    start.current = {
      x: event.nativeEvent.pageX,
      y: event.nativeEvent.pageY,
    };
    touchEndedOnInput = false;
  }

  function onTouchEnd(event: GestureResponderEvent) {
    const onInput = touchEndedOnInput;
    touchEndedOnInput = false;
    if (onInput) return;
    const moved = Math.hypot(
      event.nativeEvent.pageX - start.current.x,
      event.nativeEvent.pageY - start.current.y,
    );
    if (moved > TAP_SLOP) return;
    Keyboard.dismiss();
  }

  return (
    <View style={style} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      {children}
    </View>
  );
}
