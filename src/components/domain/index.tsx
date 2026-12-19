import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { AppText, Button, Card, Icon, PressableScale, ProgressBar, styles } from '@/components/ui';
import type { BudgetStatus } from '@/domain/calculations';
import type { Transaction } from '@/domain/types';
import type { MonthData } from '@/services/financeService';
import { radius, spacing, useTheme, type Colors } from '@/theme';
import { formatDate } from '@/utils/date';
import { formatIDR } from '@/utils/money';

export const PAYMENT_LABELS = { cash: 'Cash', transfer: 'Transfer', ewallet: 'E-Wallet', debit: 'Debit' } as const;

const statusColor = (c: Colors, status: BudgetStatus) =>
  ({ ok: c.positive, warning: c.warning, over: c.danger })[status];

const HIDDEN = 'Rp ••••••';
export const moneyText = (n: number, hidden = false) => (hidden ? HIDDEN : formatIDR(n));

export function IconBadge({ icon, color, size = 44 }: { icon: string; color: string; size?: number }) {
  const c = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.34, backgroundColor: `${color}${c.dark ? '33' : '1F'}`, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={size * 0.5} color={color} />
    </View>
  );
}

export const ON_HEADLINE = '#FFFFFF';
const ON_HEADLINE_MUTED = 'rgba(255,255,255,0.8)';

/** The one solid card of a screen, holding its main number. */
export function HeadlineCard({ label, value, note, right, children }: {
  label: string; value: string; note?: string; right?: ReactNode; children?: ReactNode;
}) {
  const c = useTheme();
  return (
    <View style={{ backgroundColor: c.primary, borderRadius: radius.lg, padding: spacing.lg + 2, gap: spacing.lg }}>
      <View style={{ gap: 2 }}>
        <View style={[styles.rowBetween, { minHeight: 24 }]}>
          <AppText color={ON_HEADLINE_MUTED}>{label}</AppText>
          {right}
        </View>
        <AppText variant="hero" color={ON_HEADLINE} numberOfLines={1} adjustsFontSizeToFit money>{value}</AppText>
        {note && <AppText variant="small" color={ON_HEADLINE_MUTED} money>{note}</AppText>}
      </View>
      {children}
    </View>
  );
}

export function HeadlineStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <AppText variant="small" color={ON_HEADLINE_MUTED}>{label}</AppText>
      <AppText variant="heading" color={ON_HEADLINE} numberOfLines={1} adjustsFontSizeToFit money>{value}</AppText>
    </View>
  );
}

export const dailyText = (left: number, hidden = false) =>
  left >= 0 ? `Hari ini masih bisa ${moneyText(left, hidden)}` : `Lewat ${moneyText(-left, hidden)} dari jatah hari ini`;

/** One category: what is left (titled by the list), a bar, and today's allowance when it has one. */
export function BudgetRow({ row, hidden, onPress }: {
  row: MonthData['categoryRows'][number]; hidden?: boolean; onPress: () => void;
}) {
  const c = useTheme();
  const { category, budget, remaining, percent, status, daily } = row;
  const color = statusColor(c, status);
  // The section title says these are remainders, so only exceptions need a word.
  const amount = remaining < 0 ? `${budget === 0 ? 'terpakai' : 'lebih'} ${moneyText(-remaining, hidden)}` : moneyText(remaining, hidden);
  return (
    <PressableScale onPress={onPress} haptic={false} scaleTo={0.98} accessibilityRole="button"
      accessibilityLabel={`${category.name}, ${remaining < 0 ? '' : 'sisa '}${amount}`} style={[styles.row, { paddingVertical: spacing.md }]}>
      <IconBadge icon={category.icon} color={category.color} size={40} />
      <View style={{ flex: 1, gap: 6 }}>
        <View style={[styles.rowBetween, { gap: spacing.sm }]}>
          <AppText variant="bold" numberOfLines={2} style={{ flex: 1 }}>{category.name}</AppText>
          <AppText variant="bold" money color={status === 'ok' ? c.text : color}>{amount}</AppText>
        </View>
        {budget > 0 ? <ProgressBar percent={percent} color={color} height={7} /> : <AppText variant="small" color={c.muted}>Belum ada budget</AppText>}
        {daily && (
          <AppText variant="small" money color={daily.left < 0 ? c.danger : c.muted}>{dailyText(daily.left, hidden)}</AppText>
        )}
      </View>
    </PressableScale>
  );
}

/** Answers "what do I do first": ticks itself off, then disappears. */
export function GuideCard({ steps, onClose }: {
  steps: { title: string; text: string; action: string; done: boolean; onPress: () => void }[]; onClose: () => void;
}) {
  const c = useTheme();
  const next = steps.findIndex((s) => !s.done);
  return (
    <Card>
      <View style={styles.rowBetween}>
        <AppText variant="heading">Mulai dari sini</AppText>
        <Pressable onPress={onClose} hitSlop={14} accessibilityRole="button">
          <AppText variant="small" color={c.muted} style={{ fontWeight: '700' }}>Tutup</AppText>
        </Pressable>
      </View>
      {steps.map((s, i) => (
        <View key={s.title} style={[styles.row, { alignItems: 'flex-start' }]}>
          <Icon name={s.done ? 'check-circle' : `numeric-${i + 1}-circle${i === next ? '' : '-outline'}`} size={24}
            color={s.done ? c.positive : i === next ? c.accentText : c.subtle} />
          <View style={{ flex: 1, gap: spacing.sm, paddingTop: 1 }}>
            <AppText variant={i === next ? 'bold' : 'body'} color={i === next ? c.text : c.muted}>{s.title}</AppText>
            {i === next && (
              <>
                <AppText variant="small" color={c.muted}>{s.text}</AppText>
                <Button title={s.action} small onPress={s.onPress} />
              </>
            )}
          </View>
        </View>
      ))}
    </Card>
  );
}

export function TransactionItem({ tx, onPress, onLongPress, showDate = true }: {
  tx: Transaction; onPress: () => void; onLongPress?: () => void; showDate?: boolean;
}) {
  const c = useTheme();
  const saving = tx.type === 'saving';
  const withdraw = tx.direction === 'withdraw';
  const group = saving ? tx.goalName ?? 'Tabungan umum' : tx.categoryName ?? 'Tanpa kategori';
  const color = saving ? c.saving : tx.type === 'income' ? c.positive : c.text;
  // Savings rows are signed from the savings side: a deposit adds to them.
  const sign = tx.type === 'income' || (saving && !withdraw) ? '+' : '−';
  const kind = tx.adjustment ? 'Saldo tabungan' : saving ? (withdraw ? 'Tarik' : 'Setor') : tx.description ? group : null;
  const meta = [kind, showDate ? formatDate(tx.date, 'd MMM') : null, tx.adjustment ? null : PAYMENT_LABELS[tx.paymentMethod]];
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

/** Three totals side by side, separated by thin lines. */
export function SummaryStrip({ items }: { items: { label: string; value: number; color: string; icon: string }[] }) {
  const c = useTheme();
  return (
    <View style={[styles.row, { gap: 0 }]}>
      {items.map((item, i) => (
        <View key={item.label} style={{ flex: 1, gap: 4, paddingLeft: i ? spacing.sm + 2 : 0, paddingRight: spacing.sm, borderLeftWidth: i ? 1 : 0, borderLeftColor: c.border }}>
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
