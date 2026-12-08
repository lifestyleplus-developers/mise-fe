import { whenLabel } from '@/features/home/home-format';
import {
  Badge,
  Badges,
  CardError,
  CardLabel,
  CardNote,
  CardRow,
  CardSkeleton,
  FoldToggle,
  ModuleCard,
  SplitBar,
  Stat,
  Stats,
} from '@/features/home/overview-ui';
import { useFold } from '@/features/home/home-scroll';
import { useHomeSpotChecks } from '@/features/home/use-home-reports';
import { spotCheckResultsHref } from '@/features/spot-checks/links';
import type { DaySpan, HomeLatestFailure } from '@/shared/api/types';
import { Text } from '@/shared/components/ui/text';
import { format, useT } from '@/shared/i18n';
import { cn } from '@/shared/lib/utils';
import { useNow } from '@/shared/lib/use-now';
import { useLanguageStore } from '@/shared/stores/language-store';
import { useRouter } from 'expo-router';
import { ChevronRight, ImageOff, ScanSearch } from 'lucide-react-native';
import * as React from 'react';
import { Image, Pressable, View } from 'react-native';

/**
 * The run's first photo. A link kept from an earlier visit can have expired, and a
 * purged photo has none: both show a stand-in.
 */
function Thumbnail({ uri }: { uri: string | null }) {
  const [broken, setBroken] = React.useState(false);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="border-border bg-muted size-16 shrink-0 items-center justify-center overflow-hidden rounded-[14px] border"
    >
      {uri && !broken ? (
        <Image
          source={{ uri }}
          className="size-full"
          resizeMode="cover"
          onError={() => setBroken(true)}
        />
      ) : (
        <ImageOff className="text-muted-foreground size-[22px]" />
      )}
    </View>
  );
}

/**
 * The Spot checks card: finished spot checks at every outlet with spot checks on,
 * each counted by its final verdict. Its fold holds the statements that failed
 * most and the three latest failures; a failure opens that run's results.
 */
export function SpotChecksCard({ span }: { span: DaySpan }) {
  const t = useT();
  const router = useRouter();
  const language = useLanguageStore((state) => state.language);
  const now = useNow();
  const spots = useHomeSpotChecks(span);
  const { open, toggle, onLayout } = useFold();

  const title = t('home.mod.spot-checks');
  if (spots.isPending) return <CardSkeleton rows={3} />;
  if (!spots.data) {
    return (
      <CardError
        title={title}
        retrying={spots.isRefetching}
        onRetry={() => void spots.refetch()}
      />
    );
  }

  const data = spots.data;
  const passedOf = format(t('home.ck.passed-of'), {
    n: String(data.passed),
    total: String(data.completed),
  });
  const nothingFailed =
    data.most_failed.length === 0 && data.latest_failures.length === 0;

  function failure(item: HomeLatestFailure, index: number) {
    const check = item.more
      ? format(t('home.sp.statement-more'), {
          check: item.spot_check.name,
          statement: item.statement,
          n: String(item.more),
        })
      : format(t('home.sp.statement'), {
          check: item.spot_check.name,
          statement: item.statement,
        });
    const proof = item.overridden
      ? t('home.sp.by-manager')
      : item.confidence !== null
        ? format(t('home.sp.ai-sure'), {
            pct: String(Math.round(item.confidence * 100)),
          })
        : null;
    return (
      <Pressable
        key={item.run_id}
        accessibilityRole="button"
        accessibilityHint={t('home.sp.open-results')}
        onPress={() => router.push(spotCheckResultsHref(item.run_id))}
        className={cn(
          'active:bg-accent flex-row items-start gap-3 px-4 py-3',
          index > 0 && 'border-border border-t',
        )}
      >
        <Thumbnail
          key={item.thumbnail_url ?? 'none'}
          uri={item.thumbnail_url}
        />
        <View className="min-w-0 flex-1">
          <View className="flex-row justify-between gap-2">
            <Text className="font-sans-semibold shrink text-[15px] leading-snug">
              {`${item.subject.name} · ${item.outlet.name}`}
            </Text>
            <Text className="text-muted-foreground text-[12px]">
              {whenLabel(item.window_close, now, language, {
                today: t('home.today'),
                yesterday: t('home.yesterday'),
              })}
            </Text>
          </View>
          <Text className="mt-0.5 text-[13px] leading-snug">{check}</Text>
          {proof ? (
            <Text className="text-muted-foreground mt-1 text-[12px] leading-snug">
              {proof}
            </Text>
          ) : null}
          {item.partial ? (
            <View className="mt-1.5">
              <Badge tone="mut">{t('home.sp.partial-tag')}</Badge>
            </View>
          ) : null}
        </View>
        <ChevronRight className="text-muted-foreground size-4 self-center" />
      </Pressable>
    );
  }

  return (
    <ModuleCard icon={ScanSearch} title={title}>
      <Stats>
        <Stat value={String(data.completed)} label={t('home.ck.completed')} />
        <Stat
          value={String(data.passed)}
          label={t('home.ck.passed')}
          tone="ok"
        />
        <Stat
          value={String(data.failed)}
          label={t('home.ck.failed')}
          tone="bad"
        />
      </Stats>
      <View className="gap-3 px-4 pt-3.5">
        <SplitBar good={data.passed} total={data.completed} label={passedOf} />
        <Badges>
          {data.completed > 0 ? <Badge tone="ok">{passedOf}</Badge> : null}
          <Badge tone="warn">
            {format(t('home.sp.need-review'), {
              n: String(data.need_review),
            })}
          </Badge>
          <Badge tone="mut">
            {format(t('home.sp.partial'), { n: String(data.partial) })}
          </Badge>
          <Badge tone="mut">
            {format(t('home.sp.not-done'), { n: String(data.not_done) })}
          </Badge>
        </Badges>
      </View>

      {open ? (
        <View onLayout={onLayout}>
          {nothingFailed ? (
            <View className="pt-2">
              <CardNote>{t('home.sp.none-failed')}</CardNote>
            </View>
          ) : (
            <>
              {data.most_failed.length > 0 ? (
                <>
                  <CardLabel className="px-4 pt-4 pb-1">
                    {t('home.sp.most-failed')}
                  </CardLabel>
                  {data.most_failed.map((row, index) => (
                    <CardRow
                      key={`${row.spot_check.id}-${row.text}`}
                      first={index === 0}
                      className="min-h-14"
                    >
                      <View className="min-w-0 flex-1">
                        <View className="flex-row items-baseline justify-between gap-2">
                          <Text className="font-sans-semibold shrink text-[14px] leading-snug">
                            {row.text}
                          </Text>
                          <Text className="font-sans-bold text-[13px]">
                            {format(t('home.progress'), {
                              n: String(row.failed),
                              total: String(row.checked),
                            })}
                          </Text>
                        </View>
                        <Text className="text-muted-foreground mt-0.5 text-[12px]">
                          {row.spot_check.name}
                        </Text>
                      </View>
                    </CardRow>
                  ))}
                </>
              ) : null}
              {data.latest_failures.length > 0 ? (
                <>
                  <CardLabel className="px-4 pt-4 pb-1">
                    {t('home.sp.latest')}
                  </CardLabel>
                  {data.latest_failures.map(failure)}
                </>
              ) : null}
            </>
          )}
        </View>
      ) : null}
      <FoldToggle
        open={open}
        onPress={toggle}
        label={t(open ? 'home.sp.hide' : 'home.sp.show')}
      />
    </ModuleCard>
  );
}
