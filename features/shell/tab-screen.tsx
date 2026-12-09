import { usePullToRefresh } from '@/shared/lib/use-pull-to-refresh';
import { useMe } from '@/features/auth/use-me';
import { PendingLine } from '@/features/pending/pending-line';
import { RetryBanner } from '@/shared/components/retry-banner';
import { Text } from '@/shared/components/ui/text';
import { WashBackdrop } from '@/shared/components/wash-backdrop';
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
  /** Beside the title, at its right: Home's outlet filter. */
  titleAccessory?: React.ReactNode;
  /** Under the title row, inside the header, e.g. an open search field. */
  headerExtra?: React.ReactNode;
  /**
   * The title stays at the top while the rest scrolls under it (the owner and
   * admin Home). There is then no eyebrow.
   */
  pinTitle?: boolean;
  /** Laid over the top of the scroll area, under a pinned title. */
  overlay?: React.ReactNode;
  /** How far the content has scrolled, in points. */
  onScrollY?: (y: number) => void;
  /** Lets the screen scroll itself, e.g. to hold a closing card in place. */
  scrollRef?: React.RefObject<ScrollView | null>;
};

/** Frame for every tab root: header, offline banner, pending line, scroll area. */
export function TabScreen({
  title,
  eyebrow,
  children,
  onEndReached,
  onRefresh,
  titleAccessory,
  headerExtra,
  pinTitle = false,
  overlay,
  onScrollY,
  scrollRef,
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
  const [titleHeight, setTitleHeight] = React.useState(0);

  const titleRow = (
    <View className="flex-row items-center justify-between gap-3">
      <Text
        variant="h1"
        className={cn(
          'shrink text-left text-[34px]',
          latin ? 'leading-[1.1]' : 'leading-[1.4]',
        )}
      >
        {title}
      </Text>
      {titleAccessory}
    </View>
  );

  return (
    <SafeAreaView edges={['top']} className="flex-1">
      {pinTitle ? (
        <View
          onLayout={(event) => setTitleHeight(event.nativeEvent.layout.height)}
          className="z-10 min-h-[62px] justify-center px-5 pt-2 pb-2.5"
        >
          <WashBackdrop top={insets.top} />
          {titleRow}
        </View>
      ) : null}
      <View className="flex-1">
        <ScrollView
          ref={scrollRef}
          scrollEventThrottle={pinTitle ? 16 : 100}
          onScroll={
            onEndReached || onScrollY
              ? ({ nativeEvent: e }) => {
                  onScrollY?.(e.contentOffset.y);
                  if (!onEndReached) return;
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
          {pinTitle ? null : (
            <View className="px-5 pt-4 pb-4">
              <Text
                aria-hidden={!eyebrow}
                className="font-sans-semibold mb-1 min-h-5 text-[13px] tracking-wide"
              >
                {eyebrow ?? ''}
              </Text>
              {titleRow}
              {headerExtra}
            </View>
          )}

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
        {overlay ? (
          <View
            className="absolute inset-x-0 top-0"
            style={{
              shadowColor: '#000',
              shadowOpacity: 0.12,
              shadowRadius: 5,
              shadowOffset: { width: 0, height: 4 },
              elevation: 3,
            }}
          >
            {/* Continues the pinned title's wash, from where the title ends. */}
            <WashBackdrop top={insets.top + titleHeight} />
            {overlay}
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}
