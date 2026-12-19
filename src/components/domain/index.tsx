import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { AppText, Icon, PressableScale, ProgressBar, Ring, styles } from '@/components/ui';
import type { BudgetStatus } from '@/domain/calculations';
import type { Category, Transaction } from '@/domain/types';
import { radius, shadow, spacing, useTheme, type Colors } from '@/theme';
import { formatDate } from '@/utils/date';
import { formatIDR, formatPercent } from '@/utils/money';

export const PAYMENT_LABELS = { cash: 'Cash', transfer: 'Transfer', ewallet: 'E-Wallet', debit: 'Debit' } as const;

export const statusColor = (c: Colors, status: BudgetStatus) =>
  ({ ok: c.positive, warning: c.warning, over: c.danger })[status];
export const statusSoft = (c: Colors, status: BudgetStatus) =>
  ({ ok: c.positiveSoft, warning: c.warningSoft, over: c.dangerSoft })[status];

export const HIDDEN = 'Rp ••••••';

export function IconBadge({ icon, color, size = 44 }: { icon: string; color: string; size?: number }) {
  const c = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.34, backgroundColor: `${color}${c.dark ? '33' : '1F'}`, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={size * 0.5} color={color} />
    </View>
  );
}

/** Gradient card with soft decorative circles, used for headline numbers. */
export function HeroCard({ children, colors, style }: { children: ReactNode; colors: readonly [string, string, string]; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  return (
    <View style={[{ borderRadius: radius.xl + 2 }, shadow(c, 2), style]}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={hero.card}>
        <View style={[hero.circle, { width: 220, height: 220, top: -90, right: -70 }]} />
        <View style={[hero.circle, { width: 140, height: 140, bottom: -60, left: -40 }]} />
        {children}
      </LinearGradient>
    </View>
  );
}

export const HERO_TEXT = '#FFFFFF';
export const HERO_MUTED = 'rgba(255,255,255,0.72)';

export function HeroStat({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={hero.stat}>
      <View style={hero.statIcon}><Icon name={icon} size={16} color={HERO_TEXT} /></View>
      <View style={{ flex: 1 }}>
        <AppText variant="tiny" color={HERO_MUTED}>{label}</AppText>
        <AppText variant="bold" color={HERO_TEXT} numberOfLines={1} adjustsFontSizeToFit money style={{ fontWeight: '700' }}>{value}</AppText>
      </View>
    </View>
  );
}

export function QuickAction({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={hero.action} scaleTo={0.93}>
      <View style={hero.actionIcon}><Icon name={icon} size={22} color={HERO_TEXT} /></View>
      <AppText variant="tiny" color={HERO_TEXT} numberOfLines={1}>{label}</AppText>
    </PressableScale>
  );
}

const hero = StyleSheet.create({
  card: { borderRadius: radius.xl + 2, padding: spacing.lg + 4, gap: spacing.lg, overflow: 'hidden' },
  circle: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.07)' },
  stat: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: radius.md, padding: spacing.sm + 2 },
  statIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  action: { flex: 1, alignItems: 'center', gap: 6 },
  actionIcon: { width: 50, height: 50, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
});

export function TransactionItem({ tx, onPress, onLongPress, showDate = true }: {
  tx: Transaction; onPress: () => void; onLongPress?: () => void; showDate?: boolean;
}) {
  const c = useTheme();
  const saving = tx.type === 'saving';
  const withdraw = tx.direction === 'withdraw';
  const group = saving ? tx.goalName ?? 'Tabungan umum' : tx.categoryName ?? 'Tanpa kategori';
  const color = saving ? c.saving : tx.type === 'income' ? c.positive : c.text;
  const sign = tx.type === 'income' || withdraw ? '+' : '−';
  const meta = [saving ? (withdraw ? 'Tarik tabungan' : 'Setor tabungan') : group, showDate ? formatDate(tx.date, 'd MMM') : null, PAYMENT_LABELS[tx.paymentMethod]];
  return (
    <PressableScale onPress={onPress} onLongPress={onLongPress} haptic={false} scaleTo={0.98} accessibilityRole="button" style={[styles.row, { paddingVertical: 10 }]}>
      <IconBadge
        icon={saving ? (withdraw ? 'bank-transfer-out' : 'piggy-bank') : tx.categoryIcon ?? 'cash'}
        color={saving ? c.saving : tx.categoryColor ?? c.muted}
      />
      <View style={{ flex: 1, gap: 1 }}>
        <AppText variant="bold" numberOfLines={1}>{tx.description || group}</AppText>
        <AppText variant="small" color={c.muted} numberOfLines={1}>{meta.filter(Boolean).join(' · ')}</AppText>
      </View>
      <AppText variant="bold" color={color} money style={{ fontWeight: '700' }}>{sign}{formatIDR(tx.amount)}</AppText>
    </PressableScale>
  );
}

const noteFor = (budget: number, remaining: number, status: BudgetStatus) =>
  status === 'over'
    ? budget > 0 ? `Lebih ${formatIDR(-remaining)}` : 'Tanpa budget'
    : remaining === 0 && budget > 0 ? 'Habis' : `Sisa ${formatIDR(remaining)}`;

export interface CategoryRowData {
  category: Category; budget: number; used: number; remaining: number; percent: number; status: BudgetStatus;
}

export function CategoryBudgetRow({ category, budget, used, remaining, percent, status, onPress }: CategoryRowData & { onPress?: () => void }) {
  const c = useTheme();
  const color = statusColor(c, status);
  return (
    <PressableScale onPress={onPress} disabled={!onPress} haptic={false} scaleTo={0.98} style={{ gap: 10, paddingVertical: 6 }}>
      <View style={styles.row}>
        <IconBadge icon={category.icon} color={category.color} />
        <View style={{ flex: 1, gap: 1 }}>
          <AppText variant="bold" numberOfLines={1}>{category.name}</AppText>
          <AppText variant="small" color={c.muted} money numberOfLines={1}>{formatIDR(used)} / {formatIDR(budget)}</AppText>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <StatusPill status={status} text={formatPercent(percent)} />
          <AppText variant="tiny" color={status === 'ok' ? c.muted : color} money>{noteFor(budget, remaining, status)}</AppText>
        </View>
      </View>
      <ProgressBar percent={percent} color={color} height={7} />
    </PressableScale>
  );
}

export function StatusPill({ status, text }: { status: BudgetStatus; text: string }) {
  const c = useTheme();
  const color = statusColor(c, status);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: statusSoft(c, status) }}>
      {status !== 'ok' && <Icon name={status === 'over' ? 'alert-circle' : 'alert'} size={12} color={color} />}
      <AppText variant="tiny" color={color} style={{ fontWeight: '800' }} money>{text}</AppText>
    </View>
  );
}

/** Compact card for the horizontal category strip on the dashboard. */
export function CategoryCard({ category, budget, remaining, percent, status, onPress }: CategoryRowData & { onPress: () => void }) {
  const c = useTheme();
  const color = statusColor(c, status);
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={category.name}
      style={[{ width: 152, borderRadius: radius.lg + 2, padding: spacing.md + 2, gap: spacing.md, backgroundColor: c.card, borderWidth: 1, borderColor: c.dark ? c.border : 'transparent' }, shadow(c)]}>
      <View style={styles.rowBetween}>
        <Ring percent={percent} size={46} stroke={5} color={color}>
          <Icon name={category.icon} size={20} color={category.color} />
        </Ring>
        <StatusPill status={status} text={formatPercent(Math.round(percent))} />
      </View>
      <View style={{ gap: 2 }}>
        <AppText variant="bold" numberOfLines={1}>{category.name}</AppText>
        <AppText variant="small" color={status === 'ok' ? c.muted : color} money numberOfLines={1}>{noteFor(budget, remaining, status)}</AppText>
      </View>
    </PressableScale>
  );
}

export function InsightTile({ icon, color, label, value, note }: { icon: string; color: string; label: string; value: string; note?: string }) {
  const c = useTheme();
  return (
    <View style={[{ flexBasis: '47%', flexGrow: 1, borderRadius: radius.lg + 2, padding: spacing.md + 2, gap: spacing.sm, backgroundColor: c.card, borderWidth: 1, borderColor: c.dark ? c.border : 'transparent' }, shadow(c)]}>
      <IconBadge icon={icon} color={color} size={36} />
      <AppText variant="small" color={c.muted} numberOfLines={1}>{label}</AppText>
      <AppText variant="heading" numberOfLines={1} adjustsFontSizeToFit money>{value}</AppText>
      {note && <AppText variant="tiny" color={color} numberOfLines={2}>{note}</AppText>}
    </View>
  );
}

export function Stat({ label, value, color, labelColor, half, hidden }: {
  label: string; value: number; color?: string; labelColor?: string;
  /** Two per row inside a wrapping container. */
  half?: boolean;
  hidden?: boolean;
}) {
  const c = useTheme();
  return (
    <View style={{ flex: 1, minWidth: half ? '42%' : 0, gap: 2 }}>
      <AppText variant="small" color={labelColor ?? c.muted} numberOfLines={1}>{label}</AppText>
      <AppText variant="heading" color={color} numberOfLines={1} adjustsFontSizeToFit money>{hidden ? HIDDEN : formatIDR(value)}</AppText>
    </View>
  );
}

/** Three totals side by side, separated by thin lines. */
export function SummaryStrip({ items }: { items: { label: string; value: number; color: string; icon: string }[] }) {
  const c = useTheme();
  return (
    <View style={[styles.row, { gap: 0 }]}>
      {items.map((item, i) => (
        <View key={item.label} style={{ flex: 1, gap: 4, paddingLeft: i ? spacing.md : 0, borderLeftWidth: i ? 1 : 0, borderLeftColor: c.border }}>
          <View style={[styles.row, { gap: 4 }]}>
            <Icon name={item.icon} size={14} color={item.color} />
            <AppText variant="tiny" color={c.muted}>{item.label}</AppText>
          </View>
          <AppText variant="bold" color={item.color} numberOfLines={1} adjustsFontSizeToFit money style={{ fontWeight: '800' }}>{formatIDR(item.value)}</AppText>
        </View>
      ))}
    </View>
  );
}
