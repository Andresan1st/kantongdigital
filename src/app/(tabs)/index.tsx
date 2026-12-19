import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import {
  CategoryCard, HERO_MUTED, HERO_TEXT, HeroCard, HeroStat, HIDDEN, InsightTile, QuickAction, statusColor, statusSoft, TransactionItem,
} from '@/components/domain';
import { AppText, Button, Card, Divider, EmptyState, Icon, IconButton, Ring, SectionTitle, Skeleton, styles } from '@/components/ui';
import { Screen } from '@/components/ui/Screen';
import { useDb } from '@/hooks/useDb';
import { useMutation } from '@/hooks/useMutation';
import { useQuery } from '@/hooks/useQuery';
import { copyBudget } from '@/repositories/budgetRepo';
import { loadMonth } from '@/services/financeService';
import { useAppStore } from '@/store/useAppStore';
import { useFilterStore } from '@/store/useFilterStore';
import { radius, spacing, useTheme } from '@/theme';
import { formatPeriod, JAKARTA_OFFSET_MINUTES, periodOf } from '@/utils/date';
import { formatIDR, formatPercent } from '@/utils/money';

function greeting() {
  const hour = new Date(Date.now() + JAKARTA_OFFSET_MINUTES * 60_000).getUTCHours();
  if (hour < 11) return 'Selamat pagi';
  if (hour < 15) return 'Selamat siang';
  if (hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

const enter = (i: number) => FadeInDown.delay(i * 60).duration(380);

export default function Home() {
  const c = useTheme();
  const db = useDb();
  const today = useAppStore((s) => s.today);
  const hidden = useAppStore((s) => s.settings.hideAmounts);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const period = periodOf(today);
  const resetFilters = useFilterStore((s) => s.reset);
  const { run, busy } = useMutation();
  const { data, error } = useQuery((d) => loadMonth(d, period, today), `${period}|${today}`);

  const money = (n: number) => (hidden ? HIDDEN : formatIDR(n));
  const newTx = (type: string) => router.push({ pathname: '/transaction/new', params: { type } });

  const header = (
    <View style={styles.rowBetween}>
      <View style={{ flex: 1 }}>
        <AppText variant="small" color={c.muted}>{greeting()} 👋</AppText>
        <AppText variant="title">KantongDigital</AppText>
      </View>
      <IconButton icon="cog-outline" label="Pengaturan" filled onPress={() => router.push('/settings')} />
    </View>
  );

  if (!data) {
    return (
      <Screen header={header}>
        {error ? <EmptyState icon="alert" title="Gagal memuat data" message={error.message} /> : <><Skeleton height={250} /><Skeleton height={150} /><Skeleton height={130} /></>}
      </Screen>
    );
  }

  const { summary, total, insights: info, budget, previousBudget } = data;
  const top = data.categories.find((cat) => cat.id === info.topCategory?.categoryId);
  const overDaily = info.todaySpend > info.dailyTarget;

  return (
    <Screen header={header}>
      <Animated.View entering={enter(0)}>
        <HeroCard colors={c.hero}>
          <View style={styles.rowBetween}>
            <View style={[styles.row, { gap: 6, backgroundColor: 'rgba(255,255,255,0.14)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill }]}>
              <Icon name="calendar-month" size={14} color={HERO_TEXT} />
              <AppText variant="tiny" color={HERO_TEXT}>{formatPeriod(period)}</AppText>
            </View>
            <Pressable
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={hidden ? 'Tampilkan saldo' : 'Sembunyikan saldo'}
              onPress={() => updateSettings(db, { hideAmounts: !hidden })}>
              <Icon name={hidden ? 'eye-off-outline' : 'eye-outline'} size={22} color={HERO_TEXT} />
            </Pressable>
          </View>
          <View style={{ gap: 2 }}>
            <AppText variant="small" color={HERO_MUTED}>Sisa uang bulan ini</AppText>
            <AppText variant="hero" color={HERO_TEXT} numberOfLines={1} adjustsFontSizeToFit money>{money(summary.cashLeft)}</AppText>
            <AppText variant="small" color={HERO_MUTED} money>Saldo aktual {money(data.actualBalance)} · Tabungan {money(data.savingsBalance)}</AppText>
          </View>
          <View style={[styles.row, { gap: spacing.sm }]}>
            <HeroStat icon="arrow-bottom-left" label="Pemasukan" value={money(summary.income)} />
            <HeroStat icon="arrow-top-right" label="Pengeluaran" value={money(summary.expense)} />
          </View>
          <View style={[styles.row, { gap: spacing.sm }]}>
            <QuickAction icon="minus" label="Pengeluaran" onPress={() => newTx('expense')} />
            <QuickAction icon="plus" label="Pemasukan" onPress={() => newTx('income')} />
            <QuickAction icon="piggy-bank-outline" label="Tabung" onPress={() => newTx('saving')} />
            <QuickAction icon="chart-donut" label="Laporan" onPress={() => router.navigate('/reports')} />
          </View>
        </HeroCard>
      </Animated.View>

      <Animated.View entering={enter(1)}>
        {!budget ? (
          <Card>
            <EmptyState
              icon="calendar-plus"
              title={`Buat budget ${formatPeriod(period)}`}
              message="Bulan baru belum punya budget. Sisa budget bulan lalu tidak dibawa otomatis."
            />
            {previousBudget && (
              <Button
                title={`Salin budget ${formatPeriod(previousBudget.period)}`}
                icon="content-copy"
                disabled={busy}
                onPress={() => run((d) => copyBudget(d, previousBudget.period, period))}
              />
            )}
            <Button title="Buat budget baru" variant="soft" icon="plus" onPress={() => router.push({ pathname: '/budget/setup', params: { period } })} />
          </Card>
        ) : (
          <Card>
            <View style={[styles.row, { gap: spacing.lg }]}>
              <Ring percent={total.percent} size={104} stroke={11} color={statusColor(c, total.status)}>
                <AppText variant="heading" money style={{ fontSize: 20 }}>{formatPercent(Math.round(total.percent * 10) / 10)}</AppText>
                <AppText variant="tiny" color={c.muted}>terpakai</AppText>
              </Ring>
              <View style={{ flex: 1, gap: spacing.sm }}>
                <AppText variant="heading">Budget bulanan</AppText>
                <View style={{ gap: 2 }}>
                  <AppText variant="small" color={c.muted}>Terpakai</AppText>
                  <AppText variant="bold" money numberOfLines={1} adjustsFontSizeToFit>
                    {formatIDR(summary.expense)} <AppText variant="small" color={c.muted}>/ {formatIDR(data.totalBudget)}</AppText>
                  </AppText>
                </View>
                <View style={{ gap: 2 }}>
                  <AppText variant="small" color={c.muted}>Sisa budget</AppText>
                  <AppText variant="bold" money color={total.remaining < 0 ? c.danger : c.positive} style={{ fontWeight: '800' }}>{formatIDR(total.remaining)}</AppText>
                </View>
              </View>
            </View>
            <View style={{ backgroundColor: statusSoft(c, overDaily ? 'warning' : 'ok'), padding: spacing.md, borderRadius: radius.md + 2, gap: spacing.sm }}>
              <View style={styles.row}>
                <Icon name={overDaily ? 'alert-circle-outline' : 'calendar-today'} size={20} color={statusColor(c, overDaily ? 'warning' : 'ok')} />
                <AppText style={{ flex: 1 }}>
                  Hari ini kamu sudah menggunakan <AppText variant="bold" money>{formatIDR(info.todaySpend)}</AppText> dari target
                  pengeluaran harian <AppText variant="bold" money>{formatIDR(info.dailyTarget)}</AppText>.
                </AppText>
              </View>
            </View>
          </Card>
        )}
      </Animated.View>

      {data.categoryRows.length > 0 && (
        <Animated.View entering={enter(2)} style={{ gap: spacing.md }}>
          <SectionTitle title="Budget kategori" action="Lihat semua" onAction={() => router.navigate('/budget')} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginHorizontal: -spacing.lg }}
            contentContainerStyle={{ gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: 6 }}>
            {data.categoryRows.slice(0, 8).map((row) => (
              <CategoryCard key={row.category.id} {...row} onPress={() => router.navigate('/budget')} />
            ))}
          </ScrollView>
        </Animated.View>
      )}

      {data.transactions.length > 0 && (
        <Animated.View entering={enter(3)} style={{ gap: spacing.md }}>
          <SectionTitle title="Insight" />
          <View style={styles.wrap}>
            <InsightTile icon="calendar-today" color={c.saving} label="Hari ini" value={formatIDR(info.todaySpend)} />
            <InsightTile icon="chart-timeline-variant" color={c.saving} label="Rata-rata / hari" value={formatIDR(info.averagePerDay)} />
            <InsightTile
              icon={top?.icon ?? 'tag'}
              color={top?.color ?? c.muted}
              label="Kategori terbesar"
              value={top?.name ?? '-'}
              note={info.topCategory ? formatIDR(info.topCategory.amount) : undefined}
            />
            <InsightTile
              icon={info.onTrack ? 'check-decagram' : 'alert-decagram'}
              color={info.onTrack ? c.positive : c.warning}
              label="Estimasi akhir bulan"
              value={formatIDR(info.projectedCashLeft)}
              note={budget ? (info.onTrack ? 'Masih sesuai budget' : `Bisa lebih ${formatIDR(-info.projectedBudgetLeft)}`) : undefined}
            />
          </View>
        </Animated.View>
      )}

      <Animated.View entering={enter(4)} style={{ gap: spacing.md }}>
        <SectionTitle
          title="Transaksi terakhir"
          action="Lihat semua"
          onAction={() => {
            resetFilters();
            router.navigate('/transactions');
          }}
        />
        <Card style={{ paddingVertical: spacing.sm, gap: 0 }}>
          {data.recent.length === 0 ? (
            <EmptyState
              icon="receipt-text-outline"
              title="Belum ada transaksi"
              message="Catat pengeluaran atau pemasukan pertamamu."
              action="Tambah transaksi"
              onAction={() => router.push('/transaction/new')}
            />
          ) : (
            data.recent.slice(0, 6).map((tx, i) => (
              <View key={tx.id}>
                {i > 0 && <Divider inset={56} />}
                <TransactionItem tx={tx} onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: tx.id } })} />
              </View>
            ))
          )}
        </Card>
      </Animated.View>
    </Screen>
  );
}
