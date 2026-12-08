import { useMutation, type Mutation } from '@tanstack/react-query';

import { api } from '@/shared/api/client';
import { ApiError } from '@/shared/api/http';
import { queryClient } from '@/shared/api/query-client';
import { retryLostReply, useQueuedWrites } from '@/shared/api/query-helpers';
import type {
  AnswerTaskRequest,
  Run,
  RunDetail,
  RunTask,
} from '@/shared/api/types';

/**
 * PATCH /run-tasks/{id} — its defaults, so a paused (queued) mutation can be
 * replayed after the app restarts (AGENTS.md: setMutationDefaults at the
 * point the mutation is defined).
 */
export type AnswerTaskVariables = {
  taskId: number;
  request: AnswerTaskRequest;
};

const answerTaskMutationFn = ({
  taskId,
  request,
}: AnswerTaskVariables): Promise<RunTask> =>
  api.runTasks.answer(taskId, request);

export const ANSWER_KEY = ['run-tasks', 'answer'] as const;

queryClient.setMutationDefaults(ANSWER_KEY, {
  mutationFn: answerTaskMutationFn,
  retry: retryLostReply,
  // A replayed mutation has no hook around it, so it does not know its run:
  // find the cached run that holds this task and update that one.
  onSuccess: (task: RunTask) => {
    for (const [key, run] of queryClient.getQueriesData<RunDetail>({
      queryKey: ['runs'],
    })) {
      if (run?.tasks?.some((candidate) => candidate.id === task.id)) {
        applyAnswer(key[1] as number, task);
      }
    }
  },
});

type AnyMutation = Mutation<unknown, Error, unknown, unknown>;

/** An answer write that has not landed: queued, in flight, or failed in transit. */
function isUnsettled(mutation: AnyMutation): boolean {
  const { status, error } = mutation.state;
  if (status === 'pending') return true;
  return status === 'error' && !(error instanceof ApiError);
}

/**
 * The answer writes not yet landed when a run fetch starts. Taken before the
 * request goes out, so one that lands while the fetch is on its way is still
 * known when the (older) reply arrives.
 */
export function unsettledAnswers(): AnyMutation[] {
  return queryClient
    .getMutationCache()
    .findAll({ mutationKey: ANSWER_KEY })
    .filter(isUnsettled)
    .sort((a, b) => a.state.submittedAt - b.state.submittedAt);
}

/**
 * A fetched run with the phone's own answers laid back over it (TODO B31). The
 * platform's copy can be older than an answer still queued or on its way, and
 * would wipe it from the row. Per write, as it stands now:
 * - landed: the platform's reply for that task, which the fetch may predate;
 * - refused: nothing, the platform's copy is the truth;
 * - still waiting: the answer as sent, exactly as the optimistic update shows it.
 */
export function overlayAnswers(
  run: RunDetail,
  writes: AnyMutation[],
): RunDetail {
  let tasks = run.tasks;
  for (const write of writes) {
    const { taskId, request } = write.state.variables as AnswerTaskVariables;
    if (!tasks.some((task) => task.id === taskId)) continue;
    const { status, error, data, submittedAt } = write.state;
    if (status === 'error' && error instanceof ApiError) continue;
    tasks = tasks.map((task) => {
      if (task.id !== taskId) return task;
      if (status === 'success') return data as RunTask;
      return {
        ...task,
        ...request,
        answered_by: null,
        answered_at: new Date(submittedAt).toISOString(),
      };
    });
  }
  return tasks === run.tasks ? run : { ...run, tasks };
}

/**
 * Keeps this run's row in the runs list in step with its detail. Home reads the
 * list, stays mounted behind the run screen, and is not refetched on going
 * back, so without this its progress bar would stay where it was. Only the one
 * row's count changes; a list not cached is left alone.
 */
function syncListedRun(runId: number): void {
  const run = queryClient.getQueryData<RunDetail>(['runs', runId]);
  if (!run) return;
  const answeredCount = Math.min(
    run.total_tasks,
    run.tasks.filter((candidate) => candidate.answered_at !== null).length,
  );
  queryClient.setQueryData<Run[]>(['runs'], (runs) =>
    runs?.map((listed) =>
      listed.id === runId
        ? { ...listed, answered_count: answeredCount }
        : listed,
    ),
  );
}

function applyAnswer(runId: number, task: RunTask): void {
  queryClient.setQueryData<RunDetail>(['runs', runId], (run) =>
    run
      ? {
          ...run,
          answered_count: Math.min(
            run.total_tasks,
            run.tasks.filter((candidate) => candidate.answered_at !== null)
              .length,
          ),
          tasks: run.tasks.map((candidate) =>
            candidate.id === task.id ? task : candidate,
          ),
        }
      : run,
  );
  syncListedRun(runId);
}

/** One answer, written as it is given — there is no submit endpoint (§7). */
export function useAnswerTask(runId: number) {
  return useMutation<
    RunTask,
    Error,
    AnswerTaskVariables,
    { previous: RunDetail | undefined }
  >({
    mutationKey: ANSWER_KEY,
    networkMode: 'online',
    mutationFn: answerTaskMutationFn,
    onMutate: async ({ taskId, request }) => {
      // A refetch already in flight would land after this and overwrite the
      // optimistic answer with the platform's older copy.
      await queryClient.cancelQueries({ queryKey: ['runs', runId] });
      // Optimistic: the row shows the answer (or its pending part) at once.
      const previous = queryClient.getQueryData<RunDetail>(['runs', runId]);
      queryClient.setQueryData<RunDetail>(['runs', runId], (run) =>
        run
          ? {
              ...run,
              tasks: run.tasks.map((candidate) =>
                candidate.id === taskId
                  ? {
                      ...candidate,
                      ...request,
                      answered_by: null,
                      answered_at: new Date().toISOString(),
                    }
                  : candidate,
              ),
            }
          : run,
      );
      syncListedRun(runId);
      return { previous };
    },
    onError: (error, { taskId }, context) => {
      // Only a refusal is rolled back. A write that never arrived stays on the
      // row as answered, waiting to send.
      if (!(error instanceof ApiError)) return;
      // Put back this task's row only: other answers sent meanwhile stay.
      const before = context?.previous?.tasks.find(
        (candidate) => candidate.id === taskId,
      );
      if (before) {
        queryClient.setQueryData<RunDetail>(['runs', runId], (run) =>
          run
            ? {
                ...run,
                tasks: run.tasks.map((candidate) =>
                  candidate.id === taskId ? before : candidate,
                ),
              }
            : run,
        );
        syncListedRun(runId);
      }
      // Settle on what the platform holds.
      void queryClient.invalidateQueries({ queryKey: ['runs', runId] });
    },
    onSuccess: (task) => {
      applyAnswer(runId, task);
    },
  });
}

/**
 * The tasks whose answer is held on the phone: paused while offline, or failed
 * in transit and awaiting a retry. Both are "waiting to send" (FE Spec §6, §8),
 * distinct from saved and from refused — a queued No counts once. A write
 * simply in flight is not listed. Re-renders as the queue changes.
 */
export function useWaitingAnswers(): ReadonlySet<number> {
  const writes = useQueuedWrites<AnswerTaskVariables>(ANSWER_KEY, (variables) =>
    String(variables.taskId),
  );
  return new Set(
    writes
      .filter((write) => write.kind === 'waiting' && !write.inFlight)
      .map((write) => write.variables.taskId),
  );
}
