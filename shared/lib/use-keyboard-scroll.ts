import * as React from 'react';
import {
  Keyboard,
  Platform,
  StatusBar,
  TextInput,
  type ScrollView,
} from 'react-native';

/** Room left between the focused field and the top of the keyboard. */
const GAP = 24;

/** A field closer than this to the keyboard counts as covered. */
const TOUCHING = 8;

/**
 * How long to wait before measuring. By then the new bottom room is laid out and
 * a sheet that lifts itself over the keyboard (the comment sheet, B26) has
 * finished moving, so its field is no longer covered and nothing scrolls.
 */
const SETTLE_MS = 300;

/**
 * Keeps a focused field in a ScrollView above the Android keyboard.
 *
 * The app is edge to edge (Expo 57), so on Android the window does not shrink
 * when the keyboard opens: the keyboard is drawn over the bottom of the screen.
 * This gives the scroll content extra room at the bottom, as tall as the
 * keyboard, so even the last row can rise, then scrolls the focused field up
 * until it sits just above the keyboard (TODO B40). iOS uses the ScrollView's
 * own `automaticallyAdjustKeyboardInsets` instead.
 */
export function useKeyboardScroll(
  scrollRef: React.RefObject<ScrollView | null>,
) {
  const [inset, setInset] = React.useState(0);
  const offsetY = React.useRef(0);

  React.useEffect(() => {
    if (Platform.OS !== 'android') return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = Keyboard.addListener('keyboardDidShow', (event) => {
      const keyboardTop = event.endCoordinates.screenY;
      setInset(event.endCoordinates.height);
      clearTimeout(timer);
      timer = setTimeout(() => {
        const input = TextInput.State.currentlyFocusedInput();
        input?.measureInWindow((_x, y, _width, height) => {
          // Android's measureInWindow leaves out the status bar; the keyboard's
          // screenY counts it. Put it back so both are measured from the top.
          const bottom = y + (StatusBar.currentHeight ?? 0) + height;
          // Only a field the keyboard covers, or nearly touches, is moved.
          if (bottom + TOUCHING <= keyboardTop) return;
          scrollRef.current?.scrollTo({
            y: offsetY.current + bottom + GAP - keyboardTop,
            animated: true,
          });
        });
      }, SETTLE_MS);
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      clearTimeout(timer);
      setInset(0);
    });
    return () => {
      clearTimeout(timer);
      show.remove();
      hide.remove();
    };
  }, [scrollRef]);

  /** Call from the ScrollView's onScroll, so the scroll starts from where it is. */
  const trackOffset = React.useCallback((y: number) => {
    offsetY.current = y;
  }, []);

  return { inset, trackOffset };
}
