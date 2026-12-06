import { THEME } from '@/shared/lib/theme';
import { useAppliedTheme } from '@/shared/stores/theme-store';
import * as React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';

const WIDTH = 320;
const HEIGHT = 96;
const LEFT = 28;
const RIGHT = 320;
const TOP = 8;
const BOTTOM = 84;

/**
 * The present % per day for 14 days, oldest on the left. A day with nothing
 * counted has no point, and the line joins its neighbours.
 */
export function AttendanceTrend({
  rates,
  label,
}: {
  /** One per day, 0–1, or null with nothing counted. */
  rates: (number | null)[];
  label: string;
}) {
  const colors = THEME[useAppliedTheme()];
  const points = rates
    .map((rate, index) =>
      rate === null ? null : { index, value: Math.round(rate * 100) },
    )
    .filter((point) => point !== null);
  const low = Math.min(
    70,
    Math.floor(Math.min(...points.map((point) => point.value)) / 5) * 5,
  );
  const x = (index: number) =>
    LEFT + (index * (RIGHT - LEFT)) / Math.max(1, rates.length - 1);
  const y = (value: number) =>
    BOTTOM - ((value - low) / Math.max(1, 100 - low)) * (BOTTOM - TOP);
  const line = points
    .map(
      (point, k) =>
        `${k === 0 ? 'M' : 'L'}${x(point.index).toFixed(1)} ${y(point.value).toFixed(1)}`,
    )
    .join(' ');
  const first = points[0];
  const last = points[points.length - 1];
  const area =
    points.length > 1
      ? `${line} L${x(last.index).toFixed(1)} ${BOTTOM} L${x(first.index).toFixed(1)} ${BOTTOM} Z`
      : '';

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label}>
      <Svg
        width="100%"
        style={{ aspectRatio: WIDTH / HEIGHT }}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      >
        {[100, low].map((value) => (
          <React.Fragment key={value}>
            <Line
              x1={LEFT}
              x2={RIGHT}
              y1={y(value)}
              y2={y(value)}
              stroke={colors.border}
              strokeWidth={1}
            />
            <SvgText
              x={0}
              y={y(value) + 3}
              fontSize={10}
              fill={colors.mutedForeground}
            >
              {`${value}%`}
            </SvgText>
          </React.Fragment>
        ))}
        {area ? (
          <Path d={area} fill={colors.foreground} fillOpacity={0.07} />
        ) : null}
        {points.length > 1 ? (
          <Path
            d={line}
            fill="none"
            stroke={colors.foreground}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ) : null}
        {points.map((point) => (
          <Circle
            key={point.index}
            cx={x(point.index)}
            cy={y(point.value)}
            r={point === last ? 4 : 3}
            fill={colors.foreground}
            stroke={colors.card}
            strokeWidth={2}
          />
        ))}
      </Svg>
    </View>
  );
}
