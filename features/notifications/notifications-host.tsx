import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { useRouter, type Href } from 'expo-router';
import * as React from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AutoDismissBanner } from '@/shared/components/auto-dismiss-banner';
import { useT } from '@/shared/i18n';
import { Bell } from 'lucide-react-native';

import { onTapOffered, takeTap } from './pending-tap';
import {
  askOnFirstOpen,
  isAllowed,
  onDevicePushToken,
  pushSupported,
  registerPushToken,
} from './register';
import { changesAccess, targetFromPush, type PushData } from './targets';

const ME = ['auth', 'me'] as const;

type Shown = { id: string; title: string; body: string; target: Href | null };

/**
 * The signed-in half of notifications (NTF-01): registers this phone's token
 * once the first-open question is answered, opens a tapped push, and shows one in the app while
 * it is open. Mounted only once `me` has loaded, so a person is always signed in.
 */
export function NotificationsHost({ userId }: { userId: number }) {
  const t = useT();
  const router = useRouter();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const [shown, setShown] = React.useState<Shown | null>(null);

  // Register the token for whoever is signed in. The question itself is asked
  // when the app first opens; wait for it, so a yes given just now counts.
  React.useEffect(() => {
    let cancelled = false;
    void askOnFirstOpen()
      .then(isAllowed)
      .then((allowed) => {
        if (!cancelled && allowed) void registerPushToken();
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Expo can hand out a new token; the platform must hear of it. Only a new
  // one: iOS fires this on every fetch, so re-sending each time loops.
  React.useEffect(() => {
    if (!pushSupported) return;
    const subscription = Notifications.addPushTokenListener(onDevicePushToken);
    return () => subscription.remove();
  }, []);

  // A tap, whether it came before sign-in or now.
  React.useEffect(() => {
    const open = () => {
      const tap = takeTap();
      if (!tap) return;
      if (!tap.refreshMe) {
        router.navigate(tap.target);
        return;
      }
      // A new role: the screen it opens needs the fresh `me`. Opened anyway if
      // the fetch fails, as it would have been before.
      void queryClient
        .refetchQueries({ queryKey: ME })
        .finally(() => router.navigate(tap.target));
    };
    open();
    return onTapOffered(open);
  }, [router, queryClient]);

  // A push that arrives while the app is open.
  React.useEffect(() => {
    const subscription = Notifications.addNotificationReceivedListener(
      (notification) => {
        const { title, body, data } = notification.request.content;
        if (changesAccess(data as PushData)) {
          void queryClient.invalidateQueries({ queryKey: ME });
        }
        setShown({
          id: notification.request.identifier,
          title: title ?? '',
          body: body ?? '',
          target: targetFromPush(data as PushData),
        });
      },
    );
    return () => subscription.remove();
  }, [queryClient]);

  if (!shown) return null;
  return (
    <View
      pointerEvents="box-none"
      style={{ top: insets.top + 8 }}
      className="absolute inset-x-4 z-50"
    >
      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('ntf.open')}
        onPress={() => {
          const target = shown.target;
          setShown(null);
          if (target) router.navigate(target);
        }}
      >
        <AutoDismissBanner
          tone="notice"
          icon={Bell}
          message={shown.title}
          detail={shown.body}
          resetKey={shown.id}
          onDismiss={() => setShown(null)}
        />
      </Pressable>
    </View>
  );
}
