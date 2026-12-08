import { MarkingSession } from '@/features/attendance/marking-session';
import { attendanceSessionHref } from '@/features/attendance/links';
import { dayWord, soonestOpening } from '@/features/attendance/next-opening';
import { useAttendanceConfigs } from '@/features/attendance/use-attendance-configs';
import { useAttendanceOutlets } from '@/features/attendance/use-attendance-outlets';
import {
  useOpenSessions,
  useUpcomingSessions,
} from '@/features/attendance/use-attendance-sessions';
import { useMe } from '@/features/auth/use-me';
import { useModulesNotice } from '@/features/shell/modules-notice';
import { PushedScreen } from '@/features/shell/pushed-screen';
import { ApiError } from '@/shared/api/client';
import type { AttendanceConfig, AttendanceSession } from '@/shared/api/types';
import { EmptyState } from '@/shared/components/empty-state';
import { RetryBanner } from '@/shared/components/retry-banner';
import { Skeleton } from '@/shared/components/skeleton';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { canAdminister } from '@/shared/constants/roles';
import { format, useT } from '@/shared/i18n';
import { isoToClock } from '@/shared/lib/time';
import { useFormatClock } from '@/shared/lib/use-clock-format';
import { usePullToRefresh } from '@/shared/lib/use-pull-to-refresh';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  CalendarClock,
  ClipboardCheck,
  SlidersHorizontal,
} from 'lucide-react-native';
import * as React from 'react';
import { Pressable, View } from 'react-native';

/**
 * Marking (ATT-01). Opened on a session (`?session=`, from a notification or from
 * the list here) it is that session's roster. Otherwise it lists the sessions
 * Happening now and the Upcoming ones; with neither it says when the next opens.
 */
export function MarkingScreen() {
  const { session: sessionParam } = useLocalSearchParams<{
    session?: string;
  }>();
  if (sessionParam) {
    const id = Number(sessionParam);
    return <MarkingSession key={id} sessionId={id} />;
  }
  return <SessionsList />;
}

/** The sessions to mark now and those still to open. */
function SessionsList() {
  const t = useT();
  const router = useRouter();
  const { data: me } = useMe();
  const open = useOpenSessions();
  const upcoming = useUpcomingSessions();
  const outlets = useAttendanceOutlets();
  const setModulesNotice = useModulesNotice((state) => state.setNotice);

  const openNow = open.data ?? [];
  const later = upcoming.data ?? [];
  const nothing =
    open.isSuccess &&
    upcoming.isSuccess &&
    openNow.length === 0 &&
    later.length === 0;
  const configs = useAttendanceConfigs(undefined, { enabled: nothing });
  const pull = usePullToRefresh(() => {
    void open.refetch();
    void upcoming.refetch();
    void configs.refetch();
  });

  const moduleOff =
    (open.isError &&
      open.error instanceof ApiError &&
      open.error.status === 404) ||
    (!outlets.isPending &&
      !outlets.isError &&
      outlets.outlets.length === 0 &&
      open.isSuccess);
  React.useEffect(() => {
    if (!moduleOff) return;
    setModulesNotice(
      format(t('modules.attendance-off'), { outlet: me?.business.name ?? '' }),
    );
    router.replace('/modules');
  }, [moduleOff, me?.business.name, router, setModulesNotice, t]);

  const failed = open.isError || upcoming.isError;
  const loading = open.isPending || upcoming.isPending;

  return (
    <PushedScreen
      title={t('modules.marking')}
      eyebrow={t('modules.attendance')}
      backHref="/modules"
      onRefresh={pull.onRefresh}
      refreshing={pull.refreshing}
    >
      {failed ? (
        <RetryBanner
          message={t('common.offline')}
          retryLabel={t('common.retry')}
          onRetry={() => {
            void open.refetch();
            void upcoming.refetch();
          }}
          retrying={open.isRefetching || upcoming.isRefetching}
        />
      ) : null}
      {loading && !failed ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          className="gap-3"
        >
          {[0, 1].map((key) => (
            <View
              key={key}
              className="shadow-card border-border bg-card mx-4 gap-2 rounded-3xl border px-4 py-3"
            >
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3 w-2/3" />
            </View>
          ))}
        </View>
      ) : nothing ? (
        <NothingOpen
          loading={configs.isPending}
          configs={configs.data ?? []}
          admin={me ? canAdminister(me.user.tenant_role) : false}
          outletName={
            outlets.outlets.length === 1
              ? outlets.outlets[0].name
              : (me?.business.name ?? '')
          }
        />
      ) : (
        <View className="gap-5">
          {openNow.length > 0 ? (
            <SessionSection
              label={t('att.happening-now')}
              sessions={openNow}
              upcoming={false}
              onPick={(id) => router.push(attendanceSessionHref(id))}
            />
          ) : null}
          {later.length > 0 ? (
            <SessionSection
              label={t('att.upcoming')}
              sessions={later}
              upcoming
              onPick={(id) => router.push(attendanceSessionHref(id))}
            />
          ) : null}
        </View>
      )}
    </PushedScreen>
  );
}

/**
 * One section of the list. An open session shows when it closes and how far
 * marking has got; an upcoming one is greyed and shows when it opens. Either can
 * be opened: an upcoming one is read-only until its window opens.
 */
function SessionSection({
  label,
  sessions,
  upcoming,
  onPick,
}: {
  label: string;
  sessions: AttendanceSession[];
  upcoming: boolean;
  onPick: (id: number) => void;
}) {
  const t = useT();
  const formatClock = useFormatClock();
  return (
    <View>
      <Text
        accessibilityRole="header"
        className="font-sans-semibold mx-5 mb-2 text-[13px] tracking-wide"
      >
        {label}
      </Text>
      <View className="gap-3">
        {sessions.map((session) => {
          const when = upcoming
            ? format(t('att.opens'), {
                time: formatClock(isoToClock(session.window_open)),
                day: dayWord(new Date(session.window_open), t),
              })
            : format(t('att.closes'), {
                time: formatClock(isoToClock(session.window_close)),
              });
          return (
            <Pressable
              key={session.id}
              accessibilityRole="button"
              onPress={() => onPick(session.id)}
              className={`shadow-card border-border active:bg-accent mx-4 min-h-16 rounded-3xl border px-4 py-3 ${
                upcoming ? 'bg-muted' : 'bg-card'
              }`}
            >
              <Text
                className={`font-sans-semibold text-[16px] leading-snug ${
                  upcoming ? 'text-muted-foreground' : ''
                }`}
              >
                {session.config_name}
              </Text>
              <Text className="text-muted-foreground mt-0.5 text-[13px] leading-snug">
                {`${session.outlet_name} · ${when}`}
              </Text>
              {upcoming ? null : (
                <View className="mt-1 flex-row flex-wrap gap-x-3">
                  <Text className="font-sans-semibold text-[13px]">
                    {format(t('att.n-present'), {
                      n: String(session.counts.present),
                    })}
                  </Text>
                  {session.counts.unmarked > 0 ? (
                    <Text className="text-[13px]">
                      {format(t('att.n-not-marked-yet'), {
                        n: String(session.counts.unmarked),
                      })}
                    </Text>
                  ) : null}
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** No session open: when the next one opens, or that none is set up. */
function NothingOpen({
  loading,
  configs,
  admin,
  outletName,
}: {
  loading: boolean;
  configs: AttendanceConfig[];
  admin: boolean;
  outletName: string;
}) {
  const t = useT();
  const router = useRouter();
  const formatClock = useFormatClock();
  if (loading) return null;

  const next = soonestOpening(configs);
  if (!next) {
    return (
      <EmptyState
        icon={CalendarClock}
        title={format(t('cfg.no-config'), { outlet: outletName })}
        action={
          admin ? (
            <Button
              variant="outline"
              onPress={() => router.push('/attendance/configs')}
            >
              <SlidersHorizontal className="text-foreground size-[18px]" />
              <Text>{t('modules.configs')}</Text>
            </Button>
          ) : undefined
        }
      />
    );
  }

  const day = dayWord(next.opensAt, t);
  return (
    <EmptyState
      icon={ClipboardCheck}
      title={t('att.no-session')}
      body={format(t('att.next-is'), {
        name: next.config.name,
        time: formatClock(
          `${String(next.opensAt.getHours()).padStart(2, '0')}:${String(next.opensAt.getMinutes()).padStart(2, '0')}`,
        ),
        day,
      })}
    />
  );
}
