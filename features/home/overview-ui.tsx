import { Skeleton } from '@/shared/components/skeleton';
import { Text } from '@/shared/components/ui/text';
import { useT } from '@/shared/i18n';
import { cn } from '@/shared/lib/utils';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, View } from 'react-native';

type Icon = React.ComponentType<{ className?: string }>;

const CARD =
  'shadow-card border-border bg-card mx-4 mt-3.5 overflow-hidden rounded-3xl border';

/** A small grey heading over a card's rows ("Going well", "By checklist"). */
export function CardLabel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Text
      accessibilityRole="header"
      className={cn(
        'text-muted-foreground font-sans-semibold text-[12px]',
        className,
      )}
    >
      {children}
    </Text>
  );
}

/** A card of rows under a small label: Going well, Happening now, Needs attention. */
export function ListCard({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <View accessibilityLabel={label} className={cn(CARD, 'py-1.5')}>
      <CardLabel className="px-4 pt-2.5 pb-0.5">{label}</CardLabel>
      {children}
    </View>
  );
}

/** A module's card: its icon, its name, and anything at its right. */
export function ModuleCard({
  icon: IconCmp,
  title,
  accessory,
  children,
}: {
  icon: Icon;
  title: string;
  accessory?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View accessibilityLabel={title} className={cn(CARD, 'pt-4 pb-1')}>
      <View className="flex-row items-center gap-3 px-4">
        <Tile icon={IconCmp} size="md" />
        <Text
          accessibilityRole="header"
          className="font-display flex-1 text-[21px] tracking-[-0.015em]"
        >
          {title}
        </Text>
        {accessory}
      </View>
      {children}
    </View>
  );
}

/** A square holding an icon. Going well's are green. */
export function Tile({
  icon: IconCmp,
  size = 'sm',
  tone = 'plain',
}: {
  icon: Icon;
  size?: 'sm' | 'md';
  tone?: 'plain' | 'ok';
}) {
  return (
    <View
      className={cn(
        'size-9 shrink-0 items-center justify-center rounded-xl border',
        tone === 'ok'
          ? 'bg-success-soft border-success/20'
          : 'border-border bg-card',
      )}
    >
      <IconCmp
        className={cn(
          size === 'md' ? 'size-[18px]' : 'size-4',
          tone === 'ok' ? 'text-success-soft-foreground' : 'text-foreground',
        )}
      />
    </View>
  );
}

/** One big figure with its label: "47 Completed". */
export function Stat({
  value,
  label,
  tone = 'plain',
}: {
  value: string;
  label: string;
  tone?: 'plain' | 'ok' | 'bad' | 'warn';
}) {
  return (
    <View className="min-w-0 flex-1">
      <Text
        className={cn(
          'font-display text-[30px] leading-[34px] tracking-[-0.02em]',
          tone === 'ok' && 'text-success',
          tone === 'bad' && 'text-destructive',
          tone === 'warn' && 'text-warning',
        )}
      >
        {value}
      </Text>
      <Text className="text-muted-foreground font-sans-semibold mt-1.5 text-[12px]">
        {label}
      </Text>
    </View>
  );
}

/** A row of figures. */
export function Stats({ children }: { children: React.ReactNode }) {
  return <View className="flex-row gap-2 px-4 pt-4">{children}</View>;
}

/**
 * Green for the share that went well, red for the rest; grey with nothing to
 * show. `good` and `total` are counts.
 */
export function SplitBar({
  good,
  total,
  label,
}: {
  good: number;
  total: number;
  label: string;
}) {
  const share = total > 0 ? good / total : 0;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      className="h-2 flex-row gap-0.5"
    >
      {total === 0 ? (
        <View className="bg-muted flex-1 rounded-full" />
      ) : (
        <>
          {share > 0 ? (
            <View
              className="bg-success rounded-full"
              style={{ flexGrow: share, flexBasis: 0 }}
            />
          ) : null}
          {share < 1 ? (
            <View
              className="bg-destructive rounded-full"
              style={{ flexGrow: 1 - share, flexBasis: 0 }}
            />
          ) : null}
        </>
      )}
    </View>
  );
}

const BADGE = {
  ok: 'bg-success-soft',
  bad: 'bg-destructive-soft',
  warn: 'bg-warning-soft',
  mut: 'bg-muted',
} as const;
const BADGE_INK = {
  ok: 'text-success-soft-foreground',
  bad: 'text-destructive-soft-foreground',
  warn: 'text-warning-soft-foreground',
  mut: 'text-muted-foreground',
} as const;

/** A small rounded label: "41 of 47 passed", "Upcoming". */
export function Badge({
  tone,
  children,
}: {
  tone: keyof typeof BADGE;
  children: React.ReactNode;
}) {
  return (
    <View className={cn('self-start rounded-full px-2.5 py-1', BADGE[tone])}>
      <Text className={cn('font-sans-semibold text-[12px]', BADGE_INK[tone])}>
        {children}
      </Text>
    </View>
  );
}

/** A row of badges. */
export function Badges({ children }: { children: React.ReactNode }) {
  return <View className="flex-row flex-wrap gap-1.5">{children}</View>;
}

/**
 * The arrow that opens a card's details, and the one under them that closes
 * them again. Its label says what it opens.
 */
export function FoldToggle({
  open,
  onPress,
  label,
}: {
  open: boolean;
  onPress: () => void;
  label: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ expanded: open }}
      onPress={onPress}
      className={cn(
        'active:bg-accent mt-2 min-h-11 items-center justify-center',
        open && 'border-border border-t',
      )}
    >
      {/* Two icons, not one turned over: the turned one drew nothing on Android. */}
      {open ? (
        <ChevronUp className="text-muted-foreground size-[22px]" />
      ) : (
        <ChevronDown className="text-muted-foreground size-[22px]" />
      )}
    </Pressable>
  );
}

/** A row inside a card, with a line above all but the first. */
export function CardRow({
  first,
  children,
  className,
}: {
  first?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <View
      className={cn(
        'min-h-[52px] flex-row items-center gap-3 px-4 py-2.5',
        !first && 'border-border border-t',
        className,
      )}
    >
      {children}
    </View>
  );
}

/** A quiet line in a card that has nothing to list. */
export function CardNote({ children }: { children: React.ReactNode }) {
  return <Text className="px-4 py-3 text-[14px] leading-snug">{children}</Text>;
}

/** What a card shows while its figures load. */
export function CardSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={cn(CARD, 'gap-3 px-4 py-4')}
    >
      <Skeleton className="h-3 w-24" />
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-4 w-3/4" />
      ))}
    </View>
  );
}

/** A card whose figures could not be fetched: says so, with Retry. */
export function CardError({
  title,
  onRetry,
  retrying,
}: {
  title: string;
  onRetry: () => void;
  retrying: boolean;
}) {
  const t = useT();
  return (
    <View className={cn(CARD, 'flex-row items-center gap-3 px-4 py-3')}>
      <Text className="flex-1 text-[14px] leading-snug">
        <Text className="font-sans-semibold text-[14px]">{title}</Text>
        {` · ${t('home.ov.failed')}`}
      </Text>
      <Pressable
        accessibilityRole="button"
        disabled={retrying}
        onPress={onRetry}
        className="active:bg-accent min-h-11 justify-center rounded-full px-3"
      >
        <Text className="font-sans-semibold text-[14px]">
          {t('common.retry')}
        </Text>
      </Pressable>
    </View>
  );
}
