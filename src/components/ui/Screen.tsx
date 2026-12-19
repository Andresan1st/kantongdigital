import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing, useTheme } from '@/theme';
import { AppText, styles } from '.';

/** Height reserved at the bottom of tab screens for the floating tab bar. */
export const TAB_BAR_SPACE = 110;

/** Tab screen: safe area, large title, scrolling content. */
export function Screen({ title, subtitle, right, children, header }: {
  title?: string; subtitle?: string; right?: ReactNode; children: ReactNode; header?: ReactNode;
}) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.md, paddingBottom: TAB_BAR_SPACE + insets.bottom, gap: spacing.lg }}>
        {header ?? (
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              {subtitle && <AppText variant="small" color={c.muted}>{subtitle}</AppText>}
              <AppText variant="title">{title}</AppText>
            </View>
            {right}
          </View>
        )}
        {children}
      </ScrollView>
    </View>
  );
}

/** Scrolling form used by the modal screens, with an optional pinned footer. */
export function FormScreen({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: footer ? spacing.lg : insets.bottom + spacing.xxl, gap: spacing.lg + 2 }}>
        {children}
      </ScrollView>
      {footer && (
        <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: insets.bottom + spacing.md, backgroundColor: c.bg, borderTopWidth: 1, borderTopColor: c.border, gap: spacing.sm }}>
          {footer}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
