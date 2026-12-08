import * as React from 'react';
import type { LayoutChangeEvent, ScrollView } from 'react-native';

/** The overview Home's scroll view and how far it has scrolled, for its cards. */
type HomeScroll = {
  scrollRef: React.RefObject<ScrollView | null>;
  y: React.RefObject<number>;
};

const HomeScrollContext = React.createContext<HomeScroll | null>(null);

export const HomeScrollProvider = HomeScrollContext.Provider;

/**
 * A card's details under its arrow. Closing them scrolls the page back by their
 * height in the same frame, so the arrow stays under the finger that tapped it and
 * the top of the card comes down to meet it, rather than the page below jumping up.
 * Outside the overview Home they simply close.
 */
export function useFold() {
  const scroll = React.useContext(HomeScrollContext);
  const [open, setOpen] = React.useState(false);
  const height = React.useRef(0);
  const shift = React.useRef(0);

  React.useLayoutEffect(() => {
    if (open || shift.current === 0 || !scroll) return;
    const to = Math.max(0, scroll.y.current - shift.current);
    shift.current = 0;
    scroll.scrollRef.current?.scrollTo({ y: to, animated: false });
  }, [open, scroll]);

  function toggle() {
    shift.current = open ? height.current : 0;
    setOpen(!open);
  }

  function onLayout(event: LayoutChangeEvent) {
    height.current = event.nativeEvent.layout.height;
  }

  return { open, toggle, onLayout };
}
