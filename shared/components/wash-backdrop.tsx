import { WASH } from '@/shared/lib/theme';
import { useAppliedTheme } from '@/shared/stores/theme-store';
import * as React from 'react';
import { useWindowDimensions, View } from 'react-native';

/**
 * The app's wash (the coloured background behind every screen), drawn behind a
 * bar that stays put while content scrolls under it. It is lined up with the
 * screen's own wash, so the bar reads as the same background, not a strip on it.
 */
export function WashBackdrop() {
  const theme = useAppliedTheme();
  const { width, height } = useWindowDimensions();
  const ref = React.useRef<View>(null);
  const [top, setTop] = React.useState(0);

  return (
    <View
      ref={ref}
      pointerEvents="none"
      onLayout={() =>
        ref.current?.measureInWindow((_x, y) => setTop(Math.max(0, y)))
      }
      className="absolute inset-0 overflow-hidden"
    >
      <View
        style={{
          position: 'absolute',
          top: -top,
          left: 0,
          width,
          height,
          backgroundColor: WASH[theme].backgroundColor,
          experimental_backgroundImage: WASH[theme].backgroundImage,
        }}
      />
    </View>
  );
}
