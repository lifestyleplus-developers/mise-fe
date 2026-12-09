import { ReviewScreen } from '@/features/spot-checks/review-screen';
import { useLocalSearchParams } from 'expo-router';

export default function ReviewRunRoute() {
  const { runId } = useLocalSearchParams<{ runId: string }>();
  return <ReviewScreen runId={Number(runId)} />;
}
