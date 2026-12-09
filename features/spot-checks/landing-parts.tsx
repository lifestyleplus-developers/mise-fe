import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { cn } from '@/shared/lib/utils';
import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, View } from 'react-native';

/** A titled block of the landing: a small heading, then its card. */
export function Section({
  title,
  aside,
  onLayout,
  children,
}: {
  title: string;
  /** Where the section sits (y in the scroll content). */
  onLayout?: (y: number) => void;
  /** Sits after the title, e.g. "· 5 live" or a count pill. */
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View
      className="mx-4 mb-5"
      onLayout={(event) => onLayout?.(event.nativeEvent.layout.y)}
    >
      <View className="flex-row items-center gap-2 px-1 pb-2">
        <Text className="font-sans-semibold text-[13px]">{title}</Text>
        {aside}
      </View>
      {children}
    </View>
  );
}

/** The white rounded card every section sits in. */
export function Card({ children }: { children: React.ReactNode }) {
  return (
    <View className="shadow-card border-border bg-card overflow-hidden rounded-3xl border">
      {children}
    </View>
  );
}

/** A tappable row inside a card, divided from the one above it. */
export function CardRow({
  first,
  onPress,
  children,
  align = 'center',
  label,
}: {
  first: boolean;
  /** Left out for a row that only informs: it is then not a button. */
  onPress?: () => void;
  children: React.ReactNode;
  align?: 'center' | 'start';
  label?: string;
}) {
  const className = cn(
    'min-h-14 flex-row gap-3 py-2.5 pr-3 pl-4',
    align === 'start' ? 'items-start' : 'items-center',
    !first && 'border-border border-t',
  );
  if (!onPress) {
    return (
      <View accessibilityLabel={label} className={className}>
        {children}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={cn('active:bg-accent', className)}
    >
      {children}
    </Pressable>
  );
}

/** The two lines of a row: a name, and a quieter line under it. */
export function RowText({ name, sub }: { name: string; sub?: string }) {
  return (
    <View className="min-w-0 flex-1 gap-0.5">
      <Text className="font-sans-semibold text-[15px] leading-snug">
        {name}
      </Text>
      {sub ? (
        <Text className="text-muted-foreground text-[13px] leading-snug">
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

export function Chevron({ top = false }: { top?: boolean }) {
  return (
    <ChevronRight
      className={cn('text-muted-foreground size-5', top ? 'self-center' : '')}
    />
  );
}

/** An icon tile, as on the Manage and All results rows. */
export function Tile({ Icon }: { Icon: LucideIcon }) {
  return (
    <View className="border-border size-9 items-center justify-center rounded-xl border">
      <Icon className="text-foreground size-[18px]" />
    </View>
  );
}

/** "Show N more" and "See less", or "Load more", under a card. */
export function FoldButtons({
  more,
  less,
}: {
  more?: { label: string; onPress: () => void };
  less?: { label: string; onPress: () => void };
}) {
  return (
    <>
      {more ? (
        <Button
          variant="outline"
          className="mt-2.5 w-full"
          onPress={more.onPress}
        >
          <Text>{more.label}</Text>
        </Button>
      ) : null}
      {less ? (
        <Button
          variant="outline"
          className="mt-2.5 w-full"
          onPress={less.onPress}
        >
          <Text>{less.label}</Text>
        </Button>
      ) : null}
    </>
  );
}
