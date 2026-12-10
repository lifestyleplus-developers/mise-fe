import { ApiError } from './http';
import type { MessageKey } from '@/shared/i18n';

type Translate = (key: MessageKey) => string;

/**
 * What a failed save tells the person. An answer from the platform is shown as
 * the platform worded it (it is already in the person's language and says what
 * to fix); only a call that got no answer at all says "Can't reach mise".
 */
export function failureReason(error: unknown, t: Translate): string {
  if (!(error instanceof ApiError)) return t('common.offline');
  const { code, message } = error.body.error;
  if (code.startsWith('http_') || !message) return t('common.server-error');
  return message;
}

/** "Couldn't save." followed by the reason. */
export function saveFailedText(error: unknown, t: Translate): string {
  return `${t('admin.save-failed')} ${failureReason(error, t)}`;
}
