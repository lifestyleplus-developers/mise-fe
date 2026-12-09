import { useT } from '@/shared/i18n';
import { X } from 'lucide-react-native';
import * as React from 'react';
import {
  Modal as RNModal,
  Pressable,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ToastHost } from '@/shared/components/toast/toast-host';

type PhotoViewerProps = {
  /** The photograph to show. `null` keeps the viewer closed. */
  uri: string | null;
  /** Called by the close button and Android's back button. */
  onClose: () => void;
};

const MIN_SCALE = 1;
const MAX_SCALE = 4;
/** How far a pinch may overshoot either bound before it springs back on release. */
const OVERSHOOT = 0.25;
/** Where a double tap zooms to. */
const DOUBLE_TAP_SCALE = 2.5;

const clamp = (value: number, min: number, max: number) => {
  'worklet';
  return Math.min(Math.max(value, min), max);
};

/**
 * The picture at full size, whole and uncropped, on black. Pinch to zoom, drag
 * while zoomed, double tap to toggle zoom. The photograph and nothing else: no
 * caption, no names. Zoom is about the centre of the screen: the image is laid out
 * to fill the screen (`contain`), so the farthest it can be dragged is half the
 * extra size either way.
 */
function ViewerBody({ uri, onClose }: { uri: string; onClose: () => void }) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const scale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  // Where the current gesture started, so each update is relative to it.
  const startScale = useSharedValue(1);
  const startTx = useSharedValue(0);
  const startTy = useSharedValue(0);
  const startFocalX = useSharedValue(0);
  const startFocalY = useSharedValue(0);

  const gestures = React.useMemo(() => {
    // The farthest the zoomed photograph may be dragged from the centre.
    const limitX = (s: number) => {
      'worklet';
      return (width * Math.max(s - 1, 0)) / 2;
    };
    const limitY = (s: number) => {
      'worklet';
      return (height * Math.max(s - 1, 0)) / 2;
    };

    const pinch = Gesture.Pinch()
      .onBegin((e) => {
        startScale.set(scale.get());
        startTx.set(tx.get());
        startTy.set(ty.get());
        startFocalX.set(e.focalX - width / 2);
        startFocalY.set(e.focalY - height / 2);
      })
      .onUpdate((e) => {
        const next = clamp(
          startScale.get() * e.scale,
          MIN_SCALE - OVERSHOOT,
          MAX_SCALE + OVERSHOOT,
        );
        const ratio = next / startScale.get();
        // The point under the fingers when the pinch began stays under them.
        scale.set(next);
        tx.set(
          clamp(
            e.focalX - width / 2 - ratio * (startFocalX.get() - startTx.get()),
            -limitX(next),
            limitX(next),
          ),
        );
        ty.set(
          clamp(
            e.focalY - height / 2 - ratio * (startFocalY.get() - startTy.get()),
            -limitY(next),
            limitY(next),
          ),
        );
      })
      .onEnd(() => {
        // Let go past a bound and it springs back inside.
        const settled = clamp(scale.get(), MIN_SCALE, MAX_SCALE);
        scale.set(withSpring(settled));
        tx.set(withSpring(clamp(tx.get(), -limitX(settled), limitX(settled))));
        ty.set(withSpring(clamp(ty.get(), -limitY(settled), limitY(settled))));
      });

    // One finger drags a zoomed photograph. Two fingers belong to the pinch.
    const pan = Gesture.Pan()
      .maxPointers(1)
      .onBegin(() => {
        startTx.set(tx.get());
        startTy.set(ty.get());
      })
      .onUpdate((e) => {
        tx.set(
          clamp(
            startTx.get() + e.translationX,
            -limitX(scale.get()),
            limitX(scale.get()),
          ),
        );
        ty.set(
          clamp(
            startTy.get() + e.translationY,
            -limitY(scale.get()),
            limitY(scale.get()),
          ),
        );
      });

    const doubleTap = Gesture.Tap()
      .numberOfTaps(2)
      .onEnd((e, success) => {
        if (!success) return;
        if (scale.get() > MIN_SCALE + 0.01) {
          scale.set(withTiming(MIN_SCALE));
          tx.set(withTiming(0));
          ty.set(withTiming(0));
          return;
        }
        // Zoom in on the spot that was tapped.
        const x = e.x - width / 2;
        const y = e.y - height / 2;
        scale.set(withTiming(DOUBLE_TAP_SCALE));
        tx.set(
          withTiming(
            clamp(
              x * (1 - DOUBLE_TAP_SCALE),
              -limitX(DOUBLE_TAP_SCALE),
              limitX(DOUBLE_TAP_SCALE),
            ),
          ),
        );
        ty.set(
          withTiming(
            clamp(
              y * (1 - DOUBLE_TAP_SCALE),
              -limitY(DOUBLE_TAP_SCALE),
              limitY(DOUBLE_TAP_SCALE),
            ),
          ),
        );
      });

    return Gesture.Race(doubleTap, Gesture.Simultaneous(pinch, pan));
  }, [
    width,
    height,
    scale,
    tx,
    ty,
    startScale,
    startTx,
    startTy,
    startFocalX,
    startFocalY,
  ]);

  const imageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.get() },
      { translateY: ty.get() },
      { scale: scale.get() },
    ],
  }));

  return (
    // Gestures inside a Modal need a root of their own on Android: the Modal is
    // a separate native window, outside the app's gesture root.
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#000' }}>
      <GestureDetector gesture={gestures}>
        <Animated.View style={{ flex: 1 }} accessibilityViewIsModal>
          <Animated.Image
            source={{ uri }}
            resizeMode="contain"
            style={[{ width, height }, imageStyle]}
          />
        </Animated.View>
      </GestureDetector>
      <View
        pointerEvents="box-none"
        style={{ position: 'absolute', top: insets.top + 8, right: 16 }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('photo.close')}
          onPress={onClose}
          className="size-11 items-center justify-center rounded-full bg-black/60 active:bg-black/80"
        >
          <X className="size-6 text-white" />
        </Pressable>
      </View>
    </GestureHandlerRootView>
  );
}

/**
 * A photograph opened in the app, full screen over everything. Open it by giving it a
 * `uri`; close it by calling `onClose`, which should set the `uri` back to `null`.
 * Works for a file on the phone or an address on the internet.
 */
export function PhotoViewer({ uri, onClose }: PhotoViewerProps) {
  // Keep the last photograph while the viewer fades out, so it doesn't blank, and
  // start each opening afresh at 1x.
  const [shown, setShown] = React.useState(uri);
  const [previous, setPrevious] = React.useState(uri);
  const [opening, setOpening] = React.useState(0);
  if (uri !== previous) {
    setPrevious(uri);
    if (uri !== null) {
      setShown(uri);
      setOpening(opening + 1);
    }
  }

  return (
    <RNModal
      visible={uri !== null}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {shown !== null ? (
        <ViewerBody key={opening} uri={shown} onClose={onClose} />
      ) : null}
      <ToastHost />
    </RNModal>
  );
}
