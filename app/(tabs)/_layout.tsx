/**
 * Tab Navigation Layout
 */

import { Tabs, useRouter } from 'expo-router';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, FileText, Camera, CheckSquare, Bell, User, CalendarDays, Bot } from 'lucide-react-native';
import { SPACING, FONT_SIZES, BORDER_RADIUS } from '../../src/utils/constants';
import { useUnreadCount } from '../../src/hooks/useNotifications';
import { useHasFeature } from '../../src/hooks/useBilling';
import { showsPlanGatedFeatures } from '../../src/utils/inAppPurchases';
import { useColors, useThemedStyles } from '../../src/theme/useTheme';
import type { Palette } from '../../src/theme/palettes';
import { useTranslation } from '../../src/hooks';
import { AiConsentSheet } from '../../src/components/AiConsentSheet';

function NotificationTabIcon({ color, size }: { color: string; size: number }) {
  const styles = useThemedStyles(createStyles);
  const { data } = useUnreadCount();
  const count = data?.unreadCount ?? 0;

  return (
    <View style={styles.notificationIconContainer}>
      <Bell color={color} size={size} />
      {count > 0 && (
        <View style={styles.notificationBadge}>
          <Text style={styles.notificationBadgeText}>
            {count > 9 ? '9+' : count}
          </Text>
        </View>
      )}
    </View>
  );
}

function AssistantHeaderButton() {
  const styles = useThemedStyles(createStyles);
  const COLORS = useColors();
  const router = useRouter();
  // AI turns cost money — hidden on plans without AI features (backend
  // enforces the same gate server-side).
  const hasAiFeatures = useHasFeature('ai_explanation');

  // iOS shows no plan-gated features (see showsPlanGatedFeatures).
  if (!showsPlanGatedFeatures || !hasAiFeatures) return null;

  return (
    <TouchableOpacity
      onPress={() => router.push('/assistant')}
      style={styles.headerButton}
      accessibilityRole="button"
      accessibilityLabel="Open EI Assistant"
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      testID="assistant-launcher"
    >
      <Bot color={COLORS.lavender} size={22} />
    </TouchableOpacity>
  );
}

function CalendarHeaderButton() {
  const styles = useThemedStyles(createStyles);
  const COLORS = useColors();
  const router = useRouter();

  return (
    <TouchableOpacity
      onPress={() => router.push('/calendar')}
      style={styles.headerButton}
      accessibilityRole="button"
      accessibilityLabel="Open deadline calendar"
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
    >
      <CalendarDays color={COLORS.primary} size={22} />
    </TouchableOpacity>
  );
}

export default function TabLayout() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const COLORS = useColors();
  // React Navigation normally pads the tab bar for the bottom safe area
  // itself, but only when it's left to size the bar on its own — setting an
  // explicit tabBarStyle.height (as below) opts out of that automatic
  // handling. On Android 15+'s mandatory edge-to-edge display (this app
  // targets API 36) that left the bar's fixed 62px drawing under the system
  // gesture bar, covering the "Tasks" label on every screen (BUG-009).
  const insets = useSafeAreaInsets();
  return (
    <>
      {/* Asks before notice content goes to the AI provider (guideline 5.1.2(i)) */}
      <AiConsentSheet />
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: COLORS.primary,
          tabBarInactiveTintColor: COLORS.gray[400],
          tabBarStyle: {
            backgroundColor: COLORS.white,
            borderTopWidth: 1,
            borderTopColor: COLORS.gray[200],
            paddingBottom: 6 + insets.bottom,
            paddingTop: 6,
            height: 62 + insets.bottom,
          },
          tabBarLabelStyle: {
            fontSize: 12,
            fontWeight: '600',
          },
          headerStyle: {
            backgroundColor: COLORS.white,
            borderBottomWidth: 1,
            borderBottomColor: COLORS.gray[200],
          },
          headerShadowVisible: false,
          headerTintColor: COLORS.gray[900],
          headerTitleStyle: {
            fontWeight: '800',
            color: COLORS.gray[900],
            letterSpacing: -0.3,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: t('tabs.home'),
            tabBarIcon: ({ color, size }) => <Home color={color} size={size} />,
            headerTitle: 'EffortlessInsight',
            headerRight: () => <AssistantHeaderButton />,
          }}
        />
        <Tabs.Screen
          name="notices"
          options={{
            title: t('tabs.notices'),
            tabBarIcon: ({ color, size }) => <FileText color={color} size={size} />,
            headerTitle: t('tabs.notices'),
          }}
        />
        <Tabs.Screen
          name="upload"
          options={{
            title: t('tabs.upload'),
            tabBarIcon: ({ color, focused }) => (
              <View style={[styles.scanButton, focused && styles.scanButtonActive]}>
                <Camera color={COLORS.white} size={24} />
              </View>
            ),
            headerTitle: t('upload.title'),
            tabBarLabel: () => null, // Hide label for center button
            // The label above is hidden for sighted users, but TalkBack still
            // needs something to announce — without this it read only "button"
            // (BUG-039).
            tabBarAccessibilityLabel: 'Scan notice',
          }}
        />
        <Tabs.Screen
          name="tasks"
          options={{
            title: t('tabs.tasks'),
            tabBarIcon: ({ color, size }) => <CheckSquare color={color} size={size} />,
            headerTitle: t('dashboard.myTasks'),
            // The calendar lives here rather than as a seventh tab: it shows the
            // deadlines of these tasks (and of notices), and seven tabs does not
            // fit a phone's bottom bar (TC-MOB-047).
            headerRight: () => <CalendarHeaderButton />,
          }}
        />
        <Tabs.Screen
          name="notifications"
          options={{
            title: t('tabs.alerts'),
            tabBarIcon: ({ color, size }) => (
              <NotificationTabIcon color={color as string} size={size} />
            ),
            headerTitle: t('tabs.notifications'),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: t('tabs.profile'),
            tabBarIcon: ({ color, size }) => <User color={color} size={size} />,
            headerTitle: t('tabs.profile'),
          }}
        />
      </Tabs>
    </>
  );
}

const createStyles = (COLORS: Palette) =>
  StyleSheet.create({
  headerButton: {
    marginRight: SPACING.md,
  },
  scanButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  scanButtonActive: {
    backgroundColor: COLORS.primaryDark,
  },
  notificationIconContainer: {
    position: 'relative',
  },
  notificationBadge: {
    position: 'absolute',
    top: -4,
    right: -8,
    backgroundColor: COLORS.error,
    borderRadius: BORDER_RADIUS.full,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  notificationBadgeText: {
    color: COLORS.white,
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
  },
});
