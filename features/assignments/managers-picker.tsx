import {
  classifyAddOutletError,
  type AddOutletFailure,
} from '@/features/assignments/add-outlet-errors';
import type { Schedule } from '@/features/assignments/first-run';
import { useJustAdded } from '@/features/assignments/just-added';
import {
  managerRows,
  managersToSend,
  startingTicks,
  type ManagerRow,
} from '@/features/assignments/manager-choices';
import {
  useAddOutletWithManagers,
  useAssignments,
} from '@/features/assignments/use-assignments';
import { useFirstRunText } from '@/features/assignments/use-first-run-text';
import { RoleBadge } from '@/features/assignments/role-badge';
import { useMembers } from '@/features/assignments/use-members';
import {
  classifyEditorError,
  type EditorFailure,
} from '@/features/checklist-editor/checklist-errors';
import { useChecklist } from '@/features/checklist-editor/use-checklist';
import { useOutlets } from '@/features/outlets/use-outlets';
import { useUsers } from '@/features/users/use-users';
import type { AssignmentMember } from '@/shared/api/types';
import { Avatar } from '@/shared/components/avatar';
import { RetryBanner } from '@/shared/components/retry-banner';
import { SearchField } from '@/shared/components/search-field';
import { SkeletonRows } from '@/shared/components/skeleton';
import { Banner } from '@/shared/components/ui/banner';
import { Button } from '@/shared/components/ui/button';
import { ModalDialog } from '@/shared/components/ui/modal';
import { Text } from '@/shared/components/ui/text';
import { format, useT } from '@/shared/i18n';
import { THEME } from '@/shared/lib/theme';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import { cn } from '@/shared/lib/utils';
import { useAppliedTheme } from '@/shared/stores/theme-store';
import { Check, Info } from 'lucide-react-native';
import * as React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from 'react-native';

type ManagersPickerProps = {
  checklistId: number;
  outletId: number;
  /** Called once the outlet and its managers are saved. */
  onAdded: () => void;
  /** Closes the sheet, or goes back to the outlet list. */
  onCancel: () => void;
  cancelLabel: string;
};

/**
 * CHK-07b, shown inside a half sheet (title "Choose the Checklist Managers"):
 * name the Checklist Managers of an outlet being added, then "Add to Outlet"
 * saves both in one call. An outlet that ran before keeps its team: its
 * managers start ticked, and the ticked list is the final set. Mount it with
 * `key={outletId}` so each outlet starts fresh.
 */
export function ManagersPicker({
  checklistId,
  outletId,
  onAdded,
  onCancel,
  cancelLabel,
}: ManagersPickerProps) {
  const t = useT();
  const checklist = useChecklist(checklistId);
  const assignments = useAssignments(checklistId);
  const outlets = useOutlets();
  const outlet = (outlets.data ?? []).find((o) => o.id === outletId);
  const row = (assignments.data ?? []).find((a) => a.outlet.id === outletId);
  const ranBefore = row !== undefined && !row.is_active;
  const alreadyRunning = row?.is_active === true;
  const members = useMembers(row?.id ?? 0, { enabled: ranBefore });
  const team = React.useMemo(
    () => (ranBefore ? (members.data ?? []) : []),
    [ranBefore, members.data],
  );
  const teamReady = assignments.isSuccess && (!ranBefore || members.isSuccess);

  const add = useAddOutletWithManagers(checklistId);
  const markAdded = useJustAdded((state) => state.mark);
  const [failure, setFailure] = React.useState<AddOutletFailure | null>(null);

  const outletName = outlet?.name ?? row?.outlet.name ?? '';
  const firstRun = useFirstRunText(checklist.data, 'addout.first-run');
  const locked = failure === 'forbidden' || failure === 'gone';

  const queryFailure = [checklist, assignments, outlets, members].find(
    (q) => q.isError,
  );
  const loadFailure =
    queryFailure && !queryFailure.data
      ? classifyEditorError(queryFailure.error)
      : null;

  function save(send: number[], refetchPeople: () => void) {
    setFailure(null);
    add.mutate(
      { outletId, managerIds: send },
      {
        onSuccess: () => {
          markAdded(checklistId, outletId);
          onAdded();
        },
        onError: (error) => {
          const next = classifyAddOutletError(error);
          setFailure(next);
          // Someone changed meanwhile: show the list as it now stands.
          if (next === 'peopleChanged') {
            refetchPeople();
            if (ranBefore) void members.refetch();
          }
        },
      },
    );
  }

  function failureText(kind: AddOutletFailure): string {
    switch (kind) {
      case 'outletUnavailable':
        return format(t('addout.unavailable'), { outlet: outletName });
      case 'peopleChanged':
        return t('addout.people-changed');
      case 'forbidden':
        return t('out.forbidden');
      case 'gone':
        return t('sched.gone');
      default:
        return t('out.save-failed');
    }
  }

  return (
    <ManagersList
      outletName={outletName}
      firstRun={firstRun}
      team={team}
      teamReady={teamReady}
      loading={!loadFailure && (!teamReady || outlets.isPending)}
      loadFailure={loadFailure}
      onRetryLoad={() => {
        void checklist.refetch();
        void assignments.refetch();
        void outlets.refetch();
        if (ranBefore) void members.refetch();
      }}
      notice={
        alreadyRunning
          ? format(t('addout.already'), { outlet: outletName })
          : null
      }
      error={failure ? failureText(failure) : null}
      busy={add.isPending}
      locked={locked}
      canSubmit={!alreadyRunning && outlet !== undefined && !outlet.is_archived}
      onTicksChanged={() => setFailure(null)}
      onSubmit={save}
      onCancel={onCancel}
      cancelLabel={cancelLabel}
    />
  );
}

type PickManagersProps = {
  outletId: number;
  /** The new checklist's schedule, for when its first run is; null while unfinished. */
  schedule: Schedule | null;
  /** Ticked when the sheet opens: the managers already picked for this outlet. */
  initialManagerIds: readonly number[];
  /** "Add to Outlet": the ticked managers, at least one. Nothing is saved. */
  onPicked: (managerIds: number[]) => void;
  onCancel: () => void;
  cancelLabel: string;
};

/**
 * The same managers list, for a checklist that does not exist yet (New
 * checklist): "Add to Outlet" hands the ticked managers back and saves nothing.
 * They are sent with the checklist when it is created. The outlet has never run
 * it, so there is no team to start from. Mount it with `key={outletId}`.
 */
export function PickManagers({
  outletId,
  schedule,
  initialManagerIds,
  onPicked,
  onCancel,
  cancelLabel,
}: PickManagersProps) {
  const t = useT();
  const outlets = useOutlets();
  const outlet = (outlets.data ?? []).find((o) => o.id === outletId);
  const firstRun = useFirstRunText(schedule, 'addout.first-run');
  const loadFailure =
    outlets.isError && !outlets.data
      ? classifyEditorError(outlets.error)
      : null;

  return (
    <ManagersList
      outletName={outlet?.name ?? ''}
      firstRun={firstRun}
      team={NO_TEAM}
      teamReady
      initialTicks={initialManagerIds}
      loading={!loadFailure && outlets.isPending}
      loadFailure={loadFailure}
      onRetryLoad={() => void outlets.refetch()}
      notice={
        outlet?.is_archived
          ? format(t('new.outlet-archived'), { outlet: outlet.name })
          : null
      }
      error={null}
      busy={false}
      locked={false}
      canSubmit={outlet !== undefined && !outlet.is_archived}
      onSubmit={(send) => onPicked(send)}
      onCancel={onCancel}
      cancelLabel={cancelLabel}
    />
  );
}

const NO_TEAM: AssignmentMember[] = [];

type ManagersListProps = {
  /** Authored content: shown as typed. */
  outletName: string;
  /** "First run Tue 6:00 AM", when it can be worked out. */
  firstRun: string | null;
  /** The outlet's people when it ran this checklist before; empty otherwise. */
  team: readonly AssignmentMember[];
  /** The team has arrived, so the ticks can start. */
  teamReady: boolean;
  /** Ticked at the start; the team's managers when not given. */
  initialTicks?: readonly number[];
  loading: boolean;
  loadFailure: EditorFailure | null;
  onRetryLoad: () => void;
  /** Shown above the search, e.g. "This checklist already runs at Kochi." */
  notice: string | null;
  error: string | null;
  /** The save is in flight. */
  busy: boolean;
  /** No further changes can be made here. */
  locked: boolean;
  /** Anything else that keeps "Add to Outlet" off. */
  canSubmit: boolean;
  onTicksChanged?: () => void;
  /** "Add to Outlet" with at least one manager ticked. */
  onSubmit: (managerIds: number[], refetchPeople: () => void) => void;
  onCancel: () => void;
  cancelLabel: string;
};

/**
 * The managers list itself: search, the people to tick, and "Add to Outlet",
 * which stays off until at least one manager is ticked. What the button does
 * is up to the caller.
 */
function ManagersList({
  outletName,
  firstRun,
  team,
  teamReady,
  initialTicks,
  loading,
  loadFailure,
  onRetryLoad,
  notice,
  error,
  busy,
  locked,
  canSubmit,
  onTicksChanged,
  onSubmit,
  onCancel,
  cancelLabel,
}: ManagersListProps) {
  const t = useT();
  const theme = useAppliedTheme();
  const { height } = useWindowDimensions();

  const [search, setSearch] = React.useState('');
  const users = useUsers({
    isActive: true,
    search: useDebouncedValue(search.trim()),
  });

  const [ticked, setTicked] = React.useState<number[] | null>(null);
  // The starting ticks, once the outlet's team has arrived.
  if (teamReady && ticked === null) {
    setTicked(initialTicks ? [...initialTicks] : startingTicks(team));
  }
  const [info, setInfo] = React.useState<ManagerRow | null>(null);

  const people = users.data?.pages.flatMap((page) => page.results) ?? [];
  const rows = managerRows(team, people, search);
  const send = managersToSend(ticked ?? [], team);
  const canAdd = teamReady && send.length > 0 && !busy && !locked && canSubmit;

  function toggle(person: ManagerRow) {
    if (person.kind === 'deactivated') return;
    onTicksChanged?.();
    setTicked((current) => {
      const now = current ?? [];
      return now.includes(person.id)
        ? now.filter((id) => id !== person.id)
        : [...now, person.id];
    });
  }

  function subline(person: ManagerRow, on: boolean): string {
    switch (person.kind) {
      case 'deactivated':
        return t('addout.deactivated');
      case 'manager':
        return t('addout.manager-here');
      case 'teamMember':
        return t(on ? 'addout.member-moves' : 'addout.member-here');
      default:
        return `@${person.username}`;
    }
  }

  return (
    <View className="shrink gap-3">
      <Text className="text-muted-foreground px-1 text-[14px] leading-snug">
        {firstRun ? `${outletName} · ${firstRun}` : outletName}
      </Text>
      {loadFailure === 'gone' ? (
        <Banner tone="error" message={t('sched.gone')} />
      ) : null}
      {loadFailure === 'forbidden' ? (
        <Banner tone="error" message={t('out.forbidden')} />
      ) : null}
      {notice ? <Banner tone="notice" message={notice} /> : null}
      {error ? (
        <View accessibilityLiveRegion="polite">
          <Banner tone="error" message={error} />
        </View>
      ) : null}
      {loadFailure ? null : (
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder={t('people.search')}
          clearLabel={t('people.clear')}
        />
      )}

      {loadFailure === 'failed' ? (
        <RetryBanner
          message={t('common.offline')}
          retryLabel={t('common.retry')}
          onRetry={onRetryLoad}
        />
      ) : loadFailure ? null : loading ? (
        <SkeletonRows count={4} />
      ) : (
        // A half sheet: the list scrolls within half the screen.
        <ScrollView
          style={{ maxHeight: height * 0.45, flexShrink: 1 }}
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={200}
          onScroll={({ nativeEvent: e }) => {
            const nearEnd =
              e.layoutMeasurement.height + e.contentOffset.y >=
              e.contentSize.height - 200;
            if (nearEnd && users.hasNextPage && !users.isFetchingNextPage) {
              void users.fetchNextPage();
            }
          }}
        >
          {users.isError ? (
            <RetryBanner
              message={t('common.offline')}
              retryLabel={t('common.retry')}
              onRetry={() => void users.refetch()}
            />
          ) : null}
          {rows.length === 0 && !users.isPending ? (
            <Text className="text-muted-foreground px-1 py-4 text-center text-[14px]">
              {search.trim()
                ? format(t('people.no-result'), { name: search.trim() })
                : t('people.none')}
            </Text>
          ) : (
            <View className="border-border bg-card overflow-hidden rounded-3xl border">
              {rows.map((person, index) => (
                <ManagerChoice
                  key={person.id}
                  person={person}
                  first={index === 0}
                  checked={
                    person.kind === 'deactivated' ||
                    (ticked ?? []).includes(person.id)
                  }
                  disabled={busy || locked}
                  subline={subline(person, (ticked ?? []).includes(person.id))}
                  onToggle={() => toggle(person)}
                  onInfo={() => setInfo(person)}
                  infoLabel={format(t('addout.info-label'), {
                    name: person.name,
                  })}
                />
              ))}
            </View>
          )}
          {users.isFetchingNextPage || (users.isPending && rows.length > 0) ? (
            <View className="items-center py-3">
              <ActivityIndicator size="small" color={THEME[theme].foreground} />
            </View>
          ) : null}
        </ScrollView>
      )}

      {/* Side by side; on a narrow phone a label wraps onto a second line
          (the buttons grow taller) rather than being cut off. */}
      <View className="mt-1 flex-row gap-2">
        {loadFailure || locked ? null : (
          <Button
            className="h-auto flex-1"
            disabled={!canAdd}
            onPress={() => onSubmit(send, () => void users.refetch())}
          >
            {busy ? (
              <ActivityIndicator
                size="small"
                color={THEME[theme].primaryForeground}
              />
            ) : null}
            <Text className="shrink text-center">{t('addout.add')}</Text>
          </Button>
        )}
        <Button
          variant="outline"
          className="h-auto flex-1"
          disabled={busy}
          onPress={onCancel}
        >
          <Text className="shrink text-center">{cancelLabel}</Text>
        </Button>
      </View>

      <ModalDialog
        visible={info !== null}
        title={t('addout.info-title')}
        message={format(t('addout.info-body'), {
          name: info?.name ?? '',
          outlet: outletName,
        })}
        actionLabel={t('common.ok')}
        onDismiss={() => setInfo(null)}
      />
    </View>
  );
}

type ManagerChoiceProps = {
  person: ManagerRow;
  first: boolean;
  checked: boolean;
  disabled: boolean;
  subline: string;
  onToggle: () => void;
  onInfo: () => void;
  infoLabel: string;
};

/**
 * One person to tick. A deactivated manager is ticked and greyed out and
 * cannot be unticked; only its ⓘ button stays in full colour.
 */
function ManagerChoice({
  person,
  first,
  checked,
  disabled,
  subline,
  onToggle,
  onInfo,
  infoLabel,
}: ManagerChoiceProps) {
  const deactivated = person.kind === 'deactivated';
  const off = disabled || deactivated;
  return (
    <View
      className={cn(
        'flex-row items-center',
        !first && 'border-border border-t',
      )}
    >
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={`${person.name}, ${subline}`}
        accessibilityState={{ checked, disabled: off }}
        disabled={off}
        onPress={onToggle}
        className={cn(
          'min-h-14 flex-1 flex-row items-center gap-3 px-4 py-2',
          !off && 'active:bg-accent',
        )}
      >
        <View
          className={cn(
            'flex-1 flex-row items-center gap-3',
            deactivated && 'opacity-50',
          )}
        >
          <View
            className={cn(
              'size-6 shrink-0 items-center justify-center rounded-lg border-2',
              checked
                ? 'border-primary bg-primary'
                : 'border-input-edge bg-card',
            )}
          >
            {checked ? (
              <Check className="text-primary-foreground size-4" />
            ) : null}
          </View>
          <Avatar name={person.name} />
          <View className="min-w-0 flex-1">
            <View className="flex-row flex-wrap items-center gap-x-2 gap-y-0.5">
              <Text className="font-sans-medium shrink text-[15px] break-words">
                {person.name}
              </Text>
              <RoleBadge role={person.tenantRole} />
            </View>
            <Text className="text-muted-foreground text-[13px]">{subline}</Text>
          </View>
        </View>
      </Pressable>
      {deactivated ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={infoLabel}
          onPress={onInfo}
          hitSlop={8}
          className="active:bg-accent mr-2 size-11 items-center justify-center rounded-full"
        >
          <Info className="text-foreground size-5" />
        </Pressable>
      ) : null}
    </View>
  );
}
