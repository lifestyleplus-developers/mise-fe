import type {
  SpotCheckRun,
  SpotCheckRunCapture,
  MeResponse,
} from '@/shared/api/types';
import { canAdminister } from '@/shared/constants/roles';
import { format, useT } from '@/shared/i18n';
import * as React from 'react';

import { PhotoTile } from './photo-tile';
import { subjectName } from './spot-outcome';

/** The photographs this run holds, as the review screen shows them: read-only. */
export function captureTiles(
  capture: SpotCheckRunCapture,
  t: ReturnType<typeof useT>,
  time: (iso: string) => string,
) {
  const tiles: React.ReactNode[] = [];
  const photo = capture.photo;
  const earlier = capture.earlier_photos[capture.earlier_photos.length - 1];
  if (!photo) {
    tiles.push(
      <PhotoTile
        key={`${capture.position}-missing`}
        kind="missing"
        label={t('spot.not-taken')}
        sub={capture.prompt}
      />,
    );
  } else {
    const purged = photo.purged_at !== null;
    tiles.push(
      <PhotoTile
        key={`${capture.position}-photo`}
        kind={purged ? 'purged' : 'photo'}
        label={
          purged
            ? t('spot.purged')
            : format(t('spot.by-at'), {
                name: photo.captured_by.full_name,
                time: time(photo.captured_at),
              })
        }
        sub={capture.prompt}
        uri={photo.image_url}
      />,
    );
    if (earlier) {
      const earlierPurged = earlier.purged_at !== null;
      tiles.push(
        <PhotoTile
          key={`${capture.position}-earlier`}
          kind={earlierPurged ? 'purged' : 'replaced'}
          label={
            earlierPurged
              ? t('spot.purged')
              : format(t('spot.replaced'), {
                  name: earlier.captured_by.full_name,
                  time: time(earlier.captured_at),
                })
          }
          uri={earlier.image_url}
        />,
      );
    }
  }
  return tiles;
}

/** "Priya N. (staff)" or "Walk-in chiller (area)". */
export function subjectLine(run: SpotCheckRun, t: ReturnType<typeof useT>) {
  if (!run.subject) return '';
  return format(
    t(
      run.subject.type === 'STAFF'
        ? 'spot.subject-is-staff'
        : 'spot.subject-is-area',
    ),
    { name: subjectName(run) },
  );
}

/** Who sent the photographs this run was judged on, each once, in the order sent. */
export function photographers(captures: readonly SpotCheckRunCapture[]) {
  const names: string[] = [];
  const sorted = captures
    .flatMap((capture) => (capture.photo ? [capture.photo] : []))
    .sort((a, b) => a.captured_at.localeCompare(b.captured_at));
  for (const photo of sorted) {
    const name = photo.captured_by.full_name;
    if (!names.includes(name)) names.push(name);
  }
  return names;
}

/**
 * Whether this person may override the run's results: head office, or the run's own
 * manager (the platform's `require_override`).
 */
export function canOverrideRun(
  me: MeResponse | undefined,
  run: SpotCheckRun,
): boolean {
  return (
    !!me &&
    (canAdminister(me.user.tenant_role) || run.manager?.id === me.user.id)
  );
}
