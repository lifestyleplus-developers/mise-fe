import type { Href } from 'expo-router';

import {
  spotCheckResultsHref,
  spotCheckRunHref,
} from '@/features/spot-checks/links';

/** What the platform sends with a push (API Contract §14). Anything may be missing. */
export type PushData = {
  type?: unknown;
  run_id?: unknown;
  session_id?: unknown;
  assignment_id?: unknown;
  config_id?: unknown;
  incident_id?: unknown;
  outlet_id?: unknown;
};

/** Pushes that give the person a new role: `me` is stale until it is fetched again. */
const ACCESS_CHANGES = new Set([
  'cl_admin_added',
  'cl_imp_added',
  'attendance_manager_added',
  'spot_check_manager_added',
]);

export function changesAccess(data: PushData | null | undefined): boolean {
  return typeof data?.type === 'string' && ACCESS_CHANGES.has(data.type);
}

function runHref(data: PushData): Href {
  const runId = idOf(data.run_id);
  return runId === null
    ? '/home'
    : { pathname: '/runs/[id]', params: { id: runId } };
}

/** A positive whole number, or null. The payload is untrusted: never build a route from it as-is. */
function idOf(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
    ? value
    : null;
}

/**
 * Where a tap goes (FE Spec §8). A push whose id is missing or malformed opens
 * the module's list instead, so a tap never lands on a blank screen. A type this
 * app does not know opens nothing.
 */
export function targetFromPush(data: PushData | null | undefined): Href | null {
  switch (data?.type) {
    case 'run_opened':
    case 'run_closing':
    case 'run_closing_supervisor':
    case 'photo_failed':
      return runHref(data);
    case 'cl_admin_added': {
      const assignmentId = idOf(data.assignment_id);
      return assignmentId === null
        ? '/home'
        : {
            pathname: '/assignments/[id]/members',
            params: { id: assignmentId },
          };
    }
    case 'cl_imp_added':
      return '/home';
    case 'attendance_manager_added':
      return '/attendance';
    case 'spot_check_manager_added':
      return '/spot-checks';
    case 'incident_raised': {
      const incidentId = idOf(data.incident_id);
      return incidentId === null
        ? '/issues'
        : { pathname: '/issues/[id]', params: { id: incidentId } };
    }
    case 'spot_check_needs_review':
    case 'spot_check_missed': {
      const runId = idOf(data.run_id);
      return runId === null ? '/spot-checks' : spotCheckResultsHref(runId);
    }
    case 'attendance_session_opened':
    case 'attendance_session_closing': {
      const sessionId = idOf(data.session_id);
      return sessionId === null
        ? '/attendance'
        : { pathname: '/attendance', params: { session: String(sessionId) } };
    }
    case 'spot_check_revealed':
    case 'spot_check_closing': {
      const runId = idOf(data.run_id);
      return runId === null ? '/spot-checks' : spotCheckRunHref(runId);
    }
    default:
      return null;
  }
}
