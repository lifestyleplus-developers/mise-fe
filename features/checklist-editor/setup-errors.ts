import { ApiError } from '@/shared/api/client';
import {
  API_ERROR_CODE,
  type CreateChecklistWithSetupRequest,
} from '@/shared/api/types';

/**
 * What a failed "Create checklist" means for the screen. Nothing was saved in
 * any case, so the admin can fix it and tap again.
 */
export type SetupFailure =
  /** An outlet can't be added: archived, gone, or listed twice. */
  | { kind: 'outlet'; outletId: number }
  /** An outlet's managers: someone can't be a manager now, or none is ticked. */
  | { kind: 'managers'; outletId: number }
  /** A task the platform refused; `index` counts from 0. */
  | { kind: 'task'; index: number }
  /** The window runs into the next run. */
  | { kind: 'overlap' }
  /** The name or schedule was refused. */
  | { kind: 'schedule' }
  /** The caller is no longer an admin or owner. */
  | { kind: 'forbidden' }
  /** Not sent, or no answer. */
  | { kind: 'failed' };

/**
 * Sorts a failed POST /checklists/with-setup by the field the platform names,
 * e.g. `outlets.1.cl_admin_ids` or `tasks.0.text`. The place is read against
 * `request`, the body that was sent, not the checklist as it is now: the admin
 * may have changed it since.
 */
export function classifySetupError(
  error: unknown,
  request: CreateChecklistWithSetupRequest,
): SetupFailure {
  if (!(error instanceof ApiError)) return { kind: 'failed' };
  const { status, body } = error;
  if (status === 403) return { kind: 'forbidden' };
  if (
    status === 409 &&
    body.error.code === API_ERROR_CODE.WINDOW_OVERLAPS_NEXT_PERIOD
  ) {
    return { kind: 'overlap' };
  }
  if (status !== 400) return { kind: 'failed' };

  const field = body.error.field ?? '';
  const outlet = /^outlets\.(\d+)(?:\.(\w+))?$/.exec(field);
  if (outlet) {
    const sent = request.outlets?.[Number(outlet[1])];
    if (!sent) return { kind: 'failed' };
    return outlet[2] === 'cl_admin_ids'
      ? { kind: 'managers', outletId: sent.outlet_id }
      : { kind: 'outlet', outletId: sent.outlet_id };
  }
  const task = /^tasks\.(\d+)(?:\.|$)/.exec(field);
  if (task) return { kind: 'task', index: Number(task[1]) };
  // `tasks` itself (none sent) cannot happen: the button stays off until there is one.
  if (field === 'tasks' || field === 'outlets') return { kind: 'failed' };
  return { kind: 'schedule' };
}
