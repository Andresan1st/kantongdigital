import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import {
  Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type PressableProps, type StyleProp, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import Animated, {
  Easing, FadeIn, SlideInDown, useAnimatedProps, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { applyKey, type KeypadKey } from '@/domain/keypad';
import { fontForWeight, fonts, radius, shadow, spacing, useTheme } from '@/theme';
import { addPeriods, formatDate, formatPeriod, toDate, toDateString } from '@/utils/date';
import { tapHaptic } from '@/utils/haptics';
import { formatDigits, parseAmount } from '@/utils/money';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export function Icon({ name, size = 22, color }: { name: string; size?: number; color?: string }) {
  const c = useTheme();
  return <MaterialCommunityIcons name={name as IconName} size={size} color={color ?? c.text} />;
}

const VARIANTS = {
  hero: { fontSize: 34, lineHeight: 42, fontWeight: '800', letterSpacing: -0.8 },
  display: { fontSize: 28, lineHeight: 36, fontWeight: '800', letterSpacing: -0.6 },
  title: { fontSize: 24, lineHeight: 31, fontWeight: '800', letterSpacing: -0.4 },
  heading: { fontSize: 16.5, lineHeight: 23, fontWeight: '700', letterSpacing: -0.1 },
  body: { fontSize: 14.5, lineHeight: 21, fontWeight: '400' },
  bold: { fontSize: 14.5, lineHeight: 21, fontWeight: '600' },
  small: { fontSize: 12.5, lineHeight: 17, fontWeight: '500' },
  tiny: { fontSize: 11, lineHeight: 14, fontWeight: '600', letterSpacing: 0.2 },
} satisfies Record<string, TextStyle>;

/** Text in Plus Jakarta Sans: `fontWeight` is turned into the matching font file. */
export function AppText({
  variant = 'body', color, style, money, ...props
}: TextProps & { variant?: keyof typeof VARIANTS; color?: string; money?: boolean }) {
  const c = useTheme();
  const flat = StyleSheet.flatten([VARIANTS[variant], { color: color ?? c.text }, style]) ?? {};
  const { fontWeight, ...rest } = flat;
  return (
    <Text
      {...props}
      style={[rest, { fontFamily: fontForWeight(fontWeight) }, money && { fontVariant: ['tabular-nums'] }]}
    />
  );
}

/** Pressable that springs down a little and gives a light haptic tick. */
export function PressableScale({
  children, style, haptic = true, scaleTo = 0.97, dimDisabled = true, onPress, ...props
}: PressableProps & { dimDisabled?: boolean; style?: StyleProp<ViewStyle>; haptic?: boolean; scaleTo?: number; children: ReactNode }) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const flat = StyleSheet.flatten(style) ?? {};
  const outer: ViewStyle = {
    flex: flat.flex, flexGrow: flat.flexGrow, flexShrink: flat.flexShrink, flexBasis: flat.flexBasis,
    width: flat.width, alignSelf: flat.alignSelf,
  };
  return (
    <Pressable
      {...props}
      style={outer}
      onPressIn={(e) => {
        scale.set(withSpring(scaleTo, { damping: 18, stiffness: 400 }));
        props.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.set(withSpring(1, { damping: 14, stiffness: 300 }));
        props.onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic) tapHaptic();
        onPress?.(e);
      }}>
      <Animated.View style={[style, (flat.flex != null || flat.flexGrow != null) && { flexGrow: 1 }, flat.width != null && { width: '100%' }, animated, props.disabled && dimDisabled && { opacity: 0.45 }]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Card({ children, style, padded = true }: { children: ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean }) {
  const c = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: c.card, borderColor: c.dark ? c.border : 'transparent' },
        shadow(c),
        !padded && { padding: 0 },
        style,
      ]}>
      {children}
    </View>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const c = useTheme();
  return (
    <View style={styles.rowBetween}>
      <AppText variant="heading">{title}</AppText>
      {action && (
        <Pressable onPress={onAction} hitSlop={12} accessibilityRole="button" style={[styles.row, { gap: 2 }]}>
          <AppText variant="small" color={c.accentText} style={{ fontWeight: '700' }}>{action}</AppText>
          <Icon name="chevron-right" size={16} color={c.accentText} />
        </Pressable>
      )}
    </View>
  );
}

export function Button({
  title, onPress, variant = 'primary', icon, disabled, style, small,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'soft' | 'danger' | 'ghost';
  icon?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
}) {
  const c = useTheme();
  const bg = { primary: c.primary, soft: c.soft, danger: c.dangerSoft, ghost: 'transparent' }[variant];
  const fg = { primary: c.onPrimary, soft: c.softText, danger: c.danger, ghost: c.accentText }[variant];
  // A disabled primary button often says what is missing, so its text stays readable.
  const off = disabled && variant === 'primary';
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled}
      dimDisabled={!off}
      onPress={onPress}
      style={[styles.button, small && { minHeight: 42, borderRadius: radius.md }, { backgroundColor: off ? c.border : bg }, style]}>
      {icon && <Icon name={icon} size={small ? 18 : 20} color={off ? c.muted : fg} />}
      <AppText variant="bold" color={off ? c.muted : fg} style={{ fontWeight: '700' }}>{title}</AppText>
    </PressableScale>
  );
}

export function IconButton({ icon, label, onPress, color, filled }: { icon: string; label: string; onPress: () => void; color?: string; filled?: boolean }) {
  const c = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      scaleTo={0.9}
      style={[styles.iconButton, filled && [{ backgroundColor: c.card }, shadow(c)]]}>
      <Icon name={icon} size={22} color={color} />
    </PressableScale>
  );
}

export function Chip({ label, selected, onPress, icon, onRemove }: {
  label: string; selected: boolean; onPress: () => void; icon?: string; onRemove?: () => void;
}) {
  const c = useTheme();
  const fg = selected ? c.onPrimary : c.text;
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      scaleTo={0.95}
      style={[styles.chip, { backgroundColor: selected ? c.primary : c.card, borderColor: selected ? c.primary : c.border }]}>
      {icon && <Icon name={icon} size={16} color={fg} />}
      <AppText variant="small" color={fg} style={{ fontWeight: '600' }}>{label}</AppText>
      {onRemove && (
        <Pressable onPress={onRemove} hitSlop={10} accessibilityLabel={`Hapus filter ${label}`}>
          <Icon name="close-circle" size={16} color={fg} />
        </Pressable>
      )}
    </PressableScale>
  );
}

export function ChipRow<T extends string | number | null>({
  options, value, onChange, scroll,
}: {
  options: { value: T; label: string; icon?: string }[];
  value: T;
  onChange: (v: T) => void;
  scroll?: boolean;
}) {
  const chips = options.map((o) => (
    <Chip key={String(o.value)} label={o.label} icon={o.icon} selected={o.value === value} onPress={() => onChange(o.value)} />
  ));
  if (!scroll) return <View style={styles.wrap}>{chips}</View>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginHorizontal: -spacing.lg }}
      contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.lg }}>
      {chips}
    </ScrollView>
  );
}

export function Segmented<T extends string>({
  options, value, onChange,
}: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const c = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: c.dark ? c.cardAlt : '#E9EEEC' }]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              if (!active) tapHaptic();
              onChange(o.value);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[styles.segment, active && [{ backgroundColor: c.card }, shadow(c)]]}>
            <AppText variant="small" color={active ? c.text : c.muted} style={{ fontWeight: active ? '700' : '600' }} numberOfLines={1}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ProgressBar({ percent, color, height = 8, track }: { percent: number; color?: string; height?: number; track?: string }) {
  const c = useTheme();
  const width = useSharedValue(0);
  useEffect(() => {
    width.set(withTiming(Math.min(100, Math.max(0, percent)), { duration: 700, easing: Easing.out(Easing.cubic) }));
  }, [percent, width]);
  const animated = useAnimatedStyle(() => ({ width: `${width.value}%` }));
  return (
    <View style={{ height, borderRadius: height, backgroundColor: track ?? (c.dark ? c.border : '#EDF1EF'), overflow: 'hidden' }}>
      <Animated.View style={[{ height, borderRadius: height, backgroundColor: color ?? c.primary }, animated]} />
    </View>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Circular progress; children render in the middle. */
export function Ring({ percent, size = 96, stroke = 10, color, track, children }: {
  percent: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode;
}) {
  const c = useTheme();
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withTiming(Math.min(100, Math.max(0, percent)) / 100, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [percent, progress]);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - progress.value) }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track ?? (c.dark ? c.border : '#EDF1EF')} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color ?? c.primary} strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={[length, length]} animatedProps={animatedProps}
          rotation={-90} originX={size / 2} originY={size / 2}
        />
      </Svg>
      {children}
    </View>
  );
}

export function EmptyState({ icon, title, message, action, onAction }: {
  icon: string; title: string; message: string; action?: string; onAction?: () => void;
}) {
  const c = useTheme();
  return (
    <Animated.View entering={FadeIn.duration(300)} style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: c.soft }]}>
        <View style={[styles.emptyIconInner, { backgroundColor: c.card }]}>
          <Icon name={icon} size={30} color={c.accentText} />
        </View>
      </View>
      <AppText variant="heading" style={{ textAlign: 'center' }}>{title}</AppText>
      <AppText color={c.muted} style={{ textAlign: 'center', maxWidth: 280 }}>{message}</AppText>
      {action && onAction && <Button title={action} onPress={onAction} variant="soft" small style={{ marginTop: spacing.sm, paddingHorizontal: spacing.xl }} />}
    </Animated.View>
  );
}

/** Placeholder while a query runs; shows the problem when the query failed. */
export function Loading({ error, height = 220 }: { error?: Error; height?: number }) {
  return error ? <EmptyState icon="alert-outline" title="Data tidak bisa dibuka" message={error.message} /> : <Skeleton height={height} />;
}

export function Skeleton({ height = 90, radiusSize = radius.lg }: { height?: number; radiusSize?: number }) {
  const c = useTheme();
  const opacity = useSharedValue(1);
  useEffect(() => {
    opacity.set(withRepeat(withTiming(0.45, { duration: 750 }), -1, true));
  }, [opacity]);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[{ height, borderRadius: radiusSize, backgroundColor: c.dark ? c.card : '#E4E9E7' }, animated]} />;
}

export function Divider({ inset = 0 }: { inset?: number }) {
  const c = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginLeft: inset }} />;
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  const c = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText variant="small" color={c.muted} style={{ fontWeight: '600' }}>{label}</AppText>
      {children}
      {hint && <AppText variant="small" color={c.subtle}>{hint}</AppText>}
    </View>
  );
}

export function Input({ icon, style, ...props }: ComponentProps<typeof TextInput> & { icon?: string }) {
  const c = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.input, styles.amount, { backgroundColor: c.card, borderColor: focused ? c.accentText : c.border }]}>
      {icon && <Icon name={icon} size={20} color={c.subtle} />}
      <TextInput
        placeholderTextColor={c.subtle}
        {...props}
        onFocus={(e) => { setFocused(true); props.onFocus?.(e); }}
        onBlur={(e) => { setFocused(false); props.onBlur?.(e); }}
        style={[{ flex: 1, color: c.text, fontSize: 15, fontFamily: fonts.medium, paddingVertical: 12 }, style]}
      />
      {!!props.value && props.onChangeText && icon === 'magnify' && (
        <Pressable onPress={() => props.onChangeText?.('')} hitSlop={10} accessibilityLabel="Hapus pencarian">
          <Icon name="close-circle" size={18} color={c.subtle} />
        </Pressable>
      )}
    </View>
  );
}

export function AmountInput({ value, onChange, autoFocus, label }: {
  value: number; onChange: (v: number) => void; autoFocus?: boolean; label?: string;
}) {
  const c = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.input, styles.amount, { backgroundColor: c.card, borderColor: focused ? c.accentText : c.border }]}>
      <AppText variant="bold" color={c.subtle}>Rp</AppText>
      <TextInput
        accessibilityLabel={label ?? 'Nominal'}
        value={value ? formatDigits(value) : ''}
        onChangeText={(t) => onChange(parseAmount(t))}
        keyboardType="number-pad"
        placeholder="0"
        placeholderTextColor={c.subtle}
        autoFocus={autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{ flex: 1, color: c.text, fontSize: 15.5, fontFamily: fonts.bold, paddingVertical: 12, paddingHorizontal: 0, fontVariant: ['tabular-nums'] }}
      />
    </View>
  );
}

const KEYS: KeypadKey[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'back'];

/** Numeric keypad for entering rupiah without the system keyboard. */
export function Keypad({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const c = useTheme();
  return (
    <View style={styles.keypad}>
      {KEYS.map((key) => (
        <PressableScale
          key={key}
          scaleTo={0.92}
          accessibilityRole="button"
          accessibilityLabel={key === 'back' ? 'Hapus angka' : key}
          onPress={() => onChange(applyKey(value, key))}
          onLongPress={key === 'back' ? () => onChange(0) : undefined}
          style={[styles.key, { backgroundColor: key === 'back' ? c.soft : c.card }, shadow(c)]}>
          {key === 'back'
            ? <Icon name="backspace-outline" size={24} color={c.softText} />
            : <AppText variant="title" style={{ fontWeight: '600', fontSize: 22 }}>{key}</AppText>}
        </PressableScale>
      ))}
    </View>
  );
}

/** Bottom sheet built on Modal; content slides up over a dimmed backdrop. */
export function Sheet({ visible, onClose, title, children, footer }: {
  visible: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode;
}) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: c.overlay }]} onPress={onClose} accessibilityLabel="Tutup" />
      <View style={{ flex: 1, justifyContent: 'flex-end' }} pointerEvents="box-none">
        <Animated.View
          entering={SlideInDown.springify().damping(20).stiffness(180)}
          style={[styles.sheet, { backgroundColor: c.bg, paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={[styles.grabber, { backgroundColor: c.border }]} />
          <View style={[styles.rowBetween, { marginBottom: spacing.md }]}>
            <AppText variant="heading" style={{ fontSize: 18 }}>{title}</AppText>
            <IconButton icon="close" label="Tutup" onPress={onClose} color={c.muted} />
          </View>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: spacing.lg, paddingBottom: spacing.md }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer}
        </Animated.View>
      </View>
    </Modal>
  );
}

/** Keypad in a bottom sheet for changing a single amount. Mount it only while open. */
export function AmountSheet({ title, text, initial, action, busy, onSave, onClose }: {
  title: string; text?: string; initial: number; action: string; busy?: boolean;
  onSave: (amount: number) => void; onClose: () => void;
}) {
  const c = useTheme();
  const [amount, setAmount] = useState(initial);
  return (
    <Sheet visible onClose={onClose} title={title} footer={<Button title={action} disabled={busy} onPress={() => onSave(amount)} />}>
      {text && <AppText color={c.muted}>{text}</AppText>}
      <AppText variant="hero" money numberOfLines={1} adjustsFontSizeToFit style={{ textAlign: 'center' }}>Rp{formatDigits(amount)}</AppText>
      <Keypad value={amount} onChange={setAmount} />
    </Sheet>
  );
}

function PickerButton({ text, icon, onPress }: { text: string; icon: string; onPress: () => void }) {
  const c = useTheme();
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" style={[styles.input, styles.amount, { backgroundColor: c.card, borderColor: c.border }]}>
      <Icon name={icon} size={20} color={c.accentText} />
      <AppText variant="bold" style={{ flex: 1 }}>{text}</AppText>
      <Icon name="chevron-down" size={20} color={c.subtle} />
    </PressableScale>
  );
}

export function DateField({ value, onChange, chipLabel }: {
  value: string; onChange: (date: string) => void;
  /** Shows a small chip with this label instead of a full width field. */
  chipLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      {chipLabel
        ? <Chip label={chipLabel} icon="calendar-month-outline" selected={false} onPress={() => setOpen((o) => !o)} />
        : <PickerButton icon="calendar-month-outline" text={formatDate(value, 'EEE, d MMM yyyy')} onPress={() => setOpen((o) => !o)} />}
      {open && (
        <DateTimePicker
          value={toDate(value)}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onValueChange={(_, date) => {
            setOpen(false);
            onChange(toDateString(date));
          }}
          onDismiss={() => setOpen(false)}
        />
      )}
    </View>
  );
}

export function TimeField({ hour, minute, onChange }: { hour: number; minute: number; onChange: (h: number, m: number) => void }) {
  const [open, setOpen] = useState(false);
  const value = new Date(2000, 0, 1, hour, minute);
  const text = `${String(hour).padStart(2, '0')}.${String(minute).padStart(2, '0')} WIB`;
  return (
    <View>
      <PickerButton icon="clock-outline" text={text} onPress={() => setOpen((o) => !o)} />
      {open && (
        <DateTimePicker
          value={value}
          mode="time"
          is24Hour
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onValueChange={(_, date) => {
            if (Platform.OS !== 'ios') setOpen(false);
            onChange(date.getHours(), date.getMinutes());
          }}
          onDismiss={() => setOpen(false)}
        />
      )}
    </View>
  );
}

export function MonthSwitcher({ period, onChange }: { period: string; onChange: (p: string) => void }) {
  const c = useTheme();
  return (
    <View style={[styles.rowBetween, styles.monthSwitcher, { backgroundColor: c.card, borderColor: c.dark ? c.border : 'transparent' }, shadow(c)]}>
      <IconButton icon="chevron-left" label="Bulan sebelumnya" onPress={() => onChange(addPeriods(period, -1))} color={c.accentText} />
      <View style={[styles.row, { gap: spacing.sm }]}>
        <Icon name="calendar-month" size={18} color={c.accentText} />
        <AppText variant="heading">{formatPeriod(period)}</AppText>
      </View>
      <IconButton icon="chevron-right" label="Bulan berikutnya" onPress={() => onChange(addPeriods(period, 1))} color={c.accentText} />
    </View>
  );
}

export const confirm = (title: string, message: string, action: string, onConfirm: () => void, destructive = true) =>
  Alert.alert(title, message, [
    { text: 'Batal', style: 'cancel' },
    { text: action, style: destructive ? 'destructive' : 'default', onPress: onConfirm },
  ]);

export const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, borderWidth: 1, padding: spacing.lg + 2, gap: spacing.md },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  button: {
    minHeight: 54, borderRadius: radius.lg, paddingHorizontal: spacing.lg,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
  },
  iconButton: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, minHeight: 38,
    borderRadius: radius.pill, borderWidth: 1,
  },
  segmented: { flexDirection: 'row', borderRadius: radius.md + 2, padding: 4 },
  segment: { flex: 1, minHeight: 40, borderRadius: radius.md - 2, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 52, borderRadius: radius.md + 2, borderWidth: 1.5, paddingHorizontal: spacing.md + 2 },
  amount: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl, paddingHorizontal: spacing.lg },
  emptyIcon: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  emptyIconInner: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
  keypad: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, justifyContent: 'space-between' },
  key: { width: '31.5%', height: 44, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: spacing.lg + 2, paddingTop: spacing.sm, maxHeight: '88%' },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, marginBottom: spacing.md },
  monthSwitcher: { borderRadius: radius.lg, borderWidth: 1, paddingHorizontal: 4, minHeight: 52 },
});
