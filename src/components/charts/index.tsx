import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { AppText, ProgressBar, styles } from '@/components/ui';
import { fonts, radius, spacing, useTheme } from '@/theme';
import { tapHaptic } from '@/utils/haptics';
import { formatCompact, formatIDR, formatPercent } from '@/utils/money';

const HEIGHT = 180;
const TOP = 22;
const BOTTOM = 24;
const PLOT = HEIGHT - TOP - BOTTOM;

export interface Series { name: string; color: string }
export interface Group { key: string; label: string; values: number[] }

/** Vertical rounded bars, one or more per group. Tap a group to see exact values. */
export function BarChart({ groups, series }: { groups: Group[]; series: Series[] }) {
  const c = useTheme();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const max = Math.max(1, ...groups.flatMap((g) => g.values));
  const slot = Math.max(series.length * 16 + 14, width / Math.max(1, groups.length));
  const chartWidth = slot * groups.length;
  const barWidth = Math.min(series.length > 1 ? 16 : 22, (slot - 10) / series.length);
  const selected = groups.find((g) => g.key === picked);

  return (
    <View style={{ gap: spacing.md }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={[styles.rowBetween, { alignItems: 'flex-start' }]}>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="tiny" color={c.muted}>{selected ? selected.label : 'Tertinggi'}</AppText>
          {selected ? (
            series.map((s, i) => (
              <AppText key={s.name} variant="bold" money color={series.length > 1 ? s.color : c.text}>
                {series.length > 1 ? `${s.name} ` : ''}{formatIDR(selected.values[i])}
              </AppText>
            ))
          ) : (
            <AppText variant="bold" money>{formatIDR(Math.max(0, ...groups.flatMap((g) => g.values)))}</AppText>
          )}
        </View>
        {series.length > 1 && (
          <View style={{ gap: 4 }}>
            {series.map((s) => <Legend key={s.name} color={s.color} label={s.name} />)}
          </View>
        )}
      </View>
      {width > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Svg width={chartWidth} height={HEIGHT}>
            {[0, 0.5, 1].map((f) => (
              <Line key={f} x1={0} x2={chartWidth} y1={TOP + PLOT * f} y2={TOP + PLOT * f}
                stroke={c.border} strokeWidth={1} strokeDasharray={f === 1 ? undefined : [4, 5]} />
            ))}
            {groups.map((g, i) => {
              const x = i * slot + (slot - barWidth * series.length) / 2;
              const dim = picked !== null && picked !== g.key;
              const isPicked = picked === g.key;
              return (
                <G key={g.key}>
                  {isPicked && <Rect x={i * slot + 2} y={TOP - 8} width={slot - 4} height={PLOT + 8} rx={10} fill={c.soft} opacity={0.7} />}
                  {g.values.map((v, j) => {
                    const h = v > 0 ? Math.max(4, (v / max) * PLOT) : 0;
                    return (
                      <Rect key={j} x={x + j * barWidth + 1.5} y={TOP + PLOT - h} width={barWidth - 3} height={h}
                        rx={Math.min(6, (barWidth - 3) / 2)} fill={series[j].color} opacity={dim ? 0.3 : 1} />
                    );
                  })}
                  {series.length === 1 && slot >= 36 && g.values[0] > 0 && !dim && (
                    <SvgText x={i * slot + slot / 2} y={TOP + PLOT - (g.values[0] / max) * PLOT - 6} fontSize={9.5}
                      fontFamily={fonts.semibold} fill={c.muted} textAnchor="middle">
                      {formatCompact(g.values[0])}
                    </SvgText>
                  )}
                  <SvgText x={i * slot + slot / 2} y={HEIGHT - 6} fontSize={10.5} fontFamily={isPicked ? fonts.bold : fonts.medium}
                    fill={isPicked ? c.text : c.subtle} textAnchor="middle">{g.label}</SvgText>
                  <Rect x={i * slot} y={0} width={slot} height={HEIGHT} fill="transparent"
                    onPress={() => { tapHaptic(); setPicked(picked === g.key ? null : g.key); }} />
                </G>
              );
            })}
          </Svg>
        </ScrollView>
      )}
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={[styles.row, { gap: 6 }]}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
      <AppText variant="tiny">{label}</AppText>
    </View>
  );
}

export function DonutChart({ slices }: { slices: { key: string; label: string; value: number; color: string }[] }) {
  const c = useTheme();
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  const size = 190;
  const stroke = 24;
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const gap = slices.length > 1 ? 3 : 0;
  const offsets = slices.map((_, i) => slices.slice(0, i).reduce((sum, s) => sum + s.value, 0) / total);
  return (
    <View style={{ gap: spacing.lg }}>
      <View style={{ alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size} height={size}>
          <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
            {slices.map((s, i) => (
              <Circle key={s.key} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.color} strokeWidth={stroke}
                strokeDasharray={[Math.max(0.1, (s.value / total) * length - gap), length]} strokeDashoffset={-offsets[i] * length} />
            ))}
          </G>
        </Svg>
        <View style={{ position: 'absolute', alignItems: 'center' }}>
          <AppText variant="tiny" color={c.muted}>Total pengeluaran</AppText>
          <AppText variant="heading" money>{formatIDR(total)}</AppText>
        </View>
      </View>
      <View style={{ gap: spacing.md }}>
        {slices.map((s) => {
          const percent = (s.value / total) * 100;
          return (
            <View key={s.key} style={{ gap: 6 }}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}><Legend color={s.color} label={s.label} /></View>
                <AppText variant="tiny" color={c.muted} money>{formatPercent(Math.round(percent * 10) / 10)}</AppText>
                <AppText variant="small" money style={{ fontWeight: '700', minWidth: 96, textAlign: 'right' }}>{formatIDR(s.value)}</AppText>
              </View>
              <View style={{ borderRadius: radius.pill }}>
                <ProgressBar percent={percent} color={s.color} height={5} />
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}
