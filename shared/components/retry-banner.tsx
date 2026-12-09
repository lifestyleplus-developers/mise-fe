import { useBridgeToast } from '@/shared/components/toast/use-toast';
import { WifiOff } from 'lucide-react-native';

type RetryBannerProps = {
  message: string;
  retryLabel: string;
  onRetry: () => void;
  /** Disables Retry while the retry itself is in flight. */
  retrying?: boolean;
};

/**
 * "Can't reach the server" with a Retry (FE Spec §3.2, Error state), shown as
 * a popup. It stays until the problem clears (the screen stops rendering it)
 * and has no close button, so a screen left empty by the failure always keeps
 * its way to try again.
 */
function RetryBanner({
  message,
  retryLabel,
  onRetry,
  retrying = false,
}: RetryBannerProps) {
  useBridgeToast({
    tone: 'warning',
    message,
    icon: WifiOff,
    duration: null,
    closable: false,
    action: { label: retryLabel, disabled: retrying, onPress: onRetry },
  });
  return null;
}

export { RetryBanner };
export type { RetryBannerProps };
