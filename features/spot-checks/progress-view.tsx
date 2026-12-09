import type { SpotCheckRun } from '@/shared/api/types';
import { Text } from '@/shared/components/ui/text';
import { format, useT } from '@/shared/i18n';
import { THEME } from '@/shared/lib/theme';
import { cn } from '@/shared/lib/utils';
import { useAppliedTheme } from '@/shared/stores/theme-store';
import { Camera, Check, User } from 'lucide-react-native';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { subjectName } from './spot-outcome';
import { useSpotCountdown } from './use-spot-countdown';

const SIZE = 148;
const STROKE = 8;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function Chip({ icon: Icon, text }: { icon: typeof User; text: string }) {
  return (
    <View className="bg-secondary flex-row items-center gap-1.5 rounded-full px-3 py-1.5">
      <Icon className="text-foreground size-[15px]" />
      <Text className="font-sans-semibold text-[13px]">{text}</Text>
    </View>
  );
}

type LiveCardProps = {
  run: SpotCheckRun;
  /** The window's close, formatted: "3:40 PM". */
  closesAt: string;
};

/**
 * The live card someone who isn't taking the photos sees: a ring that empties as the
 * window runs down, the time left and when it closes, then who the check is on and
 * who is taking the photos.
 */
export function LiveCard({ run, closesAt }: LiveCardProps) {
  const t = useT();
  const colors = THEME[useAppliedTheme()];
  const { value, remainingMs } = useSpotCountdown(
    run.window_close ?? undefined,
  );
  const opened = run.revealed_at ? new Date(run.revealed_at).getTime() : 0;
  const closes = run.window_close ? new Date(run.window_close).getTime() : 0;
  const length = closes - opened;
  const share =
    remainingMs !== null && length > 0
      ? Math.min(Math.max(remainingMs / length, 0), 1)
      : 0;
  const kind = run.subject?.type === 'AREA' ? t('spot.area') : t('spot.staff');

  return (
    <View className="shadow-card border-border bg-card mx-4 mb-4 items-center gap-3.5 rounded-3xl border px-4 py-5">
      <View
        accessibilityRole="timer"
        accessibilityLabel={`${value} ${t('spot.left')}`}
        className="size-[148px] items-center justify-center"
      >
        <Svg width={SIZE} height={SIZE} style={{ position: 'absolute' }}>
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE}
            stroke={colors.secondary}
          />
          {share > 0 ? (
            <Circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              strokeWidth={STROKE}
              stroke={colors.foreground}
              strokeDasharray={`${CIRCUMFERENCE * share} ${CIRCUMFERENCE}`}
              rotation={-90}
              origin={`${SIZE / 2}, ${SIZE / 2}`}
            />
          ) : null}
        </Svg>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          className="font-sans-bold w-full px-5 text-center text-[38px] tracking-tight"
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {value}
        </Text>
        <Text className="text-muted-foreground font-sans-semibold px-4 text-center text-[13px]">
          {format(t('spot.left-closes'), { time: closesAt })}
        </Text>
      </View>
      <View className="flex-row flex-wrap justify-center gap-2">
        {run.subject ? (
          <Chip
            icon={User}
            text={format(t('spot.subject-chip'), {
              name: subjectName(run),
              kind,
            })}
          />
        ) : null}
        {run.manager ? (
          <Chip
            icon={Camera}
            text={format(t('spot.photos-by'), {
              names: run.manager.full_name,
            })}
          />
        ) : null}
      </View>
    </View>
  );
}

type ProgressPhotosProps = {
  run: SpotCheckRun;
  closed: boolean;
  time: (iso: string) => string;
};

/** "Photos · 2 of 4 sent": one row per prompt, with who sent it and when, or "To take". */
export function ProgressPhotos({ run, closed, time }: ProgressPhotosProps) {
  const t = useT();
  const captures = run.captures ?? [];
  const sent = captures.filter((capture) => capture.photo !== null).length;
  return (
    <View className="mx-4 mb-4">
      <View className="flex-row items-baseline justify-between px-1 pb-2">
        <Text className="font-sans-semibold text-[13px]">
          {t('spot.photos')}
        </Text>
        <Text className="text-muted-foreground font-sans-semibold text-[13px]">
          {format(t('spot.n-of-sent'), {
            n: String(sent),
            total: String(captures.length),
          })}
        </Text>
      </View>
      <View className="shadow-card border-border bg-card overflow-hidden rounded-3xl border">
        {captures.map((capture, index) => {
          const photo = capture.photo;
          return (
            <View
              key={capture.position}
              className={cn(
                'min-h-16 flex-row items-center gap-3 px-4 py-2.5',
                index > 0 && 'border-border border-t',
              )}
            >
              <View className="border-border size-7 items-center justify-center rounded-full border">
                <Text className="font-sans-semibold text-[13px]">
                  {String(index + 1)}
                </Text>
              </View>
              <View className="min-w-0 flex-1">
                <Text className="text-[15px] leading-snug">
                  {capture.prompt}
                </Text>
                <Text className="text-muted-foreground mt-0.5 text-[12px]">
                  {photo
                    ? format(t('spot.by-at'), {
                        name: photo.captured_by.full_name,
                        time: time(photo.captured_at),
                      })
                    : closed
                      ? t('spot.not-taken')
                      : t('spot.not-taken-yet')}
                </Text>
              </View>
              {photo ? (
                <View
                  accessibilityLabel={t('spot.photo-sent')}
                  className="bg-success-soft size-11 items-center justify-center rounded-xl"
                >
                  <Check className="text-success-soft-foreground size-5" />
                </View>
              ) : (
                <View className="bg-secondary rounded-full px-2.5 py-1">
                  <Text className="text-muted-foreground font-sans-semibold text-[12px]">
                    {closed ? t('spot.not-taken') : t('spot.to-take')}
                  </Text>
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}
