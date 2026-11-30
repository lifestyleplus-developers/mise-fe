import { usePullToRefresh } from '@/shared/lib/use-pull-to-refresh';
import { useMe } from '@/features/auth/use-me';
import { PendingLine } from '@/features/pending/pending-line';
import { RetryBanner } from '@/shared/components/retry-banner';
import { Text } from '@/shared/components/ui/text';
import { useT } from '@/shared/i18n';
import { INTERFACE_LANGUAGE } from '@/shared/constants/languages';
import { cn } from '@/shared/lib/utils';
import { useLanguageStore } from '@/shared/stores/language-store';
import * as React from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

type TabScreenProps = {
  title: string;
  /** Small line above the title — the business name, on Home. */
  eyebrow?: string;
  children: React.ReactNode;
  /** Fires once as the user scrolls near the bottom, for paginated lists. */
  onEndReached?: () => void;
  /**
   * The screen's own lists to fetch again on a pull, alongside `/auth/me`
   * (FE Spec §10, "Pull to refresh on every list"; TODO B39).
   */
  onRefresh?: () => Promise<unknown>;
};

/** Frame for every tab root: header, offline banner, pending line, scroll area. */
export function TabScreen({
  title,
  eyebrow,
  children,
  onEndReached,
  onRefresh,
}: TabScreenProps) {
  const t = useT();
  // Indic letters stack below the line; 1.1 clipped Kannada (TODO B11).
  const latin = useLanguageStore(
    (state) => state.language === INTERFACE_LANGUAGE.EN,
  );
  const insets = useSafeAreaInsets();
  const { data, isError, isRefetching, refetch } = useMe();
  const pull = usePullToRefresh(() => Promise.all([refetch(), onRefresh?.()]));

  const unreachable = isError && data !== undefined;

  return (
    <SafeAreaView edges={['top']} className="flex-1">
      <ScrollView
        scrollEventThrottle={100}
        onScroll={
          onEndReached
            ? ({ nativeEvent: e }) => {
                const distance =
                  e.contentSize.height -
                  e.layoutMeasurement.height -
                  e.contentOffset.y;
                if (distance < 400) onEndReached();
              }
            : undefined
        }
        refreshControl={
          <RefreshControl
            refreshing={pull.refreshing}
            onRefresh={pull.onRefresh}
          />
        }
        contentContainerStyle={{ paddingBottom: 128 + insets.bottom }}
      >
        <View className="px-5 pt-4 pb-4">
          <Text
            aria-hidden={!eyebrow}
            className="font-sans-semibold mb-1 min-h-5 text-[13px] tracking-wide"
          >
            {eyebrow ?? ''}
          </Text>
          <Text
            variant="h1"
            className={cn(
              'text-left text-[34px]',
              latin ? 'leading-[1.1]' : 'leading-[1.4]',
            )}
          >
            {title}
          </Text>
        </View>

        {unreachable ? (
          <RetryBanner
            message={t('common.offline')}
            retryLabel={t('common.retry')}
            onRetry={() => void refetch()}
            retrying={isRefetching}
          />
        ) : null}

        <PendingLine />

        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
