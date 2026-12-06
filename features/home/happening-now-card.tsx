import {
  Badge,
  CardError,
  CardNote,
  CardRow,
  CardSkeleton,
  ListCard,
  Tile,
} from '@/features/home/overview-ui';
import { useHomeLive } from '@/features/home/use-home-reports';
import type { HomeLiveItem, NamedRef } from '@/shared/api/types';
import { Text } from '@/shared/components/ui/text';
import { format, useT } from '@/shared/i18n';
import { useClockTime } from '@/shared/lib/use-clock-format';
import { ClipboardCheck, ClipboardList, Clock } from 'lucide-react-native';
import { View } from 'react-native';

/**
 * Happening now (owners only): at most five runs and attendance sessions at the
 * heading's outlet, those open first, then today's still to open.
 */
export function HappeningNowCard({ outlet }: { outlet: NamedRef | undefined }) {
  const t = useT();
  const clockTime = useClockTime();
  const live = useHomeLive(outlet?.id);
  const title = t('home.live.title');

  if (live.isPending) return <CardSkeleton rows={3} />;
  if (!live.data) {
    return (
      <CardError
        title={title}
        retrying={live.isRefetching}
        onRetry={() => void live.refetch()}
      />
    );
  }

  function renderItem(item: HomeLiveItem, index: number) {
    const open = item.state === 'open';
    const session = item.kind === 'attendance';
    const name = session
      ? format(t('home.live.session'), { name: item.name })
      : item.name;
    const when = open
      ? format(t('home.live.closes'), { time: clockTime(item.window_close) })
      : session
        ? format(t('home.live.to-mark'), { n: String(item.total) })
        : format(t('home.live.opens'), { time: clockTime(item.window_open) });
    const share = item.total > 0 ? item.done / item.total : 0;
    return (
      <CardRow
        key={`${item.kind}-${item.id}`}
        first={index === 0}
        className="min-h-[60px]"
      >
        <Tile
          icon={open ? (session ? ClipboardCheck : ClipboardList) : Clock}
        />
        <View className="min-w-0 flex-1">
          <Text className="font-sans-semibold text-[15px] leading-snug">
            {name}
          </Text>
          <Text className="text-muted-foreground mt-px text-[12px]">
            {`${item.outlet.name} · ${when}`}
          </Text>
        </View>
        {open ? (
          <View className="w-[76px] items-end">
            <Text className="font-sans-semibold text-[13px]">
              {format(t('home.progress'), {
                n: String(item.done),
                total: String(item.total),
              })}
            </Text>
            <View className="bg-muted mt-1.5 h-1.5 w-full overflow-hidden rounded-full">
              <View
                className="bg-foreground h-full rounded-full"
                style={{ width: `${Math.round(share * 100)}%` }}
              />
            </View>
          </View>
        ) : (
          <Badge tone="mut">{t('home.upcoming')}</Badge>
        )}
      </CardRow>
    );
  }

  return (
    <ListCard label={title}>
      {live.data.items.length === 0 ? (
        <CardNote>{t('home.live.none')}</CardNote>
      ) : (
        live.data.items.map(renderItem)
      )}
    </ListCard>
  );
}
