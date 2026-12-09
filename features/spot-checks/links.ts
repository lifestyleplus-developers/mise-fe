import type { Href } from 'expo-router';

/** One run's capture screen, opened from the landing list of active checks. */
export function spotCheckCaptureHref(runId: number): Href {
  return { pathname: '/spot-checks/capture/[runId]', params: { runId } };
}

/** One run's results and review. */
export function spotCheckResultsHref(runId: number): Href {
  return { pathname: '/spot-checks/results/[runId]', params: { runId } };
}

/** One run's review items, decided one at a time. */
export function spotCheckReviewHref(runId: number): Href {
  return { pathname: '/spot-checks/review/[runId]', params: { runId } };
}

/** A check in the editor. */
export function spotCheckEditHref(id: number): Href {
  return { pathname: '/spot-checks/checks/[id]', params: { id } };
}
