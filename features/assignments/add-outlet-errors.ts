import { ApiError } from '@/shared/api/client';

/** What a failed "Add {outlet}" means for the screen. */
export type AddOutletFailure =
  /** Not sent, or no answer: the same tap can try again. */
  | 'saveFailed'
  /** The outlet was archived, or someone else added it meanwhile. */
  | 'outletUnavailable'
  /** Someone ticked was deactivated, or made owner, meanwhile. */
  | 'peopleChanged'
  /** The caller is no longer an admin or owner. */
  | 'forbidden'
  /** The checklist was archived or removed. */
  | 'gone';

/**
 * Sorts a failed save by the field the platform names: POST
 * /checklists/{id}/assignments/with-managers answers 400 on `outlet_id`,
 * `cl_admin_ids` or `checklist_id`.
 */
export function classifyAddOutletError(error: unknown): AddOutletFailure {
  if (!(error instanceof ApiError)) return 'saveFailed';
  const { status, body } = error;
  if (status === 403) return 'forbidden';
  if (status === 404) return 'gone';
  if (status === 400) {
    switch (body.error.field) {
      case 'outlet_id':
        return 'outletUnavailable';
      case 'cl_admin_ids':
        return 'peopleChanged';
      case 'checklist_id':
        return 'gone';
    }
  }
  return 'saveFailed';
}
