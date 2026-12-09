import { effectiveOutcome } from '@/shared/lib/spot-outcome';
import type {
  SpotCheckCompletion,
  SpotCheckOutcome,
  SpotCheckResult,
  SpotCheckRun,
  SpotCheckVerdict,
} from '@/shared/api/types';

/** The name of a run's subject: authored content, shown as stored. */
export function subjectName(run: SpotCheckRun): string {
  if (!run.subject) return '';
  return run.subject.type === 'STAFF'
    ? run.subject.full_name
    : run.subject.name;
}

/** What the badge can say: the four outcomes, and "Not done" for a run that never got photos. */
export type OutcomeKind = SpotCheckOutcome | 'NOT_DONE';

export { effectiveOutcome };

/** A result still waiting on a person: needs review and no override yet. */
export function isReviewItem(
  result: Pick<SpotCheckResult, 'outcome' | 'overridden_to'>,
): boolean {
  return result.outcome === 'NEEDS_REVIEW' && result.overridden_to === null;
}

/** Counts across a run's results, by what each stands as now (an override counts as its override). */
export function tallyResults(
  results: Pick<SpotCheckResult, 'outcome' | 'overridden_to'>[],
) {
  const tally = { passed: 0, failed: 0, review: 0, overridden: 0, pending: 0 };
  for (const result of results) {
    if (result.overridden_to !== null) tally.overridden += 1;
    switch (effectiveOutcome(result)) {
      case 'PASS':
        tally.passed += 1;
        break;
      case 'FAIL':
        tally.failed += 1;
        break;
      case 'NEEDS_REVIEW':
        tally.review += 1;
        break;
      case 'PENDING_JUDGEMENT':
        tally.pending += 1;
        break;
    }
  }
  return tally;
}

/** The badge for a run as a whole when it has no results to show: only "Not done". */
export function runOutcomeKind(
  completion: SpotCheckCompletion | null,
): OutcomeKind | null {
  return completion === 'NOT_DONE' ? 'NOT_DONE' : null;
}

/** One closed run's badge, and what a PARTIAL run adds to its second line. */
export type RunBadgeInfo = {
  verdict: SpotCheckVerdict;
  /** How many results stand behind the word: to review for `review`, failed for `failed`; 0 otherwise. */
  count: number;
  /** A PARTIAL run's photographs, sent of asked ("2 of 4 photos"); null otherwise. */
  photos: { sent: number; total: number } | null;
};

/**
 * One closed run in a badge, the first that applies, as the platform's `run_verdict`
 * decides `?verdict=`: Assessing (a result still pending, or none written yet), N to
 * review, N failed, Not done (no photograph), Passed. An override counts as itself.
 * Null when the caller may not see this run's outcomes (`results` is null): it gets no
 * badge, as `?verdict=` never lists it for them.
 */
export function runBadge(
  run: Pick<SpotCheckRun, 'completion' | 'results' | 'captures'>,
): RunBadgeInfo | null {
  const results = run.results;
  if (results === null) return null;
  const photos =
    run.completion === 'PARTIAL' && run.captures
      ? {
          sent: run.captures.filter((capture) => capture.photo !== null).length,
          total: run.captures.length,
        }
      : null;
  const tally = tallyResults(results);
  // Closed before the platform wrote the results: the run reports its completion from
  // its photographs, but nothing has been judged yet.
  const unjudged = run.completion !== 'NOT_DONE' && results.length === 0;
  if (run.completion === null || tally.pending > 0 || unjudged) {
    return { verdict: 'assessing', count: 0, photos };
  }
  if (tally.review > 0)
    return { verdict: 'review', count: tally.review, photos };
  if (tally.failed > 0)
    return { verdict: 'failed', count: tally.failed, photos };
  if (run.completion === 'NOT_DONE') {
    return { verdict: 'not_done', count: 0, photos: null };
  }
  return { verdict: 'passed', count: 0, photos };
}
