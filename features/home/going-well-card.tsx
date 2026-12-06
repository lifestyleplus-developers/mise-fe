import { pct } from '@/features/home/home-format';
import {
  CardError,
  CardRow,
  CardSkeleton,
  ListCard,
  Tile,
} from '@/features/home/overview-ui';
import {
  useHomeAttendance,
  useHomeChecklists,
  useHomeSpotChecks,
  useInStock,
} from '@/features/home/use-home-reports';
import { ApiError } from '@/shared/api/client';
import type {
  DaySpan,
  HomeChecklists,
  MeResponse,
  NamedRef,
} from '@/shared/api/types';
import { Text } from '@/shared/components/ui/text';
import { format, useT } from '@/shared/i18n';
import {
  ClipboardCheck,
  ClipboardList,
  Package,
  ScanSearch,
} from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';

type Line = {
  key: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  text: string;
};

/** The checklist that passed best: the highest share, then the most runs. */
function bestChecklist(data: HomeChecklists) {
  const tally = new Map<number, { name: string; ok: number; n: number }>();
  for (const row of data.by_day) {
    const entry = tally.get(row.checklist.id) ?? {
      name: row.checklist.name,
      ok: 0,
      n: 0,
    };
    entry.ok += row.passed;
    entry.n += row.passed + row.failed;
    tally.set(row.checklist.id, entry);
  }
  return [...tally.values()]
    .filter((entry) => entry.n > 0)
    .sort((a, b) => b.ok / b.n - a.ok / a.n || b.n - a.n)[0];
}

/**
 * Going well: one line per module, for the heading's outlet and the switch's
 * period. A line shows only where its module is on and has something to count;
 * with no lines the card is not shown.
 */
export function GoingWellCard({
  me,
  outlet,
  span,
}: {
  me: MeResponse;
  outlet: NamedRef | undefined;
  span: DaySpan;
}) {
  const t = useT();
  const on = (outlets: number[]) =>
    outlet ? outlets.includes(outlet.id) : outlets.length > 0;
  const spotOn = on(me.modules.spot_check_outlets);
  const attendanceOn = on(me.modules.attendance_outlets);
  const inventoryOn = me.modules.inventory;

  const checklists = useHomeChecklists(span, outlet?.id);
  const spots = useHomeSpotChecks(span, spotOn);
  const attendance = useHomeAttendance(span, outlet?.id, attendanceOn);
  const stock = useInStock(outlet?.id, inventoryOn);
  // Attendance switched off at this outlet a moment ago (the identity not yet
  // refetched) is a 404: that line drops out rather than the card failing.
  const attendanceGone =
    attendance.error instanceof ApiError && attendance.error.status === 404;
  const queries = [
    checklists,
    ...(spotOn ? [spots] : []),
    ...(attendanceOn && !attendanceGone ? [attendance] : []),
    ...(inventoryOn ? [stock] : []),
  ];

  const title = t('home.gw.title');
  if (queries.some((query) => query.isPending)) {
    return <CardSkeleton rows={3} />;
  }
  const failed = queries.filter((query) => query.isError && !query.data);
  if (failed.length > 0) {
    return (
      <CardError
        title={title}
        retrying={failed.some((query) => query.isRefetching)}
        onRetry={() => failed.forEach((query) => void query.refetch())}
      />
    );
  }

  const lines: Line[] = [];
  const runs = checklists.data;
  if (runs && runs.completed > 0) {
    const best = bestChecklist(runs);
    const passed = format(t('home.gw.runs'), {
      n: String(runs.passed),
      total: String(runs.completed),
    });
    lines.push({
      key: 'checklists',
      icon: ClipboardList,
      label: t('home.mod.checklists'),
      text: best
        ? format(t('home.gw.best'), {
            line: passed,
            name: best.name,
            n: String(best.ok),
            total: String(best.n),
          })
        : passed,
    });
  }
  if (spotOn && spots.data) {
    const row = outlet
      ? spots.data.outlets.find((entry) => entry.outlet.id === outlet.id)
      : spots.data;
    if (row && row.completed > 0) {
      lines.push({
        key: 'spot-checks',
        icon: ScanSearch,
        label: t('home.mod.spot-checks'),
        text: format(t('home.gw.spot'), {
          n: String(row.passed),
          total: String(row.completed),
        }),
      });
    }
  }
  if (attendanceOn && attendance.data) {
    const { present, absent, not_marked, rate } = attendance.data;
    const counted = present + absent + not_marked;
    if (counted > 0) {
      lines.push({
        key: 'attendance',
        icon: ClipboardCheck,
        label: t('home.mod.attendance'),
        text: format(t('home.gw.attendance'), {
          n: String(present),
          total: String(counted),
          pct: pct(rate),
        }),
      });
    }
  }
  if (inventoryOn && stock.data && stock.data.total > 0) {
    lines.push({
      key: 'inventory',
      icon: Package,
      label: t('home.mod.inventory'),
      text: format(t(outlet ? 'home.gw.stock-at' : 'home.gw.stock-all'), {
        n: String(stock.data.in_stock),
        total: String(stock.data.total),
        outlet: outlet?.name ?? '',
      }),
    });
  }

  if (lines.length === 0) return null;

  return (
    <ListCard label={title}>
      {lines.map((line, index) => (
        <CardRow key={line.key} first={index === 0}>
          <Tile icon={line.icon} tone="ok" />
          <View className="min-w-0 flex-1">
            <Text className="text-muted-foreground font-sans-semibold text-[12px]">
              {line.label}
            </Text>
            <Text className="font-sans-medium mt-0.5 text-[14px] leading-snug">
              {line.text}
            </Text>
          </View>
        </CardRow>
      ))}
    </ListCard>
  );
}
