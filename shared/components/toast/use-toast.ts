import * as React from 'react';

import { useToastStore, type ToastInput } from './toast-store';

type BridgeToast = Omit<ToastInput, 'id' | 'onClose' | 'onPress' | 'action'> & {
  action?: { label: string; disabled?: boolean; onPress: () => void };
  onClose?: () => void;
  onPress?: () => void;
  /** Restarts the countdown when it changes, even if the text did not. */
  resetKey?: string | number;
};

/**
 * Keeps one toast in step with a component: raised when it mounts, updated as
 * its props change, taken down when it unmounts. This is what lets the old
 * inline banners (and their `state && <Banner />` call sites) keep working
 * while the message appears as a popup.
 */
function useBridgeToast(toast: BridgeToast) {
  const id = React.useId();
  const upsert = useToastStore((state) => state.upsert);
  const remove = useToastStore((state) => state.remove);

  // The latest callbacks, so a changing function never restarts the countdown.
  const latest = React.useRef(toast);
  React.useEffect(() => {
    latest.current = toast;
  });

  const { tone, message, detail, duration, closable, icon, resetKey } = toast;
  const actionLabel = toast.action?.label;
  const actionDisabled = toast.action?.disabled;

  // New content: raise it (or replace it) and restart the countdown.
  React.useEffect(() => {
    const current = latest.current;
    upsert(
      {
        id,
        tone,
        message,
        detail,
        icon,
        duration,
        closable,
        action: current.action
          ? {
              label: current.action.label,
              disabled: current.action.disabled,
              onPress: () => latest.current.action?.onPress(),
            }
          : undefined,
        onClose: () => latest.current.onClose?.(),
        onPress: current.onPress ? () => latest.current.onPress?.() : undefined,
      },
      true,
    );
  }, [
    id,
    upsert,
    tone,
    message,
    detail,
    icon,
    duration,
    closable,
    resetKey,
    actionLabel,
  ]);

  // Only the action's disabled state changed: update without a new countdown.
  React.useEffect(() => {
    const current = latest.current;
    if (!current.action) return;
    upsert(
      {
        id,
        tone,
        message,
        detail,
        icon,
        duration,
        closable,
        action: {
          label: current.action.label,
          disabled: actionDisabled,
          onPress: () => latest.current.action?.onPress(),
        },
        onClose: () => latest.current.onClose?.(),
        onPress: current.onPress ? () => latest.current.onPress?.() : undefined,
      },
      false,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actionDisabled]);

  React.useEffect(() => () => remove(id), [id, remove]);
}

export { useBridgeToast };
export type { BridgeToast };
