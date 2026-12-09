import { FilterChip } from '@/features/home/filter-chip';
import { businessDay } from '@/features/home/home-period';
import {
  Badge,
  CardError,
  CardNote,
  CardRow,
  CardSkeleton,
  FoldToggle,
  ModuleCard,
  Stat,
  Stats,
} from '@/features/home/overview-ui';
import { useFold } from '@/features/home/home-scroll';
import { useFormatQuantity } from '@/features/inventory/format';
import {
  useStockOnHand,
  useStockSpend,
  useStockSummary,
} from '@/features/inventory/use-inventory-reports';
import type { DaySpan, NamedRef } from '@/shared/api/types';
import { OptionList } from '@/shared/components/option-list';
import { SegmentedControl } from '@/shared/components/segmented-control';
import { BottomSheet } from '@/shared/components/ui/bottom-sheet';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { format, useT, type MessageKey } from '@/shared/i18n';
import { useNow } from '@/shared/lib/use-now';
import { Package } from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';

type Tab = 'stock' | 'moved' | 'spend';

const TABS: readonly { value: Tab; label: MessageKey }[] = [
  { value: 'stock', label: 'home.inv.on-hand' },
  { value: 'moved', label: 'home.inv.movement' },
  { value: 'spend', label: 'home.inv.spend' },
];

/** How many items each report shows. */
const ROWS = 5;

/** Rupees: whole or two decimals, and lakhs short ("₹1.2L") on the figure. */
const rupees = (amount: number) =>
  `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(amount)}`;
const rupeesShort = (amount: number) =>
  amount >= 100_000 ? `₹${(amount / 100_000).toFixed(1)}L` : rupees(amount);

/** The share of an item's stock used in the period: out ÷ (opening + in). */
function shareUsed(item: { opening: number; in: number; out: number }) {
  const had = item.opening + item.in;
  if (had <= 0) return item.out > 0 ? Number.POSITIVE_INFINITY : 0;
  return item.out / had;
}

/**
 * The Inventory card: one outlet at a time (inventory is on for the whole
 * business). Items and Below zero are now; Spend is the switch's period. Its fold
 * holds three reports of five items each: On hand, Movement and Spend.
 */
export function InventoryCard({
  outlets,
  span,
}: {
  /** Every live outlet, in the order the business made them. */
  outlets: readonly NamedRef[];
  span: DaySpan;
}) {
  const t = useT();
  const now = useNow();
  const formatQuantity = useFormatQuantity();
  const [picked, setPicked] = React.useState<number>();
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const { open, toggle, onLayout } = useFold();
  const [tab, setTab] = React.useState<Tab>('stock');

  const outlet =
    outlets.find((candidate) => candidate.id === picked) ?? outlets[0];
  const today = businessDay(now);
  const stock = useStockOnHand(outlet?.id);
  const spend = useStockSpend({ outletId: outlet?.id, ...span });
  const usedToday = useStockSummary(
    { outletId: outlet?.id, from: today, to: today },
    open && tab === 'stock',
  );
  const moved = useStockSummary(
    { outletId: outlet?.id, ...span },
    open && tab === 'moved',
  );

  const title = t('home.mod.inventory');
  if (!outlet) return null;
  if (stock.isPending || spend.isPending) return <CardSkeleton rows={3} />;
  if (!stock.data || !spend.data) {
    const failed = [stock, spend].filter((query) => !query.data);
    return (
      <CardError
        title={title}
        retrying={failed.some((query) => query.isRefetching)}
        onRetry={() => failed.forEach((query) => void query.refetch())}
      />
    );
  }

  const items = stock.data.items;
  const belowZero = items.filter((item) => item.balance < 0).length;

  let rows: React.ReactNode;
  if (tab === 'stock') {
    const used = new Map(
      (usedToday.data?.items ?? []).map((item) => [item.item_id, item.out]),
    );
    const list = [...items]
      .sort(
        (a, b) =>
          Number(b.balance < 0) - Number(a.balance < 0) ||
          a.name.localeCompare(b.name),
      )
      .slice(0, ROWS);
    rows = list.map((item, index) => {
      const out = used.get(item.item_id) ?? 0;
      return (
        <CardRow key={item.item_id} first={index === 0}>
          <View className="min-w-0 flex-1">
            <Text className="font-sans-semibold text-[15px] leading-snug">
              {item.name}
            </Text>
            {out > 0 ? (
              <Text className="text-muted-foreground mt-px text-[12px]">
                {format(t('home.inv.used-today'), {
                  qty: formatQuantity(out, item.unit),
                })}
              </Text>
            ) : null}
          </View>
          <View className="items-end gap-1">
            <Text className="font-sans-semibold text-[14px]">
              {formatQuantity(item.balance, item.unit)}
            </Text>
            {item.balance < 0 ? (
              <Badge tone="bad">{t('inv.below-zero')}</Badge>
            ) : null}
          </View>
        </CardRow>
      );
    });
  } else if (tab === 'moved') {
    const list = (moved.data?.items ?? [])
      .filter((item) => item.in > 0 || item.out > 0)
      .sort(
        (a, b) => shareUsed(b) - shareUsed(a) || a.name.localeCompare(b.name),
      )
      .slice(0, ROWS);
    rows = moved.isPending ? null : list.length === 0 ? (
      <CardNote>{t('home.inv.none-moved')}</CardNote>
    ) : (
      list.map((item, index) => (
        <CardRow key={item.item_id} first={index === 0}>
          <View className="min-w-0 flex-1">
            <Text className="font-sans-semibold text-[15px] leading-snug">
              {item.name}
            </Text>
            <Text className="text-muted-foreground mt-px text-[12px]">
              {format(t('home.inv.opening-closing'), {
                opening: formatQuantity(item.opening, item.unit),
                closing: formatQuantity(item.closing, item.unit),
              })}
            </Text>
          </View>
          <View className="items-end gap-1">
            <Text className="font-sans-semibold text-[14px]">
              {`+${formatQuantity(item.in, item.unit)}`}
            </Text>
            <Badge tone="mut">{`−${formatQuantity(item.out, item.unit)}`}</Badge>
          </View>
        </CardRow>
      ))
    );
  } else {
    const list = spend.data.items
      .filter((item) => item.amount > 0)
      .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name))
      .slice(0, ROWS);
    rows =
      list.length === 0 ? (
        <CardNote>{t('home.inv.none-bought')}</CardNote>
      ) : (
        list.map((item, index) => (
          <CardRow key={item.item_id} first={index === 0}>
            <View className="min-w-0 flex-1">
              <Text className="font-sans-semibold text-[15px] leading-snug">
                {item.name}
              </Text>
              <Text className="text-muted-foreground mt-px text-[12px]">
                {format(t('home.inv.bought'), {
                  qty: formatQuantity(item.quantity, item.unit),
                })}
              </Text>
            </View>
            <Text className="font-sans-semibold text-[14px]">
              {rupees(item.amount)}
            </Text>
          </CardRow>
        ))
      );
  }

  return (
    <ModuleCard
      icon={Package}
      title={title}
      accessory={
        outlets.length > 1 ? (
          <FilterChip
            label={outlet.name}
            truncate
            value={undefined}
            clearLabel=""
            onOpen={() => setSheetOpen(true)}
            onClear={() => undefined}
          />
        ) : null
      }
    >
      <Stats>
        <Stat value={String(items.length)} label={t('home.inv.items')} />
        <Stat
          value={String(belowZero)}
          label={t('inv.below-zero')}
          tone="bad"
        />
        <Stat
          value={rupeesShort(spend.data.total)}
          label={t('home.inv.spend')}
        />
      </Stats>
      {items.length === 0 ? (
        <Text className="text-muted-foreground px-4 pt-3 text-[13px]">
          {format(t('home.inv.no-items'), { outlet: outlet.name })}
        </Text>
      ) : null}

      {open ? (
        <View onLayout={onLayout}>
          <>
            <View className="px-4 pt-3.5 pb-1">
              <SegmentedControl
                label={t('home.inv.report')}
                value={tab}
                options={TABS.map((option) => ({
                  value: option.value,
                  label: t(option.label),
                }))}
                onChange={setTab}
              />
            </View>
            {rows}
          </>
        </View>
      ) : null}
      <FoldToggle
        open={open}
        onPress={toggle}
        label={t(open ? 'home.inv.hide' : 'home.inv.show')}
      />

      <BottomSheet
        visible={sheetOpen}
        title={t('home.outlet-sheet')}
        onDismiss={() => setSheetOpen(false)}
        footer={
          <Button variant="outline" onPress={() => setSheetOpen(false)}>
            <Text>{t('admin.cancel')}</Text>
          </Button>
        }
      >
        <OptionList
          value={String(outlet.id)}
          options={outlets.map((option) => ({
            value: String(option.id),
            label: option.name,
          }))}
          onChange={(value) => {
            setPicked(Number(value));
            setSheetOpen(false);
          }}
        />
      </BottomSheet>
    </ModuleCard>
  );
}
