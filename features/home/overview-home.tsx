import { useMe } from '@/features/auth/use-me';
import { AttendanceCard } from '@/features/home/attendance-card';
import { ChecklistsCard } from '@/features/home/checklists-card';
import { FilterChip } from '@/features/home/filter-chip';
import { InventoryCard } from '@/features/home/inventory-card';
import { NeedsAttentionCard } from '@/features/home/needs-attention-card';
import { GoingWellCard } from '@/features/home/going-well-card';
import { HappeningNowCard } from '@/features/home/happening-now-card';
import { HomeScrollProvider } from '@/features/home/home-scroll';
import { useHomeNotice } from '@/features/home/home-notice';
import { OutletsGlanceCard } from '@/features/home/outlets-glance-card';
import {
  periodSpan,
  PERIODS,
  spanLabel,
  type Period,
} from '@/features/home/home-period';
import { CardError } from '@/features/home/overview-ui';
import { liveRuns, RunGroups } from '@/features/home/run-groups';
import { SpotChecksCard } from '@/features/home/spot-checks-card';
import { homeKeys } from '@/features/home/use-home-reports';
import { useRuns } from '@/features/home/use-runs';
import { issueKeys } from '@/features/issues/issue-keys';
import { useOutlets } from '@/features/outlets/use-outlets';
import { TabScreen } from '@/features/shell/tab-screen';
import type { NamedRef } from '@/shared/api/types';
import { AutoDismissBanner } from '@/shared/components/auto-dismiss-banner';
import { OptionList } from '@/shared/components/option-list';
import { SegmentedControl } from '@/shared/components/segmented-control';
import { BottomSheet } from '@/shared/components/ui/bottom-sheet';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { ROLE } from '@/shared/constants/roles';
import { useT, type MessageKey } from '@/shared/i18n';
import { useNow } from '@/shared/lib/use-now';
import { useLanguageStore } from '@/shared/stores/language-store';
import { useQueryClient } from '@tanstack/react-query';
import { Clock } from 'lucide-react-native';
import * as React from 'react';
import { ScrollView, View } from 'react-native';

const ALL = '';

const PERIOD_LABEL: Record<Period, MessageKey> = {
  today: 'home.ov.today',
  last7: 'home.ov.7-days',
  last30: 'home.ov.30-days',
};

/** The switch sticks once it has scrolled this far past its own top. */
const STICK_AFTER = 10;

/**
 * The owner and admin Home (FEATURE_home-dashboards.md): a business overview
 * under a pinned Overview heading. The heading's outlet filter narrows only Going
 * well and Happening now (an admin's own runs, in its place); the time switch,
 * which sticks under the heading once scrolled past, sets the period of Going
 * well and every card below it.
 */
export function OverviewHome() {
  const { data: me } = useMe();
  const t = useT();
  const language = useLanguageStore((state) => state.language);
  const now = useNow();
  const queryClient = useQueryClient();
  const outletsQuery = useOutlets();
  const notice = useHomeNotice((state) => state.notice);
  const clearNotice = useHomeNotice((state) => state.clearNotice);

  const isOwner = me?.user.tenant_role === ROLE.OWNER;
  // An owner is never on a checklist: only an admin has runs of their own.
  const runsQuery = useRuns(me !== undefined && !isOwner);

  const [picked, setPicked] = React.useState<number>();
  const [period, setPeriod] = React.useState<Period>('last7');
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [switchY, setSwitchY] = React.useState<number>();
  // Shared with the cards, so closing one's details keeps the page where it was.
  const scrollRef = React.useRef<ScrollView>(null);
  const scrollY = React.useRef(0);
  const homeScroll = React.useMemo(() => ({ scrollRef, y: scrollY }), []);
  const [stuck, setStuck] = React.useState(false);

  const outlets: NamedRef[] = React.useMemo(
    () =>
      (outletsQuery.data ?? [])
        .filter((outlet) => !outlet.is_archived)
        .map((outlet) => ({ id: outlet.id, name: outlet.name }))
        .sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id),
    [outletsQuery.data],
  );
  // The Inventory card's outlets: in the order the business made them, as the
  // inventory screens list them.
  const inventoryOutlets = React.useMemo(
    () => [...outlets].sort((a, b) => a.id - b.id),
    [outlets],
  );
  // One outlet: no filter. An outlet archived since it was picked drops out.
  const multiOutlet = outlets.length > 1;
  const outlet = multiOutlet
    ? outlets.find((candidate) => candidate.id === picked)
    : undefined;

  const day = periodSpan(period, now);
  const span = React.useMemo(
    () => ({ from: day.from, to: day.to }),
    [day.from, day.to],
  );

  if (!me) return null;

  const myRuns = isOwner
    ? []
    : liveRuns(runsQuery.data, now).filter(
        (run) => !outlet || run.outlet_name === outlet.name,
      );

  const refresh = () =>
    Promise.all([
      queryClient.refetchQueries({ queryKey: homeKeys.all, type: 'active' }),
      queryClient.refetchQueries({ queryKey: issueKeys.home, type: 'active' }),
      queryClient.refetchQueries({
        queryKey: ['inventory'],
        type: 'active',
      }),
      outletsQuery.refetch(),
      isOwner ? undefined : runsQuery.refetch(),
    ]);

  const periodSwitch = (
    <SegmentedControl
      label={t('home.ov.period')}
      value={period}
      options={PERIODS.map((value) => ({
        value,
        label: t(PERIOD_LABEL[value]),
      }))}
      onChange={setPeriod}
    />
  );

  const accessory = stuck ? (
    <View className="bg-muted flex-row items-center gap-1.5 rounded-full px-3.5 py-2">
      <Clock className="text-muted-foreground size-3.5" />
      <Text className="text-muted-foreground font-sans-semibold text-[13px]">
        {spanLabel(span, language)}
      </Text>
    </View>
  ) : multiOutlet ? (
    <FilterChip
      label={t('home.all-outlets')}
      value={outlet?.name}
      clearLabel={t('home.clear-filter')}
      onOpen={() => setSheetOpen(true)}
      onClear={() => setPicked(undefined)}
    />
  ) : null;

  return (
    <HomeScrollProvider value={homeScroll}>
      <TabScreen
        title={t('home.ov.title')}
        pinTitle
        titleAccessory={accessory}
        onRefresh={refresh}
        scrollRef={scrollRef}
        onScrollY={(y) => {
          scrollY.current = y;
          const next = switchY !== undefined && y > switchY + STICK_AFTER;
          if (next !== stuck) setStuck(next);
        }}
        overlay={
          stuck ? <View className="px-4 py-2">{periodSwitch}</View> : null
        }
      >
        {notice ? (
          <View className="mx-4 mb-3">
            <AutoDismissBanner
              tone="notice"
              message={notice}
              onDismiss={clearNotice}
            />
          </View>
        ) : null}

        <GoingWellCard me={me} outlet={outlet} span={span} />

        {isOwner ? (
          <HappeningNowCard outlet={outlet} />
        ) : runsQuery.isError && !runsQuery.data ? (
          <CardError
            title={t('home.ov.my-runs')}
            onRetry={() => void runsQuery.refetch()}
            retrying={runsQuery.isRefetching}
          />
        ) : myRuns.length > 0 ? (
          <View className="pt-3.5">
            <RunGroups runs={myRuns} now={now} showNothingOpen={false} />
          </View>
        ) : null}

        <View
          onLayout={(event) => setSwitchY(event.nativeEvent.layout.y)}
          className="px-4 pt-[18px]"
        >
          <View style={{ opacity: stuck ? 0 : 1 }}>{periodSwitch}</View>
        </View>

        {/* Every card from here covers every outlet, for the switch's period. */}
        {multiOutlet ? <OutletsGlanceCard me={me} span={span} /> : null}
        <ChecklistsCard span={span} />
        {me.modules.spot_check_outlets.length > 0 ? (
          <SpotChecksCard span={span} />
        ) : null}
        {me.modules.attendance_outlets.length > 0 ? (
          <AttendanceCard span={span} />
        ) : null}
        {me.modules.inventory ? (
          <InventoryCard outlets={inventoryOutlets} span={span} />
        ) : null}
        <NeedsAttentionCard />

        <BottomSheet
          visible={sheetOpen}
          title={t('home.outlet-sheet')}
          onDismiss={() => setSheetOpen(false)}
          footer={
            <Button variant="outline" onPress={() => setSheetOpen(false)}>
              <Text>{t('admin.cancel')}</Text>
            </Button>
          }
        >
          <OptionList
            value={outlet ? String(outlet.id) : ALL}
            options={[
              { value: ALL, label: t('home.all-outlets') },
              ...outlets.map((option) => ({
                value: String(option.id),
                label: option.name,
              })),
            ]}
            onChange={(value) => {
              setPicked(value === ALL ? undefined : Number(value));
              setSheetOpen(false);
            }}
          />
        </BottomSheet>
      </TabScreen>
    </HomeScrollProvider>
  );
}
