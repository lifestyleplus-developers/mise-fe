import { useMe } from '@/features/auth/use-me';
import { FilterChip } from '@/features/home/filter-chip';
import { useHomeNotice } from '@/features/home/home-notice';
import {
  liveRuns,
  RunGroups,
  RunGroupsSkeleton,
} from '@/features/home/run-groups';
import { useRuns } from '@/features/home/use-runs';
import { TabScreen } from '@/features/shell/tab-screen';
import { AutoDismissBanner } from '@/shared/components/auto-dismiss-banner';
import { EmptyState } from '@/shared/components/empty-state';
import { OptionList } from '@/shared/components/option-list';
import { RetryBanner } from '@/shared/components/retry-banner';
import { BottomSheet } from '@/shared/components/ui/bottom-sheet';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { useT } from '@/shared/i18n';
import { useNow } from '@/shared/lib/use-now';
import { ClipboardList, SearchX } from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';

const ALL = '';

/**
 * A member's Home: "what needs doing now" (CHK-01, FE Spec §3.2). Their runs in
 * Open now, Overseeing and Upcoming, with the outlet filter at the right of the
 * heading when the runs span more than one outlet.
 */
export function MemberHome() {
  const { data: me } = useMe();
  const t = useT();
  const now = useNow();
  const runsQuery = useRuns();
  const [outlet, setOutlet] = React.useState<string>();
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const notice = useHomeNotice((state) => state.notice);
  const clearNotice = useHomeNotice((state) => state.clearNotice);

  const live = React.useMemo(
    () => liveRuns(runsQuery.data, now),
    [runsQuery.data, now],
  );

  if (!me) return null;

  const hasAssignments =
    me.memberships.cl_imp_assignments.length > 0 ||
    me.memberships.cl_admin_assignments.length > 0;

  const outlets = [...new Set(live.map((run) => run.outlet_name))];
  const filtered = live.filter((run) => !outlet || run.outlet_name === outlet);
  const showOutletChip =
    !runsQuery.isPending &&
    Boolean(runsQuery.data) &&
    hasAssignments &&
    outlets.length > 1;

  let body: React.ReactNode;
  if (runsQuery.isPending && !runsQuery.isError) {
    body = <RunGroupsSkeleton />;
  } else if (!runsQuery.data) {
    // Failed with nothing cached: the banner and Retry are all there is.
    body = null;
  } else if (!hasAssignments) {
    body = (
      <EmptyState
        icon={ClipboardList}
        title={t('home.member-empty')}
        body={t('home.member-empty-body')}
      />
    );
  } else if (outlet && filtered.length === 0) {
    body = (
      <EmptyState
        icon={SearchX}
        title={t('home.no-match')}
        action={
          <Button variant="outline" onPress={() => setOutlet(undefined)}>
            <Text>{t('home.clear-filter')}</Text>
          </Button>
        }
      />
    );
  } else {
    body = <RunGroups runs={filtered} now={now} showNothingOpen />;
  }

  return (
    <TabScreen
      title={t('tab.home')}
      eyebrow={me.business.name}
      onRefresh={() => runsQuery.refetch()}
      titleAccessory={
        showOutletChip ? (
          <FilterChip
            label={t('home.all-outlets')}
            value={outlet}
            clearLabel={t('home.clear-filter')}
            onOpen={() => setSheetOpen(true)}
            onClear={() => setOutlet(undefined)}
          />
        ) : null
      }
    >
      {runsQuery.isError ? (
        <RetryBanner
          message={t('common.offline')}
          retryLabel={t('common.retry')}
          onRetry={() => void runsQuery.refetch()}
          retrying={runsQuery.isRefetching}
        />
      ) : null}

      {notice ? (
        <View className="mx-4 mb-3">
          <AutoDismissBanner
            tone="notice"
            message={notice}
            onDismiss={clearNotice}
          />
        </View>
      ) : null}

      {body}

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
          value={outlet ?? ALL}
          options={[
            { value: ALL, label: t('home.all-outlets') },
            ...outlets.map((name) => ({ value: name, label: name })),
          ]}
          onChange={(value) => {
            setOutlet(value === ALL ? undefined : value);
            setSheetOpen(false);
          }}
        />
      </BottomSheet>
    </TabScreen>
  );
}
