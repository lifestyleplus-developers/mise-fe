import { Banner, type BannerProps } from '@/shared/components/ui/banner';

type AutoDismissBannerProps = Omit<BannerProps, 'onDismiss'> & {
  onDismiss: () => void;
};

/** A notice popup that clears itself (and calls `onDismiss`) after `duration`. */
function AutoDismissBanner({
  duration = 5000,
  ...banner
}: AutoDismissBannerProps) {
  return <Banner {...banner} duration={duration} />;
}

export { AutoDismissBanner };
