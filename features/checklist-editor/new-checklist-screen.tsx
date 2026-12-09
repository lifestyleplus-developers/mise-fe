import type { Schedule } from '@/features/assignments/first-run';
import { PickManagers } from '@/features/assignments/managers-picker';
import { OutletRow } from '@/features/assignments/outlet-row';
import {
  hasDraft,
  useNewChecklist,
  type PickedOutlet,
} from '@/features/checklist-editor/new-checklist';
import {
  ScheduleFields,
  ScheduleSummary,
} from '@/features/checklist-editor/schedule-fields';
import {
  checkForm,
  hasProblems,
  toRequest,
  withValidLastRun,
  type ScheduleForm,
} from '@/features/checklist-editor/schedule-form';
import { useOutlets } from '@/features/outlets/use-outlets';
import { PushedScreen } from '@/features/shell/pushed-screen';
import { DiscardChangesDialog } from '@/shared/components/discard-changes-dialog';
import { RetryBanner } from '@/shared/components/retry-banner';
import { SkeletonRows } from '@/shared/components/skeleton';
import { BottomSheet } from '@/shared/components/ui/bottom-sheet';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { format, useT } from '@/shared/i18n';
import { currentClock } from '@/shared/lib/time';
import { cn } from '@/shared/lib/utils';
import { useNavigation, useRouter } from 'expo-router';
import { ChevronRight, Plus, X } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, View } from 'react-native';

/** The sheet's two stages: the outlets to pick from, then one outlet's managers. */
type Sheet = { stage: 'outlets' } | { stage: 'managers'; outletId: number };

/**
 * CHK-06, for a new checklist: its name and schedule, then the outlets it runs
 * at with their managers (optional). Nothing is saved here: "Next" goes on to
 * the tasks, and "Create checklist" there sends it all at once. Everything is
 * kept in `useNewChecklist`, so going back from the tasks keeps it.
 */
export function NewChecklistScreen() {
  const t = useT();
  const router = useRouter();
  const navigation = useNavigation();

  const form = useNewChecklist((state) => state.form);
  const picked = useNewChecklist((state) => state.outlets);
  const conflict = useNewChecklist((state) => state.conflict);
  const setForm = useNewChecklist((state) => state.setForm);
  const pickOutlet = useNewChecklist((state) => state.pickOutlet);
  const removeOutlet = useNewChecklist((state) => state.removeOutlet);
  const clear = useNewChecklist((state) => state.clear);

  const outlets = useOutlets();
  const [submitted, setSubmitted] = React.useState(false);
  const [sheet, setSheet] = React.useState<Sheet | null>(null);
  const [discardOpen, setDiscardOpen] = React.useState(false);
  const pending = React.useRef<
    Parameters<typeof navigation.dispatch>[0] | null
  >(null);

  // Leaving with anything filled in asks first. The store is read when the
  // screen is left, not when it last drew: after "Create checklist" it is
  // already empty, so the screen goes without asking.
  React.useEffect(
    () =>
      navigation.addListener('beforeRemove', (event) => {
        if (!hasDraft(useNewChecklist.getState())) return;
        event.preventDefault();
        pending.current = event.data.action;
        setDiscardOpen(true);
      }),
    [navigation],
  );

  // A new checklist opens at the current time; the person changes it from there.
  React.useEffect(() => {
    const state = useNewChecklist.getState();
    if (state.form.start === null) {
      state.setForm({ ...state.form, start: currentClock() });
    }
  }, []);

  function discard() {
    const action = pending.current;
    pending.current = null;
    setDiscardOpen(false);
    clear();
    if (action) navigation.dispatch(action);
  }

  function edit(patch: Partial<ScheduleForm>) {
    // From the store as it is now, so two edits in one tick both stay.
    const next = { ...useNewChecklist.getState().form, ...patch };
    // A new first run, interval or frequency can leave the last run off the grid.
    setForm(
      'start' in patch || 'interval' in patch || 'recurrence' in patch
        ? withValidLastRun(next)
        : next,
    );
  }

  function goToTasks() {
    if (hasProblems(checkForm(form))) {
      setSubmitted(true);
      return;
    }
    router.push('/checklists/new-tasks');
  }

  const sound = !hasProblems(checkForm(form));
  const schedule = React.useMemo(() => scheduleOf(form, sound), [form, sound]);

  const live = (outlets.data ?? []).filter((outlet) => !outlet.is_archived);
  const nameOf = (id: number) =>
    (outlets.data ?? []).find((outlet) => outlet.id === id)?.name ?? '';
  const pickedIds = new Set(picked.map((outlet) => outlet.outletId));
  const addable = live.filter((outlet) => !pickedIds.has(outlet.id));
  const editing =
    sheet?.stage === 'managers'
      ? picked.find((outlet) => outlet.outletId === sheet.outletId)
      : undefined;

  function managersText(outlet: PickedOutlet): string {
    const n = outlet.managerIds.length;
    return n === 1
      ? t('new.managers-one')
      : format(t('new.managers-n'), { n: String(n) });
  }

  return (
    <PushedScreen
      title={t('editor.new-title')}
      adminOnly
      backHref="/checklists/admin"
      footer={
        <Button className="w-full" onPress={goToTasks}>
          <Text>{t('new.next')}</Text>
        </Button>
      }
    >
      <ScheduleFields
        form={form}
        onChange={edit}
        submitted={submitted}
        conflict={conflict}
        disabled={false}
      />
      <ScheduleSummary form={form} conflict={conflict} />

      <View className="mx-4 mt-6 gap-2">
        <Text className="font-sans-semibold px-1 text-[15px]">
          {t('editor.outlets-title')}
        </Text>
        <Text className="text-muted-foreground px-1 text-[13px] leading-snug">
          {t('new.outlets-hint')}
        </Text>
        {picked.length > 0 ? (
          <View className="shadow-card border-border bg-card overflow-hidden rounded-3xl border">
            {picked.map((outlet, index) => (
              <PickedOutletRow
                key={outlet.outletId}
                first={index === 0}
                name={nameOf(outlet.outletId)}
                managers={managersText(outlet)}
                removeLabel={format(t('new.remove-outlet'), {
                  outlet: nameOf(outlet.outletId),
                })}
                onChange={() =>
                  setSheet({ stage: 'managers', outletId: outlet.outletId })
                }
                onRemove={() => removeOutlet(outlet.outletId)}
              />
            ))}
          </View>
        ) : null}
        <Button
          variant="outline"
          className="mt-1 w-full"
          onPress={() => setSheet({ stage: 'outlets' })}
        >
          <Plus className="text-foreground size-4" />
          <Text>{t('out.add')}</Text>
        </Button>
      </View>

      <BottomSheet
        visible={sheet !== null}
        title={t(
          sheet?.stage === 'managers' ? 'addout.heading' : 'out.add-sheet',
        )}
        onDismiss={() => setSheet(null)}
        footer={
          sheet?.stage === 'outlets' ? (
            <Button
              variant="outline"
              className="w-full"
              onPress={() => setSheet(null)}
            >
              <Text>{t('admin.cancel')}</Text>
            </Button>
          ) : undefined
        }
      >
        {sheet?.stage === 'managers' ? (
          <PickManagers
            key={sheet.outletId}
            outletId={sheet.outletId}
            schedule={schedule}
            initialManagerIds={editing?.managerIds ?? NONE}
            onPicked={(managerIds) => {
              pickOutlet({ outletId: sheet.outletId, managerIds });
              setSheet(null);
            }}
            // Changing a picked outlet closes; a new one goes back to the outlets.
            onCancel={() => setSheet(editing ? null : { stage: 'outlets' })}
            cancelLabel={t(editing ? 'admin.cancel' : 'common.back')}
          />
        ) : outlets.isError && !outlets.data ? (
          <RetryBanner
            message={t('common.offline')}
            retryLabel={t('common.retry')}
            onRetry={() => void outlets.refetch()}
          />
        ) : outlets.isPending ? (
          <SkeletonRows count={3} />
        ) : addable.length === 0 ? (
          <Text className="text-muted-foreground px-1 py-4 text-center text-[14px] leading-snug">
            {t(live.length === 0 ? 'new.no-outlets' : 'new.all-picked')}
          </Text>
        ) : (
          <View className="border-border bg-card overflow-hidden rounded-3xl border">
            {addable.map((outlet, index) => (
              <OutletRow
                key={outlet.id}
                first={index === 0}
                name={outlet.name}
                status={t('out.new')}
                onPress={() =>
                  setSheet({ stage: 'managers', outletId: outlet.id })
                }
              />
            ))}
          </View>
        )}
      </BottomSheet>

      <DiscardChangesDialog
        visible={discardOpen}
        title={t('new.discard-title')}
        body={t('new.discard-body')}
        onKeepEditing={() => {
          pending.current = null;
          setDiscardOpen(false);
        }}
        onDiscard={discard}
      />
    </PushedScreen>
  );
}

const NONE: number[] = [];

/** The schedule as the first-run text needs it; null until the form is complete. */
function scheduleOf(form: ScheduleForm, sound: boolean): Schedule | null {
  if (!sound) return null;
  const request = toRequest(form);
  return {
    recurrence: request.recurrence,
    st_time: request.st_time,
    weekdays: request.weekdays ?? null,
    day_of_month: request.day_of_month ?? null,
    interval_hours: request.interval_hours ?? null,
    last_run_time: request.last_run_time ?? null,
  };
}

type PickedOutletRowProps = {
  first: boolean;
  /** Authored content: shown as typed. */
  name: string;
  /** "2 Checklist Managers". */
  managers: string;
  removeLabel: string;
  onChange: () => void;
  onRemove: () => void;
};

/** An outlet picked for the new checklist: tap to change its managers, × to take it off. */
function PickedOutletRow({
  first,
  name,
  managers,
  removeLabel,
  onChange,
  onRemove,
}: PickedOutletRowProps) {
  return (
    <View
      className={cn(
        'flex-row items-center',
        !first && 'border-border border-t',
      )}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${managers}`}
        onPress={onChange}
        className="active:bg-accent min-h-14 flex-1 flex-row items-center gap-3 px-4 py-2"
      >
        <View className="min-w-0 flex-1">
          <Text className="font-sans-medium text-[15px] leading-snug">
            {name}
          </Text>
          <Text className="mt-0.5 text-[13px] leading-snug">{managers}</Text>
        </View>
        <ChevronRight className="text-muted-foreground size-5 shrink-0" />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={removeLabel}
        onPress={onRemove}
        hitSlop={8}
        className="active:bg-accent mr-2 size-11 items-center justify-center rounded-full"
      >
        <X className="text-foreground size-5" />
      </Pressable>
    </View>
  );
}
