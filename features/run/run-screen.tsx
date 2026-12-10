import { ExpiredSessionRedirect } from '@/features/auth/expired-session-redirect';
import { isSessionExpired, useMe } from '@/features/auth/use-me';
import { useHomeNotice } from '@/features/home/home-notice';
import { dayKey } from '@/features/home/run-time';
import { useClockTime } from '@/shared/lib/use-clock-format';
import { useRuns } from '@/features/home/use-runs';
import { AnswerDisplay, type AnswerView } from '@/features/run/answer-display';
import { CommentSheet } from '@/features/run/comment-sheet';
import { AiVerdict } from '@/features/run/ai-verdict';
import { PhotoRow, PhotoThumb } from '@/features/run/photo-row';
import { RunProgressCard } from '@/features/run/run-progress';
import { TaskRow, TaskRowsSkeleton } from '@/features/run/task-row';
import {
  useAnswerTask,
  useWaitingAnswers,
} from '@/features/run/use-answer-task';
import { useCountdown } from '@/features/run/use-countdown';
import { useImageUpload } from '@/features/run/use-image-upload';
import { useRun } from '@/features/run/use-run';
import { ReadingField, parseReading } from '@/features/run/reading-field';
import { YesNo } from '@/features/run/yes-no';
import { PushedScreen } from '@/features/shell/pushed-screen';
import { ApiError } from '@/shared/api/http';
import { type RunTask } from '@/shared/api/types';
import { Banner } from '@/shared/components/ui/banner';
import { RetryBanner } from '@/shared/components/retry-banner';
import { Text } from '@/shared/components/ui/text';
import { useNow } from '@/shared/lib/use-now';
import { format, useT } from '@/shared/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Eye } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, ScrollView, View } from 'react-native';

/** A real minus sign, so "−18" doesn't read as a hyphen. */
const signed = (n: number) => String(n).replace('-', '−');

type RowError = { message: string } | null;

/**
 * Run execution (CHK-02 week-5 v2, FE Spec §3.3). Answers are written as
 * they are given; a failing binary or number demands a comment in the same
 * interaction; a photo is judged afterwards, and raises an incident then.
 */
export function RunScreen() {
  const { id, name, outlet } = useLocalSearchParams<{
    id: string;
    name?: string;
    outlet?: string;
  }>();
  const runId = Number(id);
  const { data: me, isError: meError, error: meErr } = useMe();
  const t = useT();
  const clockTime = useClockTime();
  const router = useRouter();
  const now = useNow(15_000);
  const query = useRun(runId);
  const listed = useRuns().data?.find((run) => run.id === runId);
  const setNotice = useHomeNotice((state) => state.setNotice);
  const answer = useAnswerTask(runId);
  const waitingIds = useWaitingAnswers();
  const scrollRef = React.useRef<ScrollView>(null);
  const rowY = React.useRef(new Map<number, number>());
  const listY = React.useRef(0);

  const run = query.data;
  const isSupervisor = run?.my_role === 'CL_ADMIN';
  const closeIso = run?.window_close ?? listed?.window_close;
  const countdown = useCountdown(closeIso);
  const closed = closeIso ? now >= new Date(closeIso).getTime() : false;
  // A run that has not opened yet can be read, not answered.
  const openIso = run?.window_open ?? listed?.window_open;
  const notOpenYet = openIso ? now < new Date(openIso).getTime() : false;

  const [drafts, setDrafts] = React.useState<Record<number, string>>({});
  const [rowErrors, setRowErrors] = React.useState<Record<number, RowError>>(
    {},
  );
  const [sheetFor, setSheetFor] = React.useState<number | null>(null);
  const [sheetAnswer, setSheetAnswer] = React.useState<{
    answer_bool?: boolean;
    answer_number?: number;
  }>({});
  /** Answered rows the user has opened for changing (bundle: changing). */
  const [changing, setChanging] = React.useState<ReadonlySet<number>>(
    () => new Set(),
  );
  /** A reading per task that is queued or being sent (TODO B29). */
  const sentReading = React.useRef(new Map<number, number>());
  const [pendingPhotoTask, setPendingPhotoTask] = React.useState<number | null>(
    null,
  );

  /**
   * The task `imageUpload` last worked on. The hook holds one upload's state, so
   * its url, busy flag and error belong to this task only, not to every photo row.
   */
  const [photoTask, setPhotoTask] = React.useState<number | null>(null);
  /** Photographs taken here, by task, shown until the platform's own link arrives. */
  const [localPhotos, setLocalPhotos] = React.useState<Record<number, string>>(
    {},
  );

  const tasks = run?.tasks ?? [];

  const imageUpload = useImageUpload();

  /** Capture, upload, then write the key. Cancel or failure just ends it. */
  async function takePhoto(task: RunTask) {
    setPendingPhotoTask(task.id);
    setPhotoTask(task.id);
    try {
      const uploaded = await imageUpload.upload(task.id);
      if (uploaded) {
        setLocalPhotos((current) => ({ ...current, [task.id]: uploaded.url }));
        writeAnswer(task, { image_key: uploaded.key });
      }
    } catch {
      // The hook has recorded the failure; the row shows it.
    } finally {
      setPendingPhotoTask(null);
    }
  }

  const answered = tasks.filter((task) => task.answered_at !== null);
  // Shown answered on the row, but still on the phone (TODO B27).
  const waiting = answered.filter((task) => waitingIds.has(task.id)).length;
  const unanswered = tasks.filter((task) => task.answered_at === null);
  const complete = tasks.length > 0 && unanswered.length === 0;

  const gone = Boolean(run && closed && !isSupervisor);
  const missing = query.isError && !run && isNotFound(query.error);
  // A push meant for someone else (403) is told apart from one that is gone (404).
  const stray = query.isError && !run && isForbidden(query.error);
  React.useEffect(() => {
    if (gone && run) {
      setNotice(format(t('home.closed'), { name: run.checklist_name }));
      router.replace('/home');
    } else if (missing || stray) {
      setNotice(t(stray ? 'ntf.stray' : 'run.gone'));
      router.replace('/home');
    }
  }, [gone, missing, stray, run, router, setNotice, t]);

  if (!me) {
    if (meError && isSessionExpired(meErr)) return <ExpiredSessionRedirect />;
    return null;
  }
  if (gone || missing || stray) return null;

  const title = run?.checklist_name ?? name ?? '';
  const outletName = run?.outlet_name ?? outlet;

  function limitOf(task: RunTask): string | undefined {
    const unit = task.unit ?? '';
    const { min_value: min, max_value: max } = task;
    if (min !== null && max !== null) {
      return format(t('run.range'), {
        min: signed(min),
        max: signed(max),
        unit,
      }).trim();
    }
    if (max !== null)
      return format(t('run.max'), { max: signed(max), unit }).trim();
    if (min !== null)
      return format(t('run.min'), { min: signed(min), unit }).trim();
    return undefined;
  }

  function answerOf(task: RunTask): AnswerView | undefined {
    if (task.answered_at === null) return undefined;
    if (task.answer_type === 'IMAGE') {
      return { kind: 'photo', label: t('run.photo-taken') };
    }
    if (task.answer_type === 'BINARY') {
      return task.answer_bool
        ? { kind: 'yes', label: t('run.yes'), comment: task.comment }
        : { kind: 'no', label: t('run.no'), comment: task.comment };
    }
    // An answer the platform has not taken yet (queued or on its way) has no
    // `answered_by`, and its `outcome` still belongs to the reading before it.
    // Its flag is worked out from the reading shown, as the comment rule is
    // (B35); a landed answer keeps the platform's verdict.
    const reading = task.answer_number ?? 0;
    const inRange =
      task.answered_by === null
        ? !(
            (task.min_value !== null && reading < task.min_value) ||
            (task.max_value !== null && reading > task.max_value)
          )
        : task.outcome !== 'FAIL';
    return {
      kind: 'reading',
      value: `${signed(task.answer_number ?? 0)} ${task.unit ?? ''}`.trim(),
      inRange,
      rangeLabel: t(inRange ? 'run.in-range' : 'run.out-of-range'),
      limit: limitOf(task),
      comment: task.comment,
    };
  }

  function attributionOf(task: RunTask): string | undefined {
    if (!task.answered_by || !task.answered_at) return undefined;
    const who =
      task.answered_by.id === me!.user.id
        ? t('run.you')
        : task.answered_by.full_name;
    return `${who} · ${clockTime(task.answered_at)}`;
  }

  function setChangingFor(task: RunTask, on: boolean) {
    setChanging((current) => {
      const next = new Set(current);
      if (on) next.add(task.id);
      else next.delete(task.id);
      return next;
    });
  }

  function startChange(task: RunTask) {
    if (task.answer_type === 'NUMBER' && task.answer_number !== null) {
      setDrafts((current) => ({
        ...current,
        [task.id]: String(task.answer_number),
      }));
    }
    setRowErrors((current) => ({ ...current, [task.id]: null }));
    setChangingFor(task, true);
  }

  function keepAnswer(task: RunTask) {
    setDrafts((current) => {
      const { [task.id]: _dropping, ...rest } = current;
      return rest;
    });
    setRowErrors((current) => ({ ...current, [task.id]: null }));
    setChangingFor(task, false);
  }

  /**
   * Hands the answer to the write queue and returns at once. Offline, the
   * mutation is paused and its promise would not settle until the signal came
   * back, so nothing here waits for it: the row shows the answer (optimistic)
   * and counts as waiting to send. A refusal later puts the row back into
   * editing, with its message.
   */
  function writeAnswer(
    task: RunTask,
    request: {
      answer_bool?: boolean;
      answer_number?: number;
      image_key?: string;
      comment?: string | null;
    },
  ): boolean {
    const verify = isSupervisor ? false : true;
    if (!verify) return false;
    setRowErrors((current) => ({ ...current, [task.id]: null }));
    setChangingFor(task, false);
    answer.mutate(
      { taskId: task.id, request },
      {
        onSuccess: () => {
          if (sentReading.current.get(task.id) === request.answer_number) {
            sentReading.current.delete(task.id);
          }
        },
        onError: (error) => {
          // Let the same reading be sent again once it has failed.
          sentReading.current.delete(task.id);
          // A lost reply is not a failure: the answer stays on the row as
          // "Waiting to send" and is sent again (TODO B20). Only a refusal
          // reopens the row.
          if (!(error instanceof ApiError)) return;
          // The platform's message is English only; say it in the person's language.
          const message = t('run.write-failed');
          setRowErrors((current) => ({ ...current, [task.id]: { message } }));
          if (request.answer_number !== undefined) {
            setDrafts((current) => ({
              ...current,
              [task.id]: String(request.answer_number),
            }));
          }
          setChangingFor(task, true);
        },
      },
    );
    return true;
  }

  async function answerBinary(task: RunTask, value: boolean) {
    if (task.answer_bool === value) {
      keepAnswer(task);
      return;
    }
    if (value) {
      // An earlier comment stays under the new answer (bundle: changedKeptComment).
      writeAnswer(task, { answer_bool: true });
      return;
    }
    // A No always needs its reason (Model §6, FE Spec §3.3).
    setSheetAnswer({ answer_bool: false });
    setSheetFor(task.id);
  }

  async function answerReading(task: RunTask) {
    const draft = drafts[task.id] ?? '';
    const parsed = parseReading(draft);
    if (parsed === null) return;
    if (task.answered_at !== null && parsed === task.answer_number) {
      keepAnswer(task);
      return;
    }
    // `task` is this render's copy: the optimistic answer lands only after
    // onMutate's await, so a second submit straight after the first (a double
    // tap, Done then Save) still sees the old row. One reading, one write.
    if (sentReading.current.get(task.id) === parsed) return;
    const { min_value: min, max_value: max } = task;
    const fails =
      (min !== null && parsed < min) || (max !== null && parsed > max);
    if (fails) {
      // Ask for the reason in the same interaction (FE Spec §3.3).
      setSheetAnswer({ answer_number: parsed });
      setSheetFor(task.id);
      return;
    }
    if (writeAnswer(task, { answer_number: parsed, comment: null })) {
      sentReading.current.set(task.id, parsed);
    }
  }

  async function saveComment(task: RunTask, text: string) {
    const written = writeAnswer(task, {
      ...sheetAnswer,
      comment: text,
    });
    if (written && sheetAnswer.answer_number !== undefined) {
      sentReading.current.set(task.id, sheetAnswer.answer_number);
    }
    if (written) {
      setDrafts((current) => {
        const { [task.id]: _dropping, ...rest } = current;
        return rest;
      });
    }
    setSheetFor(null);
    setSheetAnswer({});
  }

  function jumpToFirstUnanswered() {
    const first = unanswered[0];
    const y = first ? rowY.current.get(first.id) : undefined;
    if (y !== undefined) {
      scrollRef.current?.scrollTo({ y: listY.current + y - 8, animated: true });
    }
  }

  const unansweredLabel =
    unanswered.length === 1
      ? t('run.not-answered-count.one')
      : format(t('run.not-answered-count.many'), {
          n: String(unanswered.length),
        });

  const showCard = Boolean(closeIso) && !(query.isError && !run);
  // Never loaded and offline: the fetch is paused until the signal returns,
  // so placeholder rows would never fill in. Say why instead (B36).
  const waitingForSignal = !run && query.isPaused;
  const isAnswering = !isSupervisor && !closed && !notOpenYet;

  return (
    <PushedScreen title={title} backHref="/home" scrollRef={scrollRef}>
      {outletName ? (
        <Text className="font-sans-medium -mt-2 mb-3 px-5 text-[14px]">
          {outletName}
        </Text>
      ) : null}

      {query.isError ? (
        <RetryBanner
          message={t('common.offline')}
          retryLabel={t('common.retry')}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      ) : null}

      {waitingForSignal ? (
        <View className="mx-4 mb-3">
          <Banner tone="notice" message={t('run.offline-not-loaded')} />
        </View>
      ) : null}

      {notOpenYet && openIso ? (
        <View className="mx-4 mb-3">
          <Banner
            tone="notice"
            message={format(t('run.not-open-yet'), {
              time: clockTime(openIso),
            })}
          />
        </View>
      ) : null}

      {showCard && closeIso ? (
        <RunProgressCard
          closes={countdown.label || closedLabelOf(closeIso, now, t, clockTime)}
          progressLabel={
            run
              ? `${format(t('run.answered'), {
                  n: String(answered.length),
                  total: String(tasks.length),
                })}${complete ? ` · ${t('home.complete')}` : ''}`
              : ''
          }
          value={answered.length - waiting}
          pending={waiting}
          pendingLabel={format(t('home.waiting'), { n: String(waiting) })}
          total={tasks.length}
        >
          {/* Only for whoever can still change them, never a watching manager (TODO B6). */}
          {complete && isAnswering && closeIso ? (
            <Text className="text-muted-foreground mt-2 px-1 text-[13px]">
              {format(t('run.you-can-change'), {
                time: clockTime(closeIso),
              })}
            </Text>
          ) : null}
          {isSupervisor && run ? (
            <View className="mt-2 items-start gap-2 px-1">
              {closed ? null : (
                <View className="flex-row items-start gap-1.5">
                  <Eye className="text-foreground mt-0.5 size-4 shrink-0" />
                  <Text className="font-sans-medium min-w-0 flex-1 text-[13px] leading-snug">
                    {t('run.watching')}
                  </Text>
                </View>
              )}
              {unanswered.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${unansweredLabel}. ${t('run.jump')}`}
                  onPress={jumpToFirstUnanswered}
                  className="border-input-edge bg-card active:bg-accent min-h-11 justify-center rounded-full border px-3.5"
                >
                  <Text className="font-sans-semibold text-[13px]">
                    {unansweredLabel}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </RunProgressCard>
      ) : null}

      {closed && isSupervisor && run ? (
        <View className="mx-4 mb-3">
          <Banner
            tone="notice"
            message={format(t('run.closed-at'), {
              name: run.checklist_name,
              time: clockTime(run.window_close),
            })}
          />
        </View>
      ) : null}

      {!run && !query.isError && !waitingForSignal ? (
        <TaskRowsSkeleton rows={5} />
      ) : run ? (
        <View
          onLayout={(e) => {
            listY.current = e.nativeEvent.layout.y;
          }}
          className="shadow-card border-border bg-card mx-4 overflow-hidden rounded-3xl border"
        >
          {run.tasks.map((task, index) => {
            const answerView = answerOf(task);
            const open = task.answered_at === null;
            const rowError = rowErrors[task.id];
            const isImage = task.answer_type === 'IMAGE';
            const isReading = task.answer_type === 'NUMBER';
            const isBinary = task.answer_type === 'BINARY';
            const sheetOpen = sheetFor === task.id;
            const editing = isAnswering && !open && changing.has(task.id);
            const showControl = isAnswering && (open || editing);

            return (
              <View key={task.id}>
                <TaskRow
                  first={index === 0}
                  position={task.position}
                  text={task.text}
                  answer={
                    answerView && !editing ? (
                      <AnswerDisplay {...answerView} />
                    ) : undefined
                  }
                  attribution={attributionOf(task)}
                  pendingLabel={
                    !open && waitingIds.has(task.id)
                      ? t('run.waiting-row')
                      : undefined
                  }
                  notAnsweredLabel={
                    isSupervisor && open ? t('run.not-answered') : undefined
                  }
                  onLayout={(y) => rowY.current.set(task.id, y)}
                >
                  {isImage && !open && !editing ? (
                    task.image_url || localPhotos[task.id] ? (
                      <PhotoThumb
                        url={(task.image_url || localPhotos[task.id])!}
                      />
                    ) : null
                  ) : null}
                  {isImage && !open ? (
                    <AiVerdict outcome={task.outcome} />
                  ) : null}
                  {isAnswering && !open && !editing ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => startChange(task)}
                      className="border-input-edge bg-card active:bg-accent mt-2 min-h-10 flex-row items-center self-start rounded-full border px-3.5"
                    >
                      <Text className="font-sans-semibold text-[13px]">
                        {t('run.change')}
                      </Text>
                    </Pressable>
                  ) : null}
                  {showControl ? (
                    <View className="mt-2 gap-2">
                      {isBinary ? (
                        <YesNo
                          answer={task.answer_bool}
                          onAnswer={(value) => void answerBinary(task, value)}
                        />
                      ) : null}
                      {isReading ? (
                        <ReadingField
                          draft={drafts[task.id] ?? ''}
                          unit={task.unit}
                          limit={limitOf(task)}
                          error={rowError?.message}
                          savedValue={editing ? task.answer_number : null}
                          onDraftChange={(text) =>
                            setDrafts((current) => ({
                              ...current,
                              [task.id]: text,
                            }))
                          }
                          onSubmit={() => void answerReading(task)}
                        />
                      ) : null}
                      {isImage ? (
                        <PhotoRow
                          url={task.image_url || localPhotos[task.id]}
                          uploading={
                            pendingPhotoTask === task.id ||
                            (photoTask === task.id && imageUpload.uploading)
                          }
                          failed={
                            Boolean(rowError) ||
                            (photoTask === task.id &&
                              Boolean(imageUpload.error))
                          }
                          onCapture={() => void takePhoto(task)}
                          onRetake={() => void takePhoto(task)}
                        />
                      ) : null}
                      {editing ? (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => keepAnswer(task)}
                          className="border-input-edge bg-card active:bg-accent min-h-10 flex-row items-center self-start rounded-full border px-3.5"
                        >
                          <Text className="font-sans-semibold text-[13px]">
                            {t('run.keep')}
                          </Text>
                        </Pressable>
                      ) : null}
                      {!isImage && rowError?.message ? (
                        <Banner tone="error" message={rowError.message} />
                      ) : null}
                    </View>
                  ) : null}
                </TaskRow>
                {sheetOpen ? (
                  <CommentSheet
                    visible={sheetOpen}
                    title={task.text}
                    context={limitOf(task)}
                    initialValue={task.comment ?? ''}
                    key={`sheet-${task.id}-${sheetAnswer.answer_bool ?? ''}`}
                    onClose={() => setSheetFor(null)}
                    onSave={(comment) => void saveComment(task, comment)}
                  />
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}
    </PushedScreen>
  );
}

function closedLabelOf(
  closeIso: string,
  now: number,
  t: ReturnType<typeof useT>,
  clockTime: (iso: string) => string,
): string {
  return format(
    t(dayKey(closeIso, now, 'home.closes', 'home.closes-tomorrow')),
    { time: clockTime(closeIso) },
  );
}

function isForbidden(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    (error as { status: number }).status === 403
  );
}

function isNotFound(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    (error as { status: number }).status === 404
  );
}
