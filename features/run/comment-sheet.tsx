import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Text } from '@/shared/components/ui/text';
import { useT } from '@/shared/i18n';
import * as React from 'react';
import {
  Animated,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ToastHost } from '@/shared/components/toast/toast-host';

/** How far below the screen the card starts before springing up. */
const OFFSCREEN = 600;

type CommentSheetProps = {
  visible: boolean;
  /** The task text as the sheet's title, exactly as authored. */
  title: string;
  /** Any answer already written that failed and now wants a comment. */
  initialValue: string;
  /** Who it is being given by, shown as part of the header. */
  context?: string;
  onClose: () => void;
  onSave: (comment: string) => void;
};

/**
 * The comment sheet (bundle: commentSheet, commentSheetTyping, long, reading).
 * Save is disabled until there is text. The sheet is a Modal so the keyboard
 * can stay with it; it scrolls inside for a three-line Malayalam task.
 */
export function CommentSheet({
  visible,
  title,
  initialValue,
  context,
  onClose,
  onSave,
}: CommentSheetProps) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = React.useState(initialValue);
  const [keyboardHeight] = React.useState(() => new Animated.Value(0));
  const [slide] = React.useState(() => new Animated.Value(OFFSCREEN));

  // The sheet rides up with the keyboard. KeyboardAvoidingView cannot do it on
  // Android: inside a translucent Modal on an edge-to-edge app the window does
  // not resize, so the keyboard covered the whole sheet (TODO B26). The room is
  // added inside the card, not around it: the iOS keyboard has rounded top
  // corners, and whatever sits behind them shows through, so the card's own
  // colour has to run down behind the keyboard instead of the backdrop.
  React.useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (event) => {
      Animated.timing(keyboardHeight, {
        toValue: event.endCoordinates.height,
        duration: event.duration || 250,
        useNativeDriver: false,
      }).start();
    });
    const hideSub = Keyboard.addListener(hideEvent, (event) => {
      Animated.timing(keyboardHeight, {
        toValue: 0,
        duration: event.duration || 250,
        useNativeDriver: false,
      }).start();
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [keyboardHeight]);

  const bottomRoom = React.useMemo(
    () => Animated.add(keyboardHeight, insets.bottom + 8),
    [keyboardHeight, insets.bottom],
  );

  // Slide the card up each time the sheet opens.
  React.useEffect(() => {
    if (!visible) return;
    slide.setValue(OFFSCREEN);
    Animated.spring(slide, {
      toValue: 0,
      useNativeDriver: true,
      bounciness: 0,
    }).start();
  }, [visible, slide]);

  const canSave = draft.trim() !== '';

  return (
    <Modal
      // The key remounts the draft each time the sheet opens for a different
      // task, so the input always starts from `initialValue` without an effect.
      key={`${visible ? 'open' : 'closed'}:${title}:${initialValue}`}
      visible={visible}
      transparent
      // The backdrop fades in place and only the card slides. A native "slide"
      // would carry the backdrop up with it, showing its moving top edge.
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        // The top inset keeps a tall sheet below the status bar.
        style={{
          flex: 1,
          justifyContent: 'flex-end',
          paddingTop: insets.top,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('run.comment-cancel')}
          onPress={onClose}
          style={StyleSheet.absoluteFill}
          className="bg-black/30"
        />
        <Animated.View
          style={{ transform: [{ translateY: slide }], flexShrink: 1 }}
        >
          <View className="bg-background rounded-t-3xl px-4">
            <View className="bg-muted mx-auto mt-2 h-1.5 w-10 rounded-full" />
            {context ? (
              <Text className="text-muted-foreground mt-3 text-[13px]">
                {context}
              </Text>
            ) : null}
            <Text
              variant="h3"
              className="mt-1 text-left text-[20px] leading-snug"
            >
              {title}
            </Text>
            <Input
              className="mt-3"
              multiline
              numberOfLines={3}
              value={draft}
              onChangeText={setDraft}
              placeholder={t('run.comment-placeholder')}
              autoFocus
              accessibilityLabel={t('run.comment-title')}
            />
            <View className="mt-3 flex-row gap-2">
              <Button variant="outline" className="flex-1" onPress={onClose}>
                <Text>{t('run.comment-cancel')}</Text>
              </Button>
              <Button
                className="flex-1"
                disabled={!canSave}
                onPress={() => onSave(draft.trim())}
              >
                <Text>{t('run.comment-save')}</Text>
              </Button>
            </View>
            {/* The card's bottom padding plus the keyboard's height. */}
            <Animated.View style={{ height: bottomRoom }} />
          </View>
        </Animated.View>
      </View>
      <ToastHost />
    </Modal>
  );
}
