import { useJustAdded } from '@/features/assignments/just-added';
import {
  toSetupRequest,
  useNewChecklist,
  type DraftTask,
} from '@/features/checklist-editor/new-checklist';
import {
  checkForm,
  hasProblems,
} from '@/features/checklist-editor/schedule-form';
import {
  classifySetupError,
  type SetupFailure,
} from '@/features/checklist-editor/setup-errors';
import { useDescribeTask } from '@/features/checklist-editor/task-description';
import {
  EMPTY_TASK_FORM,
  toCreateRequest,
  type TaskForm,
} from '@/features/checklist-editor/task-form';
import { TaskSheet } from '@/features/checklist-editor/task-sheet';
import { TYPE_ICON } from '@/features/checklist-editor/task-type-icon';
import { useCreateChecklistWithSetup } from '@/features/checklist-editor/use-checklist';
import { useChecklistNotice } from '@/features/checklists/checklist-notice';
import { useOutlets } from '@/features/outlets/use-outlets';
import { PushedScreen } from '@/features/shell/pushed-screen';
import { EmptyState } from '@/shared/components/empty-state';
import { SortableList } from '@/shared/components/sortable-list';
import { Banner } from '@/shared/components/ui/banner';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { format, useT } from '@/shared/i18n';
import { THEME } from '@/shared/lib/theme';
import { useAppliedTheme } from '@/shared/stores/theme-store';
import { Redirect, useRouter } from 'expo-router';
import { ListChecks, Plus } from 'lucide-react-native';
import * as React from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Pressable,
  View,
} from 'react-native';

type Sheet = { mode: 'new' } | { mode: 'edit'; task: DraftTask };

/**
 * CHK-09, for a new checklist: its tasks, kept on the phone until "Create
 * checklist" sends the checklist, its outlets and its tasks in one save. Back
 * returns to the New checklist screen with everything kept; leaving the whole
 * flow is asked about there.
 */
export function NewChecklistTasksScreen() {
  const t = useT();
  const theme = useAppliedTheme();
  const router = useRouter();
  const describe = useDescribeTask();

  const form = useNewChecklist((state) => state.form);
  const tasks = useNewChecklist((state) => state.tasks);
  const addTask = useNewChecklist((state) => state.addTask);
  const updateTask = useNewChecklist((state) => state.updateTask);
  const removeTask = useNewChecklist((state) => state.removeTask);
  const reorderTasks = useNewChecklist((state) => state.reorderTasks);
  const setConflict = useNewChecklist((state) => state.setConflict);
  const clear = useNewChecklist((state) => state.clear);
  const markAdded = useJustAdded((state) => state.mark);
  const setListNotice = useChecklistNotice((state) => state.setNotice);

  const outlets = useOutlets();
  const create = useCreateChecklistWithSetup();
  const [sheet, setSheet] = React.useState<Sheet | null>(null);
  const [failure, setFailure] = React.useState<SetupFailure | null>(null);
  const [dragging, setDragging] = React.useState(false);
  // Reached without a name and schedule (e.g. the app reloaded here): start
  // from the New checklist screen. Judged once, on arrival, so emptying the
  // store after "Create checklist" does not send it back there.
  const [arrivedEmpty] = React.useState(() =>
    hasProblems(checkForm(useNewChecklist.getState().form)),
  );

  if (arrivedEmpty) return <Redirect href="/checklists/new" />;

  function changed() {
    setFailure(null);
  }

  function submitTask(task: TaskForm) {
    if (sheet?.mode === 'edit') {
      updateTask(sheet.task.key, task);
      AccessibilityInfo.announceForAccessibility(
        format(t('task.saved-one'), { text: task.text.trim() }),
      );
    } else {
      addTask(task);
      AccessibilityInfo.announceForAccessibility(
        format(t('task.added'), { text: task.text.trim() }),
      );
    }
    changed();
    setSheet(null);
  }

  function createChecklist() {
    const request = toSetupRequest(useNewChecklist.getState());
    setFailure(null);
    create.mutate(request, {
      onError: (error) => {
        const next = classifySetupError(error, request);
        if (next.kind === 'overlap') setConflict();
        setFailure(next);
      },
      onSuccess: (created) => {
        for (const outlet of request.outlets ?? []) {
          markAdded(created.id, outlet.outlet_id);
        }
        // Emptied first, so the New checklist screen goes without asking.
        clear();
        // The Checklists list says so once, with the new checklist on top.
        setListNotice({ kind: 'created', name: created.name });
        router.dismissTo('/checklists/admin');
      },
    });
  }

  const nameOf = (id: number) =>
    (outlets.data ?? []).find((outlet) => outlet.id === id)?.name ?? '';

  function failureText(kind: SetupFailure): string {
    switch (kind.kind) {
      case 'outlet':
        return format(t('new.err.outlet'), { outlet: nameOf(kind.outletId) });
      case 'managers':
        return format(t('new.err.managers'), {
          outlet: nameOf(kind.outletId),
        });
      case 'task':
        return format(t('new.err.task'), { n: String(kind.index + 1) });
      case 'overlap':
        return t('new.err.overlap');
      case 'schedule':
        return t('new.err.schedule');
      case 'forbidden':
        return t('new.err.forbidden');
      default:
        return t('new.err.failed');
    }
  }

  const addButton = (
    <Button
      variant="outline"
      className="w-full"
      disabled={create.isPending}
      onPress={() => setSheet({ mode: 'new' })}
    >
      <Plus className="text-foreground size-4" />
      <Text>{t('task.add')}</Text>
    </Button>
  );

  const footer = (
    <View className="gap-2">
      <Button
        className="w-full"
        disabled={tasks.length === 0 || create.isPending}
        onPress={createChecklist}
      >
        {create.isPending ? (
          <ActivityIndicator
            size="small"
            color={THEME[theme].primaryForeground}
          />
        ) : null}
        <Text>{t('new.create')}</Text>
      </Button>
      {tasks.length === 0 ? (
        <Text className="text-center text-[13px]">{t('new.add-first')}</Text>
      ) : null}
    </View>
  );

  return (
    <PushedScreen
      title={form.name.trim()}
      eyebrow={t('editor.tasks-title')}
      adminOnly
      backHref="/checklists/admin"
      scrollEnabled={!dragging}
      footer={footer}
    >
      {failure ? (
        <View className="mx-4 pb-3" accessibilityLiveRegion="polite">
          <Banner tone="error" message={failureText(failure)} />
        </View>
      ) : null}

      {tasks.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title={t('task.empty-title')}
          body={t('task.empty-body')}
          action={
            <Button onPress={() => setSheet({ mode: 'new' })}>
              <Plus className="text-primary-foreground size-4" />
              <Text>{t('task.add')}</Text>
            </Button>
          }
        />
      ) : (
        <>
          <View className="mx-4">
            <SortableList
              items={tasks}
              keyOf={(task) => task.key}
              labelOf={(task) => task.form.text}
              disabled={create.isPending}
              onDragChange={setDragging}
              onReorder={(next) => {
                reorderTasks(next.map((task) => task.key));
                changed();
              }}
              actionsFor={(task) => [
                {
                  key: 'remove',
                  label: t('task.remove'),
                  destructive: true,
                  onPress: () => {
                    removeTask(task.key);
                    changed();
                  },
                },
              ]}
              renderItem={(task) => {
                const fields = toCreateRequest(task.form);
                const TypeIcon = TYPE_ICON[fields.answer_type];
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={format(t('task.edit'), {
                      text: fields.text,
                    })}
                    disabled={create.isPending}
                    onPress={() => setSheet({ mode: 'edit', task })}
                    className="flex-row items-start gap-2.5 pr-1"
                  >
                    <View className="min-w-0 flex-1">
                      <Text className="font-sans-medium text-[15px] leading-snug">
                        {fields.text}
                      </Text>
                      <View className="mt-0.5 flex-row items-start gap-1.5">
                        <TypeIcon className="text-muted-foreground mt-0.5 size-3.5 shrink-0" />
                        <Text className="text-muted-foreground min-w-0 flex-1 text-[13px] leading-snug">
                          {describe({
                            answer_type: fields.answer_type,
                            unit: fields.unit ?? null,
                            min_value: fields.min_value ?? null,
                            max_value: fields.max_value ?? null,
                            weight: fields.weight ?? task.form.weight,
                          })}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                );
              }}
            />
          </View>
          <View className="mx-4 mt-4">{addButton}</View>
        </>
      )}

      <TaskSheet
        visible={sheet !== null}
        mode={sheet?.mode ?? 'new'}
        initial={sheet?.mode === 'edit' ? sheet.task.form : EMPTY_TASK_FORM}
        assigned={false}
        saving={false}
        failed={false}
        textRejected={false}
        onEdited={() => undefined}
        onSubmit={submitTask}
        onClose={() => setSheet(null)}
      />
    </PushedScreen>
  );
}
