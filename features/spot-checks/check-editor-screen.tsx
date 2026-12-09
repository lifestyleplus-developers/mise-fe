import { useModulesNotice } from '@/features/shell/modules-notice';
import { PushedScreen } from '@/features/shell/pushed-screen';
import type { SpotCheck } from '@/shared/api/types';
import { ConfirmDialog } from '@/shared/components/confirm-dialog';
import {
  EmptyPoolDialog,
  poolIsEmpty,
  useFixPool,
  type PoolKind,
} from './subject-pool';
import { DayOfMonthSheet } from '@/shared/components/day-of-month-sheet';
import { DiscardChangesDialog } from '@/shared/components/discard-changes-dialog';
import { PickerField } from '@/shared/components/picker-field';
import { RetryBanner } from '@/shared/components/retry-banner';
import { SegmentedControl } from '@/shared/components/segmented-control';
import { Skeleton } from '@/shared/components/skeleton';
import { TimeField } from '@/shared/components/time-field';
import { TimePickerSheet } from '@/shared/components/time-picker-sheet';
import { Banner } from '@/shared/components/ui/banner';
import { Button } from '@/shared/components/ui/button';
import { ModalDialog } from '@/shared/components/ui/modal';
import { Text } from '@/shared/components/ui/text';
import { TextField } from '@/shared/components/ui/text-field';
import { WeekdayChips } from '@/shared/components/weekday-chips';
import { format, useT, type MessageKey } from '@/shared/i18n';
import { THEME } from '@/shared/lib/theme';
import { currentClock } from '@/shared/lib/time';
import { useFormatClock } from '@/shared/lib/use-clock-format';
import { afterModalClose } from '@/shared/lib/after-modal-close';
import { useUnsavedChanges } from '@/shared/lib/use-unsaved-changes';
import { useAppliedTheme } from '@/shared/stores/theme-store';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Archive, Plus } from 'lucide-react-native';
import * as React from 'react';
import { ActivityIndicator, View } from 'react-native';

import {
  canSaveCheck,
  CHECK_FREQUENCIES,
  EMPTY_CHECK_FORM,
  formFromCheck,
  liveRows,
  MAX_REVEAL_WINDOW,
  MIN_REVEAL_WINDOW,
  moveRow,
  newRowKey,
  normalizeCheckForm,
  stepWindow,
  toCheckRequest,
  type CheckForm,
  type DraftRow,
} from './check-form';
import {
  checkMessage,
  classifyCheckError,
  type CheckFailure,
} from './check-errors';
import {
  CheckRowList,
  RowEditSheet,
  RowMenuSheet,
  type RowKind,
} from './check-rows';
import { Stepper } from './stepper';
import {
  useCreateSpotCheck,
  useSpotCheck,
  useUpdateSpotCheck,
} from './use-spot-checks';
import { useSpotCheckOutlets } from './use-spot-check-outlets';

/**
 * SPT-05's editor. With an `id` it edits that check; without, it writes a new one
 * for the outlet in `outlet`.
 */
export function CheckEditorScreen() {
  const { id, outlet } = useLocalSearchParams<{
    id?: string;
    outlet?: string;
  }>();
  if (id === undefined) {
    return <EditorForm check={null} outletId={Number(outlet)} />;
  }
  return <LoadedEditor id={Number(id)} />;
}

/** Loads the check, and says so when it cannot. */
function LoadedEditor({ id }: { id: number }) {
  const t = useT();
  const router = useRouter();
  const query = useSpotCheck(id);
  const outlets = useSpotCheckOutlets();
  const setModulesNotice = useModulesNotice((state) => state.setNotice);

  const failure = query.isError ? classifyCheckError(query.error) : null;
  const outletOff =
    query.data !== undefined &&
    !outlets.isPending &&
    !outlets.isError &&
    !outlets.outlets.some((o) => o.id === query.data!.outlet_id);
  const moduleOff =
    failure === 'gone' ||
    outletOff ||
    (!outlets.isPending && !outlets.isError && outlets.outlets.length === 0);
  React.useEffect(() => {
    if (!moduleOff) return;
    setModulesNotice(
      format(t('modules.spot-checks-off'), {
        outlet:
          outlets.outlets.find((o) => o.id === query.data?.outlet_id)?.name ??
          '',
      }),
    );
    router.replace('/modules');
  }, [moduleOff, outlets.outlets, query.data, router, setModulesNotice, t]);

  if (query.data && !outletOff) {
    return (
      <EditorForm
        key={query.data.id}
        check={query.data}
        outletId={query.data.outlet_id}
      />
    );
  }

  return (
    <PushedScreen
      title=""
      eyebrow={t('spot.checks')}
      adminOnly
      backHref="/spot-checks/checks"
    >
      {failure === 'forbidden' ? (
        <View className="mx-4">
          <Banner tone="error" message={t('spot.forbidden-edit')} />
        </View>
      ) : failure === 'failed' ? (
        <RetryBanner
          message={t('common.offline')}
          retryLabel={t('common.retry')}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      ) : (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          className="shadow-card border-border bg-card mx-4 gap-3 rounded-3xl border p-4"
        >
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-12 rounded-2xl" />
          <Skeleton className="h-11" />
          <Skeleton className="h-11 w-2/3 self-end" />
          <Skeleton className="h-11 w-1/2 self-end" />
        </View>
      )}
    </PushedScreen>
  );
}

type RowSheet =
  | { kind: RowKind; step: 'menu'; row: DraftRow }
  | { kind: RowKind; step: 'edit'; row?: DraftRow }
  | { kind: RowKind; step: 'archive'; row: DraftRow }
  | null;

function EditorForm({
  check,
  outletId,
}: {
  check: SpotCheck | null;
  outletId: number;
}) {
  const t = useT();
  const theme = useAppliedTheme();
  const router = useRouter();
  const formatClock = useFormatClock();
  const outlets = useSpotCheckOutlets();

  const isNew = check === null;
  const archivedView = check?.is_archived ?? false;
  const initial = React.useMemo(
    () =>
      check
        ? formFromCheck(check)
        : { ...EMPTY_CHECK_FORM, start: currentClock() },
    [check],
  );

  const [form, setForm] = React.useState<CheckForm>(initial);
  const [failure, setFailure] = React.useState<CheckFailure | null>(null);
  const [serverText, setServerText] = React.useState<string | null>(null);
  // A failed save or archive is told in a popup, not inline.
  const [errorOpen, setErrorOpen] = React.useState(false);
  const [sheet, setSheet] = React.useState<RowSheet>(null);
  const [picker, setPicker] = React.useState<'time' | 'day' | null>(null);
  const [archivingCheck, setArchivingCheck] = React.useState(false);
  // "Nobody or nowhere to pick from": told when Area is chosen and again at Create.
  const [poolWarn, setPoolWarn] = React.useState<{
    kind: PoolKind;
    at: 'switch' | 'create';
  } | null>(null);
  const [checkingPool, setCheckingPool] = React.useState(false);
  const fixPool = useFixPool(outletId);

  const create = useCreateSpotCheck();
  const update = useUpdateSpotCheck(check?.id ?? 0);
  const saving = create.isPending || update.isPending;

  const guard = useUnsavedChanges({
    initial: normalizeCheckForm(initial),
    current: normalizeCheckForm(form),
    saving,
  });

  // A refused role makes the editor read-only; the check may also be gone.
  const locked = failure === 'forbidden' || failure === 'gone';
  const disabled = archivedView || locked || saving;
  const outletName = outlets.outlets.find((o) => o.id === outletId)?.name ?? '';

  function edit(patch: Partial<CheckForm>) {
    setForm((current) => ({ ...current, ...patch }));
    setFailure(null);
    setServerText(null);
  }

  function editRows(kind: RowKind, change: (rows: DraftRow[]) => DraftRow[]) {
    const field = kind === 'prompt' ? 'prompts' : 'items';
    setForm((current) => ({ ...current, [field]: change(current[field]) }));
    setFailure(null);
    setServerText(null);
  }

  function leave() {
    if (router.canGoBack()) router.back();
    else router.replace('/spot-checks/checks');
  }

  function onError(error: unknown) {
    const kind = classifyCheckError(error);
    setFailure(kind);
    setServerText(kind === 'rejected' ? checkMessage(error) : null);
    setErrorOpen(true);
  }

  function chooseSubject(subject: CheckForm['subject']) {
    edit({ subject });
    if (!isNew || subject !== 'AREA') return;
    void poolIsEmpty('AREA', outletId).then((empty) => {
      if (empty) setPoolWarn({ kind: 'AREA', at: 'switch' });
    });
  }

  /** Make the check, then show the checks list, or the screen that adds what is missing. */
  function createAnyway(then: 'list' | PoolKind) {
    setPoolWarn(null);
    create.mutate(
      { ...toCheckRequest(form), outlet_id: outletId },
      {
        onError,
        onSuccess: () =>
          guard.leave(() =>
            then === 'list'
              ? router.dismissTo('/spot-checks/checks')
              : fixPool.replace(then),
          ),
      },
    );
  }

  async function save() {
    if (!canSaveCheck(form) || saving || checkingPool) return;
    const request = toCheckRequest(form);
    if (isNew) {
      // A check with no roster or no areas never runs: say so before it is made.
      setCheckingPool(true);
      const empty = await poolIsEmpty(form.subject, outletId);
      setCheckingPool(false);
      if (empty) {
        setPoolWarn({ kind: form.subject, at: 'create' });
        return;
      }
      create.mutate(
        { ...request, outlet_id: outletId },
        { onError, onSuccess: () => guard.leave(leave) },
      );
    } else {
      update.mutate(request, { onError, onSuccess: () => guard.leave(leave) });
    }
  }

  function archiveCheck() {
    setArchivingCheck(false);
    update.mutate(
      { is_archived: true },
      { onError, onSuccess: () => guard.leave(leave) },
    );
  }

  function saveRow(text: string, weight: number) {
    if (!sheet || sheet.step !== 'edit') return;
    const { kind, row } = sheet;
    editRows(kind, (rows) =>
      row
        ? rows.map((existing) =>
            existing.key === row.key
              ? {
                  ...existing,
                  text,
                  weight: kind === 'item' ? weight : existing.weight,
                }
              : existing,
          )
        : [
            ...rows,
            { key: newRowKey(), text, weight, archived: false, saved: false },
          ],
    );
    setSheet(null);
  }

  function move(direction: -1 | 1) {
    if (!sheet || sheet.step !== 'menu') return;
    const { kind, row } = sheet;
    editRows(kind, (rows) => moveRow(rows, row.key, direction));
    setSheet(null);
  }

  function archiveRow() {
    if (!sheet || sheet.step !== 'archive') return;
    const { kind, row } = sheet;
    editRows(kind, (rows) =>
      rows.map((existing) =>
        existing.key === row.key ? { ...existing, archived: true } : existing,
      ),
    );
    setSheet(null);
  }

  const title = isNew
    ? t('spot.new-check')
    : archivedView || locked
      ? (check?.name ?? '')
      : t('spot.edit-check');
  const prompts = liveRows(form.prompts);
  const items = liveRows(form.items);
  const readOnly = archivedView || locked;
  // Where the row whose menu is open sits among the rows shown.
  const menuRows =
    sheet?.step === 'menu' ? (sheet.kind === 'prompt' ? prompts : items) : [];
  const menuPosition =
    sheet?.step === 'menu'
      ? menuRows.findIndex((row) => row.key === sheet.row.key)
      : -1;

  const footer = readOnly ? undefined : (
    <Button
      className="w-full"
      disabled={saving || !canSaveCheck(form) || (!isNew && !guard.changed)}
      onPress={save}
    >
      {saving ? (
        <ActivityIndicator
          size="small"
          color={THEME[theme].primaryForeground}
        />
      ) : null}
      <Text>{isNew ? t('spot.create-check') : t('admin.save')}</Text>
    </Button>
  );

  const subjectHint =
    form.subject === 'STAFF'
      ? format(t('spot.subject-staff'), { outlet: outletName })
      : t('spot.subject-area');

  return (
    <PushedScreen
      title={title}
      eyebrow={
        outletName
          ? format(t('spot.eyebrow'), { outlet: outletName })
          : t('modules.spot-checks')
      }
      adminOnly
      backHref="/spot-checks/checks"
      footer={footer}
    >
      <View className="shadow-card border-border bg-card mx-4 gap-4 rounded-3xl border p-4">
        <TextField
          label={t('spot.name')}
          placeholder={t('spot.name-ph')}
          value={form.name}
          editable={!disabled}
          onChangeText={(name) => edit({ name: name.replace(/[\r\n]+/g, ' ') })}
        />

        <View className="gap-2">
          <Text className="font-sans-semibold text-[13px]">
            {t('spot.subject')}
          </Text>
          {/* Chosen when the check is made, fixed after. */}
          <View
            pointerEvents={isNew && !disabled ? 'auto' : 'none'}
            className={isNew && !disabled ? undefined : 'opacity-60'}
          >
            <SegmentedControl
              label={t('spot.subject')}
              value={form.subject}
              options={[
                { value: 'STAFF', label: t('spot.staff') },
                { value: 'AREA', label: t('spot.area') },
              ]}
              onChange={chooseSubject}
            />
          </View>
          <Text className="px-1 text-[13px] leading-snug">
            {subjectHint}
            {form.subject === 'AREA' ? (
              <>
                {' '}
                <Text
                  accessibilityRole="link"
                  onPress={() =>
                    router.push({
                      pathname: '/spot-checks/areas',
                      params: { outlet: String(outletId) },
                    })
                  }
                  className="font-sans-semibold text-[13px] underline"
                >
                  {t('spot.areas')}
                </Text>
              </>
            ) : null}
          </Text>
        </View>

        <View className="gap-2">
          <Text className="font-sans-semibold text-[13px]">
            {t('spot.repeats')}
          </Text>
          <View
            pointerEvents={disabled ? 'none' : 'auto'}
            className={disabled ? 'opacity-60' : undefined}
          >
            <SegmentedControl
              label={t('spot.repeats')}
              value={form.recurrence}
              options={CHECK_FREQUENCIES.map((value) => ({
                value,
                label: t(`sched.freq.${value}` as MessageKey),
              }))}
              onChange={(recurrence) => edit({ recurrence })}
            />
          </View>
        </View>

        {form.recurrence === 'WEEKLY' ? (
          <View className="gap-2">
            <Text className="font-sans-semibold text-[13px]">
              {t('sched.days')}
            </Text>
            <WeekdayChips
              label={t('sched.days')}
              value={form.weekdays}
              disabled={disabled}
              onChange={(weekdays) => edit({ weekdays })}
            />
          </View>
        ) : null}

        {form.recurrence === 'MONTHLY' ? (
          <PickerField
            label={t('sched.day-of-month')}
            value={format(t('picker.day-n'), { n: String(form.day) })}
            disabled={disabled}
            onPress={() => setPicker('day')}
          />
        ) : null}

        <View className="gap-1.5">
          <View className="flex-row items-end gap-3">
            <View className="min-w-0 flex-1">
              <TimeField
                compact
                label={t('spot.sel-time')}
                value={form.start ? formatClock(form.start) : ''}
                placeholder={t('sched.choose')}
                disabled={disabled}
                onPress={() => setPicker('time')}
              />
            </View>
            <View className="min-w-0 flex-1 gap-1.5">
              <Text className="font-sans-semibold text-[13px]">
                {t('spot.window')}
              </Text>
              <Stepper
                boxed
                display={format(t('spot.minutes'), { n: String(form.window) })}
                lessLabel={t('spot.shorter')}
                moreLabel={t('spot.longer')}
                disabled={disabled}
                lessDisabled={form.window <= MIN_REVEAL_WINDOW}
                moreDisabled={form.window >= MAX_REVEAL_WINDOW}
                onLess={() => edit({ window: stepWindow(form.window, -1) })}
                onMore={() => edit({ window: stepWindow(form.window, 1) })}
              />
            </View>
          </View>
        </View>
      </View>

      <Section
        title={t('spot.prompts')}
        hint={t('spot.prompts-hint')}
        addLabel={t('spot.add-prompt')}
        readOnly={disabled}
        onAdd={() => setSheet({ kind: 'prompt', step: 'edit' })}
      >
        <CheckRowList
          rows={prompts}
          kind="prompt"
          onMenu={
            disabled
              ? undefined
              : (row) => setSheet({ kind: 'prompt', step: 'menu', row })
          }
        />
      </Section>

      <Section
        title={t('spot.items')}
        hint={t('spot.items-hint')}
        addLabel={t('spot.add-item')}
        readOnly={disabled}
        onAdd={() => setSheet({ kind: 'item', step: 'edit' })}
      >
        <CheckRowList
          rows={items}
          kind="item"
          onMenu={
            disabled
              ? undefined
              : (row) => setSheet({ kind: 'item', step: 'menu', row })
          }
        />
      </Section>

      {!isNew && !readOnly ? (
        <View className="mx-4 mt-6 gap-4">
          <Text className="text-muted-foreground px-1 text-[13px] leading-snug">
            {t('spot.apply-next')}
          </Text>
          <Button
            variant="outline"
            disabled={saving}
            className="border-destructive/50 w-full"
            onPress={() => setArchivingCheck(true)}
          >
            <Archive className="text-destructive-soft-foreground size-[18px]" />
            <Text className="text-destructive-soft-foreground font-sans-semibold text-[15px]">
              {t('spot.archive-check')}
            </Text>
          </Button>
        </View>
      ) : null}

      <TimePickerSheet
        visible={picker === 'time'}
        title={t('spot.sel-time')}
        value={form.start || '14:00'}
        onClose={() => setPicker(null)}
        onConfirm={(start) => {
          setPicker(null);
          edit({ start });
        }}
      />
      <DayOfMonthSheet
        visible={picker === 'day'}
        title={t('sched.day-of-month')}
        value={form.day}
        onClose={() => setPicker(null)}
        onConfirm={(day) => {
          setPicker(null);
          edit({ day });
        }}
      />

      {sheet?.step === 'menu' ? (
        <RowMenuSheet
          title={sheet.row.text}
          onClose={() => setSheet(null)}
          onEdit={() =>
            setSheet({ kind: sheet.kind, step: 'edit', row: sheet.row })
          }
          onMoveUp={() => move(-1)}
          onMoveDown={() => move(1)}
          canMoveUp={menuPosition > 0}
          canMoveDown={menuPosition < menuRows.length - 1}
          onArchive={() =>
            setSheet({ kind: sheet.kind, step: 'archive', row: sheet.row })
          }
        />
      ) : null}
      {sheet?.step === 'edit' ? (
        <RowEditSheet
          key={sheet.row?.key ?? 'new'}
          kind={sheet.kind}
          row={sheet.row}
          onClose={() => setSheet(null)}
          onSave={saveRow}
        />
      ) : null}

      <ConfirmDialog
        visible={sheet?.step === 'archive'}
        icon={Archive}
        tone="warning"
        title={format(t('spot.archive-item-title'), {
          name: sheet?.step === 'archive' ? sheet.row.text : '',
        })}
        body={t('spot.archive-item-body')}
        safe={{ label: t('admin.cancel'), onPress: () => setSheet(null) }}
        other={{ label: t('spot.archive'), onPress: archiveRow }}
      />
      <ConfirmDialog
        visible={archivingCheck}
        icon={Archive}
        tone="warning"
        title={format(t('spot.archive-title'), { name: check?.name ?? '' })}
        body={t('spot.archive-body')}
        safe={{
          label: t('admin.cancel'),
          onPress: () => setArchivingCheck(false),
        }}
        other={{ label: t('spot.archive'), onPress: archiveCheck }}
      />

      <ModalDialog
        visible={errorOpen}
        title={t('admin.save-failed')}
        message={
          failure === 'forbidden' || failure === 'gone'
            ? t('spot.forbidden-edit')
            : failure === 'rejected' && serverText
              ? serverText
              : t('common.offline')
        }
        actionLabel={t('common.ok')}
        onDismiss={() => setErrorOpen(false)}
      />

      <EmptyPoolDialog
        kind={poolWarn?.kind ?? null}
        outletName={outletName}
        onFix={() => {
          if (!poolWarn) return;
          // At Create the check is made first; it is saved and finished with, so
          // the editor is replaced by the screen that adds what is missing.
          if (poolWarn.at === 'create') createAnyway(poolWarn.kind);
          else {
            const kind = poolWarn.kind;
            setPoolWarn(null);
            afterModalClose(() => fixPool.open(kind));
          }
        }}
        onOkay={() => {
          if (poolWarn?.at === 'create') createAnyway('list');
          else setPoolWarn(null);
        }}
        onClose={() => setPoolWarn(null)}
      />

      <DiscardChangesDialog
        visible={guard.discardOpen}
        onKeepEditing={guard.keepEditing}
        onDiscard={guard.discard}
      />
    </PushedScreen>
  );
}

/** A titled list with its hint and an Add button: one for prompts, one for items. */
function Section({
  title,
  hint,
  addLabel,
  readOnly,
  onAdd,
  children,
}: {
  title: string;
  hint: string;
  addLabel: string;
  readOnly: boolean;
  onAdd: () => void;
  children: React.ReactNode;
}) {
  return (
    <View className="mx-4 mt-5">
      <Text
        accessibilityRole="header"
        className="font-sans-semibold px-1 text-[13px]"
      >
        {title}
      </Text>
      <Text className="text-muted-foreground mt-0.5 px-1 text-[13px] leading-snug">
        {hint}
      </Text>
      {children}
      {readOnly ? null : (
        <Button
          variant="outline"
          className="border-input-edge mt-2.5 self-start px-4"
          onPress={onAdd}
        >
          <Plus className="text-foreground size-4" />
          <Text>{addLabel}</Text>
        </Button>
      )}
    </View>
  );
}
