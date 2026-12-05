import { useJustAdded } from '@/features/assignments/just-added';
import { ManagersPicker } from '@/features/assignments/managers-picker';
import { OutletRow } from '@/features/assignments/outlet-row';
import { useAssignments } from '@/features/assignments/use-assignments';
import { useFirstRunText } from '@/features/assignments/use-first-run-text';
import { useTeams } from '@/features/assignments/use-members';
import { classifyEditorError } from '@/features/checklist-editor/checklist-errors';
import { useChecklist } from '@/features/checklist-editor/use-checklist';
import { useOutlets } from '@/features/outlets/use-outlets';
import { PushedScreen } from '@/features/shell/pushed-screen';
import { RetryBanner } from '@/shared/components/retry-banner';
import { SkeletonRows } from '@/shared/components/skeleton';
import { Banner } from '@/shared/components/ui/banner';
import { BottomSheet } from '@/shared/components/ui/bottom-sheet';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { format, useT } from '@/shared/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Info, Plus } from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';

/**
 * CHK-07: the outlets a checklist runs at. Tapping one opens its team, where
 * it can be stopped. "Add outlet" opens a sheet of the outlets it does not run
 * at; picking one turns the same sheet into its managers list (CHK-07b).
 */
export function ChecklistOutletsScreen() {
  const t = useT();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const checklistId = Number(params.id);

  const checklist = useChecklist(checklistId);
  const assignments = useAssignments(checklistId);
  const outlets = useOutlets();
  const rows = assignments.data ?? [];
  const running = rows.filter((row) => row.is_active);
  const teams = useTeams(running.map((row) => row.id));
  const justAdded = useJustAdded(
    (state) => state.byChecklist[checklistId] ?? NONE,
  );
  const firstRun = useFirstRunText(checklist.data);
  const [sheetOpen, setSheetOpen] = React.useState(false);
  /** The outlet whose managers the sheet shows; null shows the outlet list. */
  const [picked, setPicked] = React.useState<number | null>(null);

  const name = checklist.data?.name ?? '';
  const noTasks =
    checklist.data !== undefined && checklist.data.tasks.length === 0;

  const queryFailure = [checklist, assignments, outlets].find((q) => q.isError);
  const loadFailure =
    queryFailure && !queryFailure.data
      ? classifyEditorError(queryFailure.error)
      : null;
  const locked = loadFailure === 'forbidden';
  const loading =
    !loadFailure &&
    (checklist.isPending || assignments.isPending || outlets.isPending);

  const archivedIds = new Set(
    (outlets.data ?? []).filter((o) => o.is_archived).map((o) => o.id),
  );
  const runningIds = new Set(running.map((row) => row.outlet.id));
  const stoppedIds = new Set(
    rows.filter((row) => !row.is_active).map((row) => row.outlet.id),
  );
  /** Outlets it does not run at, archived ones left out. */
  const addable = (outlets.data ?? []).filter(
    (outlet) => !outlet.is_archived && !runningIds.has(outlet.id),
  );

  function statusOf(assignmentId: number, outletId: number): string {
    if (archivedIds.has(outletId)) return t('out.archived-outlet');
    const managers = (teams.byAssignment[assignmentId] ?? [])
      .filter((member) => member.role === 'CL_ADMIN')
      .map((member) => member.full_name);
    // Added in this app session: say when it starts. Forgotten on restart.
    if (justAdded.includes(outletId) && firstRun) return firstRun;
    return format(t('out.running'), {
      who: managers.length > 0 ? managers.join(', ') : t('out.no-manager'),
    });
  }

  function closeSheet() {
    setSheetOpen(false);
    setPicked(null);
  }

  return (
    <PushedScreen
      title={name}
      eyebrow={t('editor.outlets-title')}
      adminOnly
      backHref="/checklists/admin"
      footer={
        locked || loadFailure || loading ? undefined : (
          <Button
            className="w-full"
            disabled={noTasks || checklist.data?.is_archived === true}
            onPress={() => {
              setPicked(null);
              setSheetOpen(true);
            }}
          >
            <Plus className="text-primary-foreground size-4" />
            <Text>{t('out.add')}</Text>
          </Button>
        )
      }
    >
      <View className="gap-3 pb-3">
        {locked ? <Notice text={t('out.forbidden')} /> : null}
        {loadFailure === 'gone' ? <Notice text={t('sched.gone')} /> : null}
        {loadFailure === 'failed' ? (
          <RetryBanner
            message={t('common.offline')}
            retryLabel={t('common.retry')}
            onRetry={() => {
              void checklist.refetch();
              void assignments.refetch();
              void outlets.refetch();
            }}
          />
        ) : null}
        {noTasks ? (
          <View className="mx-4 gap-2">
            <Banner tone="notice" message={t('out.no-tasks')} icon={Info} />
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              onPress={() =>
                router.push({
                  pathname: '/checklists/[id]/tasks',
                  params: { id: checklistId },
                })
              }
            >
              <Text>{t('out.go-tasks')}</Text>
            </Button>
          </View>
        ) : null}
        {running.length === 0 && !noTasks && !loading && !loadFailure ? (
          <Text className="mx-4 px-1 text-[14px] leading-snug">
            {t('out.hint')}
          </Text>
        ) : null}
      </View>

      {loading ? (
        <SkeletonRows count={4} />
      ) : loadFailure || running.length === 0 ? null : (
        <View className="shadow-card border-border bg-card mx-4 overflow-hidden rounded-3xl border">
          {running.map((row, index) => (
            <OutletRow
              key={row.id}
              first={index === 0}
              name={row.outlet.name}
              status={statusOf(row.id, row.outlet.id)}
              onPress={() =>
                router.push({
                  pathname: '/assignments/[id]/members',
                  params: {
                    id: row.id,
                    checklist: name,
                    outlet: row.outlet.name,
                  },
                })
              }
            />
          ))}
        </View>
      )}

      <BottomSheet
        visible={sheetOpen}
        title={t(picked === null ? 'out.add-sheet' : 'addout.heading')}
        onDismiss={closeSheet}
        footer={
          picked === null ? (
            <Button variant="outline" className="w-full" onPress={closeSheet}>
              <Text>{t('admin.cancel')}</Text>
            </Button>
          ) : undefined
        }
      >
        {picked !== null ? (
          <ManagersPicker
            key={picked}
            checklistId={checklistId}
            outletId={picked}
            onAdded={closeSheet}
            onCancel={() => setPicked(null)}
            cancelLabel={t('common.back')}
          />
        ) : addable.length === 0 ? (
          <Text className="text-muted-foreground px-1 py-4 text-center text-[14px] leading-snug">
            {t('out.add-sheet-empty')}
          </Text>
        ) : (
          <View className="border-border bg-card overflow-hidden rounded-3xl border">
            {addable.map((outlet, index) => (
              <OutletRow
                key={outlet.id}
                first={index === 0}
                name={outlet.name}
                status={t(
                  stoppedIds.has(outlet.id) ? 'out.ran-before' : 'out.new',
                )}
                onPress={() => setPicked(outlet.id)}
              />
            ))}
          </View>
        )}
      </BottomSheet>
    </PushedScreen>
  );
}

const NONE: number[] = [];

function Notice({ text }: { text: string }) {
  return (
    <View className="mx-4" accessibilityLiveRegion="polite">
      <Banner tone="error" message={text} />
    </View>
  );
}
