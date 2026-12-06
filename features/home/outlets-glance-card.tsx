import { orDash, pct } from '@/features/home/home-format';
import { CardError, CardSkeleton, ListCard } from '@/features/home/overview-ui';
import {
  useHomeAttendance,
  useHomeChecklists,
  useHomeSpotChecks,
} from '@/features/home/use-home-reports';
import type { DaySpan, MeResponse } from '@/shared/api/types';
import { Text } from '@/shared/components/ui/text';
import { format, useT } from '@/shared/i18n';
import { cn } from '@/shared/lib/utils';
import { ScrollView, View } from 'react-native';

/** Each row is this tall; with more than two outlets the card shows 2.5 rows, then scrolls. */
const ROW_HEIGHT = 88;

/**
 * Outlets at a glance: every live outlet, with its checklist and spot-check
 * counts and its attendance %, for the switch's period. "Off" where a module is
 * off at that outlet, "—" where there was nothing to count.
 */
export function OutletsGlanceCard({
  me,
  span,
}: {
  me: MeResponse;
  span: DaySpan;
}) {
  const t = useT();
  const spotsOn = me.modules.spot_check_outlets.length > 0;
  const attendanceOn = me.modules.attendance_outlets.length > 0;
  const checklists = useHomeChecklists(span);
  const spots = useHomeSpotChecks(span, spotsOn);
  const attendance = useHomeAttendance(span, undefined, attendanceOn);
  const queries = [
    checklists,
    ...(spotsOn ? [spots] : []),
    ...(attendanceOn ? [attendance] : []),
  ];
  const title = t('home.glance.title');

  if (queries.some((query) => query.isPending)) return <CardSkeleton />;
  const failed = queries.filter((query) => query.isError && !query.data);
  if (failed.length > 0 || !checklists.data) {
    return (
      <CardError
        title={title}
        retrying={failed.some((query) => query.isRefetching)}
        onRetry={() => failed.forEach((query) => void query.refetch())}
      />
    );
  }

  const of = (n: number, total: number) =>
    orDash(
      total,
      format(t('home.progress'), { n: String(n), total: String(total) }),
    );
  const off = t('home.glance.off');
  const rows = checklists.data.outlets.map(({ outlet, passed, completed }) => {
    const spot = spots.data?.outlets.find((row) => row.outlet.id === outlet.id);
    const present = attendance.data?.outlets.find(
      (row) => row.outlet.id === outlet.id,
    );
    return {
      outlet,
      checklists: of(passed, completed),
      spots: spotsOn && spot?.enabled ? of(spot.passed, spot.completed) : off,
      present: attendanceOn && present?.enabled ? pct(present.rate) : off,
    };
  });

  const columns = [
    ['checklists', t('home.mod.checklists')],
    ['spots', t('home.mod.spot-checks')],
    ['present', t('home.glance.present')],
  ] as const;

  return (
    <ListCard label={title}>
      <ScrollView
        nestedScrollEnabled
        style={rows.length > 2 ? { maxHeight: ROW_HEIGHT * 2.5 } : undefined}
      >
        {rows.map((row) => (
          <View
            key={row.outlet.id}
            className="border-border border-t px-4 py-2"
            style={{ minHeight: ROW_HEIGHT }}
          >
            <Text className="font-sans-semibold text-center text-[16px] leading-5">
              {row.outlet.name}
            </Text>
            <View className="mt-2 flex-row gap-2">
              {columns.map(([key, label]) => (
                <View key={key} className="min-w-0 flex-1 items-center">
                  <Text
                    numberOfLines={1}
                    className="text-muted-foreground font-sans-semibold text-center text-[12px]"
                  >
                    {label}
                  </Text>
                  <Text
                    className={cn(
                      'font-sans-bold mt-0.5 text-center text-[18px]',
                      row[key] === off && 'text-muted-foreground',
                    )}
                  >
                    {row[key]}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </ListCard>
  );
}
