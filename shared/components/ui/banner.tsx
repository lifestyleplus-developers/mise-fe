import { useBridgeToast } from '@/shared/components/toast/use-toast';
import * as React from 'react';

type BannerProps = {
  tone: 'error' | 'notice';
  message: string;
  detail?: string;
  icon?: React.ComponentType<{ className?: string }>;
  /** Called when the person closes the popup or it times out. */
  onDismiss?: () => void;
  /** Makes the popup tappable; it closes when tapped. */
  onPress?: () => void;
  /** @deprecated The popup's close button has a fixed label. */
  dismissLabel?: string;
  /** How long the popup stays, in ms. Errors stay longer than notices. */
  duration?: number;
  /** Restarts the countdown when it changes, even if the text did not. */
  resetKey?: string | number;
};

/**
 * Shows its message as a popup (toast) rather than inline. Mount it while the
 * message applies and unmount it when it does not: it raises the toast on
 * mount, updates it as the props change and removes it on unmount. It draws
 * nothing in the layout.
 */
function Banner({
  tone,
  message,
  detail,
  icon,
  onDismiss,
  onPress,
  duration,
  resetKey,
}: BannerProps) {
  useBridgeToast({
    tone,
    message,
    detail,
    icon,
    duration: duration ?? (tone === 'error' ? 6000 : 4000),
    closable: true,
    onClose: onDismiss,
    onPress,
    resetKey,
  });
  return null;
}

export { Banner };
export type { BannerProps };
