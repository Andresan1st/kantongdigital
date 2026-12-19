import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fonts, radius, shadow, useTheme } from '@/theme';
import { tapHaptic } from '@/utils/haptics';
import { AppText, Icon, PressableScale } from '.';

const ICONS: Record<string, [string, string]> = {
  index: ['home-variant', 'home-variant-outline'],
  transactions: ['text-box', 'text-box-outline'],
  savings: ['piggy-bank', 'piggy-bank-outline'],
};

/** Floating tab bar with the labelled record button at the end. */
export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const c = useTheme();
  const insets = useSafeAreaInsets();

  const tab = (index: number) => {
    const route = state.routes[index];
    const focused = state.index === index;
    const label = String(descriptors[route.key].options.title ?? route.name);
    const [active, inactive] = ICONS[route.name] ?? ['circle', 'circle-outline'];
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected: focused }}
        style={styles.tab}
        onPress={() => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) {
            tapHaptic();
            navigateToTab(route.key);
          }
        }}>
        <View style={[styles.pill, focused && { backgroundColor: c.soft }]}>
          <Icon name={focused ? active : inactive} size={22} color={focused ? c.accentText : c.subtle} />
        </View>
        <AppText variant="tiny" color={focused ? c.accentText : c.muted} style={{ fontFamily: focused ? fonts.bold : fonts.medium }}>
          {label}
        </AppText>
      </Pressable>
    );
  };

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]} pointerEvents="box-none">
      <View style={[styles.bar, { backgroundColor: c.card, borderColor: c.dark ? c.border : 'transparent' }, shadow(c, 2)]}>
        {state.routes.map((_, i) => tab(i))}
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Catat transaksi"
          onPress={() => router.push('/transaction/new')}
          style={[styles.add, { backgroundColor: c.primary }]}>
          <Icon name="plus" size={22} color={c.onPrimary} />
          <AppText variant="bold" color={c.onPrimary} style={{ fontWeight: '700' }}>Catat</AppText>
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 12 },
  bar: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.xl, borderWidth: 1, height: 70, paddingLeft: 4, paddingRight: 9 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  pill: { width: 46, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  add: { flexDirection: 'row', gap: 4, height: 52, paddingLeft: 14, paddingRight: 18, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
});
