import { Text } from '@/shared/components/ui/text';
import { format, useT } from '@/shared/i18n';
import { THEME } from '@/shared/lib/theme';
import { useAppliedTheme } from '@/shared/stores/theme-store';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

const SIZE = 76;
const STROKE = 7;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * A run's score as a ring: the passed share in green from the top, the rest in red,
 * the percentage in the middle. A run not scored yet (still being assessed) shows an
 * empty ring and a dash.
 */
export function ScoreRing({ score }: { score: number | null | undefined }) {
  const t = useT();
  const colors = THEME[useAppliedTheme()];
  const scored = typeof score === 'number';
  const share = scored ? Math.min(Math.max(score, 0), 1) : 0;
  const percent = `${Math.round(share * 100)}%`;
  return (
    <View
      accessible
      accessibilityLabel={
        scored ? format(t('spot.score-label'), { score: percent }) : undefined
      }
      className="size-[76px] shrink-0 items-center justify-center"
    >
      <Svg width={SIZE} height={SIZE} style={{ position: 'absolute' }}>
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          strokeWidth={STROKE}
          stroke={scored ? colors.destructiveSoftForeground : colors.border}
        />
        {share > 0 ? (
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE}
            stroke={colors.successSoftForeground}
            strokeDasharray={`${CIRCUMFERENCE * share} ${CIRCUMFERENCE}`}
            rotation={-90}
            origin={`${SIZE / 2}, ${SIZE / 2}`}
          />
        ) : null}
      </Svg>
      <Text className="font-sans-bold text-[20px]">
        {scored ? percent : '–'}
      </Text>
    </View>
  );
}
