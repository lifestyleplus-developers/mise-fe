import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { useT } from '@/shared/i18n';
import { cn } from '@/shared/lib/utils';
import { CircleAlert, Info, TriangleAlert, X } from 'lucide-react-native';
import * as React from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useToastStore, type Toast } from './toast-store';

const INK = {
  error: 'text-destructive-soft-foreground',
  warning: 'text-warning-soft-foreground',
  notice: 'text-foreground',
} as const;

function ToastCard({ toast }: { toast: Toast }) {
  const t = useT();
  const close = useToastStore((state) => state.close);
  const [enter] = React.useState(() => new Animated.Value(0));
  const Icon =
    toast.icon ??
    (toast.tone === 'error'
      ? CircleAlert
      : toast.tone === 'warning'
        ? TriangleAlert
        : Info);

  // Slides in once, then each restart of the countdown is its own timer.
  React.useEffect(() => {
    Animated.timing(enter, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [enter]);

  React.useEffect(() => {
    if (toast.duration === null) return;
    const timer = setTimeout(() => close(toast.id), toast.duration);
    return () => clearTimeout(timer);
  }, [toast.id, toast.duration, toast.version, close]);

  return (
    <Animated.View
      style={{
        opacity: enter,
        transform: [
          {
            translateY: enter.interpolate({
              inputRange: [0, 1],
              outputRange: [-16, 0],
            }),
          },
        ],
      }}
    >
      <Pressable
        disabled={!toast.onPress}
        onPress={() => {
          close(toast.id);
          toast.onPress?.();
        }}
        accessibilityRole={toast.onPress ? 'button' : undefined}
      >
        <View
          accessibilityRole={toast.tone === 'notice' ? 'text' : 'alert'}
          accessibilityLiveRegion="polite"
          className={cn(
            'flex-row items-start gap-2.5 rounded-2xl px-4 py-3 shadow-lg',
            toast.tone === 'error' && 'bg-destructive-soft',
            toast.tone === 'warning' && 'bg-warning-soft',
            toast.tone === 'notice' && 'border-input-edge bg-card border',
          )}
          style={{ elevation: 6 }}
        >
          <Icon className={cn('mt-0.5 size-5 shrink-0', INK[toast.tone])} />
          <View className="min-w-0 flex-1 gap-1">
            <Text
              className={cn(
                'font-sans-medium text-[14px] leading-snug',
                INK[toast.tone],
              )}
            >
              {toast.message}
            </Text>
            {toast.detail ? (
              <Text className={cn('text-[14px] leading-snug', INK[toast.tone])}>
                {toast.detail}
              </Text>
            ) : null}
            {toast.action ? (
              <View className="mt-1 flex-row">
                <Button
                  variant="outline"
                  size="sm"
                  onPress={toast.action.onPress}
                  disabled={toast.action.disabled}
                >
                  <Text>{toast.action.label}</Text>
                </Button>
              </View>
            ) : null}
          </View>
          {toast.closable ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.dismiss')}
              onPress={() => close(toast.id)}
              hitSlop={8}
              className="-mt-1 -mr-2 size-8 shrink-0 items-center justify-center rounded-full active:opacity-60"
            >
              <X className={cn('size-[18px]', INK[toast.tone])} />
            </Pressable>
          ) : null}
        </View>
      </Pressable>
    </Animated.View>
  );
}

/**
 * Draws the toasts. Put one in the app root and one inside every native Modal
 * (a Modal covers the root); only the most recently mounted host draws, so a
 * toast shows once, above whatever is on top.
 */
function ToastHost() {
  const id = React.useId();
  const insets = useSafeAreaInsets();
  const toasts = useToastStore((state) => state.toasts);
  const isTop = useToastStore(
    (state) => state.hosts[state.hosts.length - 1] === id,
  );
  const addHost = useToastStore((state) => state.addHost);
  const removeHost = useToastStore((state) => state.removeHost);

  React.useEffect(() => {
    addHost(id);
    return () => removeHost(id);
  }, [id, addHost, removeHost]);

  if (!isTop || toasts.length === 0) return null;
  return (
    <View
      pointerEvents="box-none"
      style={{ top: insets.top + 8, zIndex: 1000, elevation: 1000 }}
      className="absolute inset-x-4 gap-2"
    >
      {toasts.map((toast) => (
        <ToastCard key={toast.id} toast={toast} />
      ))}
    </View>
  );
}

export { ToastHost };
