import { WASH } from '@/shared/lib/theme';
import { useAppliedTheme } from '@/shared/stores/theme-store';
import { View } from 'react-native';
import { useSafeAreaFrame } from 'react-native-safe-area-context';

/**
 * The app's wash (the coloured background behind every screen), drawn behind a
 * bar that stays put while content scrolls under it. It is drawn at the size of
 * the whole app and shifted up by `top`, the bar's distance from the top of the
 * app, so it lines up with the screen's own wash and reads as the same
 * background. Laid out, not measured on screen: Android reports on-screen
 * positions without the status bar.
 */
export function WashBackdrop({ top }: { top: number }) {
  const theme = useAppliedTheme();
  const frame = useSafeAreaFrame();
  return (
    <View pointerEvents="none" className="absolute inset-0 overflow-hidden">
      <View
        style={{
          position: 'absolute',
          top: -top,
          left: 0,
          width: frame.width,
          height: frame.height,
          backgroundColor: WASH[theme].backgroundColor,
          experimental_backgroundImage: WASH[theme].backgroundImage,
        }}
      />
    </View>
  );
}
