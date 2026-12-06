import { whenLabel } from '@/features/home/home-format';
import {
  Badge,
  CardError,
  CardNote,
  CardSkeleton,
  ListCard,
  Tile,
} from '@/features/home/overview-ui';
import { useHomeIssues } from '@/features/home/use-home-reports';
import { scorePercent } from '@/features/issues/issue-card';
import { TAB } from '@/features/shell/tabs';
import { Text } from '@/shared/components/ui/text';
import { format, useT } from '@/shared/i18n';
import { cn } from '@/shared/lib/utils';
import { useNow } from '@/shared/lib/use-now';
import { useLanguageStore } from '@/shared/stores/language-store';
import { useRouter } from 'expo-router';
import { ChevronRight, Flag } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

/** How many issues the card lists before "See all". */
const SHOWN = 3;

/**
 * Needs attention: the three newest open issues at every outlet, each opening
 * the issue, and "See all" to the Issues tab when there are more.
 */
export function NeedsAttentionCard() {
  const t = useT();
  const router = useRouter();
  const now = useNow();
  const language = useLanguageStore((state) => state.language);
  const issues = useHomeIssues();
  const title = t('home.attn.title');

  if (issues.isPending) return <CardSkeleton rows={3} />;
  if (!issues.data) {
    return (
      <CardError
        title={title}
        retrying={issues.isRefetching}
        onRetry={() => void issues.refetch()}
      />
    );
  }

  const { results, count } = issues.data;
  return (
    <ListCard label={title}>
      {results.length === 0 ? (
        <CardNote>{t('home.attn.none')}</CardNote>
      ) : (
        results.slice(0, SHOWN).map((incident, index) => (
          <Pressable
            key={incident.id}
            accessibilityRole="button"
            accessibilityLabel={format(t('home.attn.open'), {
              name: incident.checklist.name,
              outlet: incident.outlet.name,
            })}
            onPress={() =>
              router.push({
                pathname: '/issues/[id]',
                params: { id: incident.id },
              })
            }
            className={cn(
              'active:bg-accent min-h-[52px] flex-row items-center gap-3 px-4 py-2.5',
              index > 0 && 'border-border border-t',
            )}
          >
            <Tile icon={Flag} />
            <View className="min-w-0 flex-1">
              <Text className="font-sans-semibold text-[15px] leading-snug">
                {incident.checklist.name}
              </Text>
              <Text className="text-muted-foreground mt-px text-[12px]">
                {`${incident.outlet.name} · ${whenLabel(
                  incident.window_close,
                  now,
                  language,
                  { today: t('home.today'), yesterday: t('home.yesterday') },
                )}`}
              </Text>
            </View>
            <Badge tone="bad">{scorePercent(incident.score)}</Badge>
            <ChevronRight className="text-muted-foreground size-4" />
          </Pressable>
        ))
      )}
      {count > SHOWN ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.navigate(`/${TAB.ISSUES}`)}
          className="border-border active:bg-accent min-h-11 items-center justify-center border-t"
        >
          <Text className="font-sans-semibold text-[13px]">
            {format(t('home.attn.see-all'), { n: String(count) })}
          </Text>
        </Pressable>
      ) : null}
    </ListCard>
  );
}
