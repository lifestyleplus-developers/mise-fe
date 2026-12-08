import { format, useT } from '@/shared/i18n';
import { create } from 'zustand';

type ChecklistNotice =
  { kind: 'archived'; name: string } | { kind: 'created'; name: string };

type ChecklistNoticeStore = {
  notice: ChecklistNotice | null;
  setNotice: (notice: ChecklistNotice) => void;
  clearNotice: () => void;
};

/**
 * What the admin list shows once after a change made on another screen: the
 * editor archives a checklist and goes back, or the New checklist screens
 * create one and land here, and the list says so.
 */
export const useChecklistNotice = create<ChecklistNoticeStore>((set) => ({
  notice: null,
  setNotice: (notice) => set({ notice }),
  clearNotice: () => set({ notice: null }),
}));

const NOTICE_KEY = {
  archived: 'checklists.archived-done',
  created: 'checklists.created-done',
} as const;

/** The notice as text in the current language, or null. */
export function useChecklistNoticeText(): string | null {
  const notice = useChecklistNotice((state) => state.notice);
  const t = useT();
  return notice
    ? format(t(NOTICE_KEY[notice.kind]), { name: notice.name })
    : null;
}
