import { Tabs } from 'expo-router/js-tabs';
import { TabBar } from '@/components/ui/TabBar';
import { useTheme } from '@/theme';

export default function TabsLayout() {
  const c = useTheme();
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg } }}>
      <Tabs.Screen name="index" options={{ title: 'Beranda' }} />
      <Tabs.Screen name="transactions" options={{ title: 'Transaksi' }} />
      <Tabs.Screen name="budget" options={{ title: 'Budget' }} />
      <Tabs.Screen name="savings" options={{ title: 'Tabungan' }} />
      <Tabs.Screen name="reports" options={{ title: 'Laporan' }} />
    </Tabs>
  );
}
