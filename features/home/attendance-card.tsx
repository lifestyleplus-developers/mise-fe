import { AttendanceTrend } from '@/features/home/attendance-trend';
import { pct } from '@/features/home/home-format';
import {
  Badge,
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
import { useHomeAttendance } from '@/features/home/use-home-reports';
import type { DaySpan } from '@/shared/api/types';
import { Text } from '@/shared/components/ui/text';
import { format, useT } from '@/shared/i18n';
import { formatDay } from '@/shared/lib/date-range';
import { useLanguageStore } from '@/shared/stores/language-store';
import { ClipboardCheck } from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';

/**
 * The Attendance card: marks of finished sessions at every outlet with attendance
 * on, kept as percentages. Its fold holds the 14-day present % and, for 7 and 30
 * days, the three people who missed most.
 */
export function AttendanceCard({ span }: { span: DaySpan }) {
  const t = useT();
  const language = useLanguageStore((state) => state.language);
  const attendance = useHomeAttendance(span);
  const { open, toggle, onLayout } = useFold();

  const title = t('home.mod.attendance');
  if (attendance.isPending) return <CardSkeleton rows={3} />;
  if (!attendance.data) {
    return (
      <CardError
        title={title}
        retrying={attendance.isRefetching}
        onRetry={() => void attendance.refetch()}
      />
    );
  }

  const data = attendance.data;
  const counted = data.present + data.absent + data.not_marked;
  const oneDay = span.from === span.to;
  const days = data.trend.filter((day) => day.rate !== null);
  const firstDay = days[0];
  const lastDay = days[days.length - 1];
  const change =
    days.length > 1 && firstDay.rate !== null && lastDay.rate !== null
      ? Math.round(lastDay.rate * 100) - Math.round(firstDay.rate * 100)
      : null;

  return (
    <ModuleCard icon={ClipboardCheck} title={title}>
      <Stats>
        <Stat
          value={String(data.present)}
          label={t('home.at.present')}
          tone="ok"
        />
        <Stat
          value={String(data.absent)}
          label={t('home.at.absent')}
          tone="bad"
        />
        <Stat
          value={String(data.not_marked)}
          label={t('home.at.not-marked')}
          tone="warn"
        />
      </Stats>
      <View className="px-4 pt-3.5">
        <SplitBar
          good={data.present}
          total={counted}
          label={format(t('home.at.present-pct'), { pct: pct(data.rate) })}
        />
      </View>

      {open ? (
        <View onLayout={onLayout}>
          <>
            <View className="px-4 pt-4">
              <View className="flex-row items-baseline justify-between">
                <CardLabel>{t('home.at.trend')}</CardLabel>
                {change !== null ? (
                  <Text className="font-sans-semibold text-[12px]">
                    {format(t(change >= 0 ? 'home.at.up' : 'home.at.down'), {
                      n: String(Math.abs(change)),
                    })}
                  </Text>
                ) : null}
              </View>
              {days.length === 0 ? (
                <Text className="py-3 text-[14px] leading-snug">
                  {t('home.at.no-trend')}
                </Text>
              ) : (
                <>
                  <View className="mt-1.5">
                    <AttendanceTrend
                      rates={data.trend.map((day) => day.rate)}
                      label={format(t('home.at.trend-label'), {
                        from: pct(firstDay.rate),
                        to: pct(lastDay.rate),
                      })}
                    />
                  </View>
                  <View className="ml-7 flex-row justify-between">
                    <Text className="text-muted-foreground text-[10px]">
                      {formatDay(data.trend[0].date, language)}
                    </Text>
                    <Text className="text-muted-foreground text-[10px]">
                      {t('home.today')}
                    </Text>
                  </View>
                </>
              )}
            </View>
            {oneDay ? null : (
              <>
                <CardLabel className="px-4 pt-4 pb-1">
                  {t('home.at.most-missed')}
                </CardLabel>
                {data.most_missed.length === 0 ? (
                  <CardNote>{t('home.at.nobody-missed')}</CardNote>
                ) : (
                  data.most_missed.map((row, index) => (
                    <CardRow key={row.staff.id} first={index === 0}>
                      <Text className="font-sans-semibold min-w-0 flex-1 text-[15px]">
                        {row.staff.full_name}
                      </Text>
                      <Badge tone={row.absent > 0 ? 'bad' : 'warn'}>
                        {[
                          row.absent > 0
                            ? format(t('home.at.n-absent'), {
                                n: String(row.absent),
                              })
                            : null,
                          row.not_marked > 0
                            ? format(t('home.at.n-not-marked'), {
                                n: String(row.not_marked),
                              })
                            : null,
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </Badge>
                    </CardRow>
                  ))
                )}
              </>
            )}
          </>
        </View>
      ) : null}
      <FoldToggle
        open={open}
        onPress={toggle}
        label={t(open ? 'home.at.hide' : 'home.at.show')}
      />
    </ModuleCard>
  );
}
