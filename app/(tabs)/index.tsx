/**
 * Dashboard/Home Screen
 * Shows overview, statistics, and recent activity
 */

import React from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { AlertCircle, Clock, FileText, ChevronRight, TrendingUp, CheckSquare, CreditCard } from 'lucide-react-native';
import { useNoticeStatistics, useNoticesInfinite } from '../../src/hooks/useNotices';
import { useMyTasks } from '../../src/hooks/useTasks';
import { useCurrentSubscription } from '../../src/hooks/useBilling';
import { useAuthStore } from '../../src/stores';
import { LoadingSpinner, EmptyState } from '../../src/components/common';
import { SPACING, FONT_SIZES, BORDER_RADIUS, RISK_COLORS } from '../../src/utils/constants';
import { canPurchaseInApp, showsPlanGatedFeatures } from '../../src/utils/inAppPurchases';
import { formatCurrency } from '../../src/utils/format';
import { format, differenceInDays } from 'date-fns';
import { useColors, useThemedStyles } from '../../src/theme/useTheme';
import type { Palette } from '../../src/theme/palettes';
import { useTranslation } from '../../src/hooks';

export default function DashboardScreen() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const COLORS = useColors();
  const router = useRouter();
  const { user } = useAuthStore();

  // Fetch dashboard data
  const {
    data: statistics,
    isLoading: statsLoading,
    refetch: refetchStats,
  } = useNoticeStatistics();

  const {
    data: noticesData,
    isLoading: noticesLoading,
    refetch: refetchNotices,
  } = useNoticesInfinite({
    sortBy: 'responseDeadline',
    sortOrder: 'asc',
  });

  const {
    data: tasksData,
    isLoading: tasksLoading,
    refetch: refetchTasks,
  } = useMyTasks({ dueWithin: 'week' });

  const {
    data: subscriptionData,
    refetch: refetchSubscription,
  } = useCurrentSubscription();

  const [refreshing, setRefreshing] = React.useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refetchStats(), refetchNotices(), refetchTasks(), refetchSubscription()]);
    setRefreshing(false);
  };

  // Get urgent notices (due within 7 days)
  const urgentNotices = (noticesData?.pages[0]?.notices || [])
    .filter((n) => n.daysRemaining != null && n.daysRemaining <= 7)
    .slice(0, 3);

  // Get greeting based on time
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return t('dashboard.goodMorning');
    if (hour < 17) return t('dashboard.goodAfternoon');
    return t('dashboard.goodEvening');
  };

  // Was `&&`: the full-screen spinner only showed while ALL THREE queries
  // were still loading, so the instant the fastest one settled, the real
  // dashboard rendered using default/empty data for the other two —
  // "0 Active", "No urgent deadlines", "All tasks completed!" — all genuine
  // empty-state copy, shown while data was still in flight, not actually
  // empty (BUG-040). Swapping the whole screen tree the moment any query
  // settles is also the likeliest cause of a tap landing on Home instead of
  // the tab the user actually pressed right after login (BUG-038).
  const isLoading = statsLoading || noticesLoading || tasksLoading;

  if (isLoading) {
    return <LoadingSpinner fullScreen message={t('dashboard.loadingDashboard')} />;
  }

  const stats = statistics || {
    byStatus: {} as Record<string, number>,
    overdueCount: 0,
    dueThisWeek: 0,
    totalCount: 0,
  };

  const byStatus = (stats.byStatus || {}) as Record<string, number>;
  const activeCount =
    (byStatus['uploaded'] || 0) +
    (byStatus['processing'] || 0) +
    (byStatus['analyzed'] || 0) +
    (byStatus['in_progress'] || 0);

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          colors={[COLORS.primary]}
          tintColor={COLORS.primary}
        />
      }
    >
      {/* Greeting */}
      <View style={styles.greeting}>
        <Text style={styles.greetingText}>
          {getGreeting()}, {user?.name?.split(' ')[0] || t('dashboard.there')}!
        </Text>
        <Text style={styles.greetingSubtext}>{t('dashboard.complianceOverview')}</Text>
      </View>

      {/* Critical Alert Banner */}
      {stats.overdueCount > 0 && (
        <TouchableOpacity
          style={styles.alertBanner}
          onPress={() => router.push('/notices?filter=overdue')}
        >
          <AlertCircle color={COLORS.coral} size={20} />
          <Text style={styles.alertText}>
            {t(
              stats.overdueCount === 1
                ? 'dashboard.overdueAlert'
                : 'dashboard.overdueAlertPlural',
              { count: stats.overdueCount }
            )}
          </Text>
          <ChevronRight color={COLORS.coral} size={20} />
        </TouchableOpacity>
      )}

      {/* Stats Grid */}
      <View style={styles.statsGrid}>
        <StatCard
          label={t('dashboard.active')}
          value={activeCount}
          icon={<FileText size={20} color={COLORS.primary} />}
          color={COLORS.primary}
          tint={COLORS.primaryLight}
          onPress={() => router.push('/notices')}
        />
        <StatCard
          label={t('dashboard.dueSoon')}
          value={stats.dueThisWeek}
          icon={<Clock size={20} color={COLORS.amber} />}
          color={COLORS.amber}
          tint={COLORS.amberLight}
          onPress={() => router.push('/notices?filter=due-soon')}
        />
        <StatCard
          label={t('dashboard.overdue')}
          value={stats.overdueCount}
          icon={<AlertCircle size={20} color={COLORS.coral} />}
          color={COLORS.coral}
          tint={COLORS.coralLight}
          onPress={() => router.push('/notices?filter=overdue')}
        />
      </View>

      {/* Upcoming Deadlines */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{t('dashboard.upcomingDeadlines')}</Text>
          <TouchableOpacity onPress={() => router.push('/notices')}>
            <Text style={styles.sectionLink}>{t('common.viewAll')}</Text>
          </TouchableOpacity>
        </View>

        {urgentNotices.length > 0 ? (
          urgentNotices.map((notice) => (
            <NoticeCard key={notice.id} notice={notice} onPress={() => router.push(`/notices/${notice.id}`)} />
          ))
        ) : (
          <View style={styles.emptySection}>
            <CheckSquare size={32} color={COLORS.success} />
            <Text style={styles.emptySectionText}>{t('dashboard.noUrgentDeadlines')}</Text>
          </View>
        )}
      </View>

      {/* My Tasks */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{t('dashboard.myTasksThisWeek')}</Text>
          <TouchableOpacity onPress={() => router.push('/tasks')}>
            <Text style={styles.sectionLink}>{t('common.viewAll')}</Text>
          </TouchableOpacity>
        </View>

        {tasksData?.tasks && tasksData.tasks.length > 0 ? (
          tasksData.tasks.slice(0, 3).map((task) => (
            <TaskCard key={task.id} task={task} onPress={() => task.notice?.id && router.push(`/notices/${task.notice.id}`)} />
          ))
        ) : (
          <View style={styles.emptySection}>
            <CheckSquare size={32} color={COLORS.success} />
            <Text style={styles.emptySectionText}>{t('dashboard.allTasksCompleted')}</Text>
          </View>
        )}
      </View>

      {/* Usage Summary — plan limits, so not on iOS (see canPurchaseInApp) */}
      {canPurchaseInApp && subscriptionData?.usage && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t('dashboard.usage')}</Text>
            {canPurchaseInApp && (
              <TouchableOpacity onPress={() => router.push('/billing')}>
                <Text style={styles.sectionLink}>{t('dashboard.viewPlan')}</Text>
              </TouchableOpacity>
            )}
          </View>
          <View style={styles.usageCard}>
            <UsageItem
              label="Notices"
              used={subscriptionData.usage.notices.used}
              limit={subscriptionData.usage.notices.limit}
            />
            <UsageItem
              label="Users"
              used={subscriptionData.usage.users.used}
              limit={subscriptionData.usage.users.limit}
            />
            {subscriptionData.usage.apiCalls && (
              <UsageItem
                label="API Calls"
                used={subscriptionData.usage.apiCalls.used}
                limit={subscriptionData.usage.apiCalls.limit}
              />
            )}
          </View>
        </View>
      )}

      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('dashboard.quickActions')}</Text>
        <View style={styles.quickActions}>
          <QuickActionButton
            label={t('dashboard.uploadNotice')}
            icon={<FileText size={24} color={COLORS.primary} />}
            onPress={() => router.push('/upload')}
          />
          <QuickActionButton
            label={t('dashboard.viewTasks')}
            icon={<CheckSquare size={24} color={COLORS.primary} />}
            onPress={() => router.push('/tasks')}
          />
          {canPurchaseInApp && (
            <QuickActionButton
              label={t('dashboard.subscription')}
              icon={<CreditCard size={24} color={COLORS.primary} />}
              onPress={() => router.push('/billing')}
            />
          )}
        </View>
      </View>

      {/* Bottom padding */}
      <View style={{ height: SPACING.xxl }} />
    </ScrollView>
  );
}

// Stat Card Component
function StatCard({
  label,
  value,
  icon,
  color,
  tint,
  onPress,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  color: string;
  tint?: string;
  onPress: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <TouchableOpacity style={styles.statCard} onPress={onPress} activeOpacity={0.85}>
      <View style={[styles.statIcon, tint ? { backgroundColor: tint } : null]}>{icon}</View>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

// Notice Card Component
function NoticeCard({
  notice,
  onPress,
}: {
  notice: { id: string; noticeType?: string; daysRemaining?: number | null; taxAmount?: number | null; riskLevel?: string };
  onPress: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const COLORS = useColors();
  const getRiskColor = (risk?: string) => {
    if (!risk) return COLORS.gray[300];
    return RISK_COLORS[risk as keyof typeof RISK_COLORS] || COLORS.gray[300];
  };

  // Deadline tone: overdue = coral, ≤3 days = amber, else comfortable mint.
  // `== null` (not `=== undefined`) so a notice with no due date is caught
  // whether the API omits daysRemaining or sends it as null — the latter
  // used to fall through to the numeric branches below and render the
  // literal word "null" (BUG-003: "null days left").
  const days = notice.daysRemaining;
  const deadlineTone =
    days == null
      ? { fg: COLORS.gray[500], bg: COLORS.gray[100] }
      : days < 0
        ? { fg: COLORS.coral, bg: COLORS.coralLight }
        : days <= 3
          ? { fg: COLORS.amber, bg: COLORS.amberLight }
          : { fg: COLORS.mint, bg: COLORS.mintLight };

  return (
    <TouchableOpacity style={styles.noticeCard} onPress={onPress} activeOpacity={0.85}>
      <View style={[styles.noticeRail, { backgroundColor: getRiskColor(showsPlanGatedFeatures ? notice.riskLevel : undefined) }]} />
      <View style={styles.noticeIcon}>
        <FileText color={COLORS.primary} size={22} />
      </View>
      <View style={styles.noticeInfo}>
        <Text style={styles.noticeType} numberOfLines={1}>{notice.noticeType || 'Notice'}</Text>
        <Text style={styles.noticeAmount}>
          {formatCurrency(notice.taxAmount, { compact: true })}
        </Text>
      </View>
      <View style={styles.noticeDeadline}>
        <View style={[styles.deadlineChip, { backgroundColor: deadlineTone.bg }]}>
          <Clock color={deadlineTone.fg} size={12} />
          <Text style={[styles.deadlineChipText, { color: deadlineTone.fg }]}>
            {days == null ? 'No due date' : days < 0 ? `${Math.abs(days)}d overdue` : `${days}d left`}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

// Task Card Component
function TaskCard({
  task,
  onPress,
}: {
  task: { id: string; title: string; notice?: { id?: string; noticeType?: string }; priority: string; isOverdue: boolean };
  onPress: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const COLORS = useColors();
  return (
    <TouchableOpacity style={styles.taskCard} onPress={onPress}>
      <View style={[styles.taskPriority, { backgroundColor: RISK_COLORS[task.priority as keyof typeof RISK_COLORS] || COLORS.gray[400] }]} />
      <View style={styles.taskInfo}>
        <Text style={styles.taskTitle} numberOfLines={1}>{task.title}</Text>
        <Text style={styles.taskNotice}>{task.notice?.noticeType || 'Notice'}</Text>
      </View>
      {task.isOverdue && (
        <View style={styles.overdueTag}>
          <Text style={styles.overdueText}>Overdue</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

// Quick Action Button Component
function QuickActionButton({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <TouchableOpacity style={styles.quickActionButton} onPress={onPress}>
      {icon}
      <Text style={styles.quickActionLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

// Usage Item Component
function UsageItem({
  label,
  used,
  limit,
}: {
  label: string;
  used: number;
  limit: number;
}) {
  const styles = useThemedStyles(createStyles);
  const COLORS = useColors();
  // The backend's actual "unlimited" sentinel is a 0 limit — the old
  // `|| limit >= 10000` guess misreported real, finite limits (e.g. 10,000
  // API calls) as unlimited. Same root cause as BUG-028 in UsageBar.tsx.
  const isUnlimited = limit === 0;
  const percentage = isUnlimited ? 0 : Math.min((used / limit) * 100, 100);
  const getColor = () => {
    if (isUnlimited) return COLORS.primary;
    if (percentage >= 90) return COLORS.error;
    if (percentage >= 75) return COLORS.warning;
    return COLORS.primary;
  };

  return (
    <View style={styles.usageItem}>
      <View style={styles.usageItemHeader}>
        <Text style={styles.usageItemLabel}>{label}</Text>
        <Text style={styles.usageItemValue}>
          {used} / {isUnlimited ? '∞' : limit}
        </Text>
      </View>
      <View style={styles.usageItemBar}>
        <View
          style={[
            styles.usageItemProgress,
            {
              width: isUnlimited ? '10%' : `${percentage}%`,
              backgroundColor: getColor(),
            },
          ]}
        />
      </View>
    </View>
  );
}

const createStyles = (COLORS: Palette) =>
  StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.gray[50],
  },
  greeting: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.sm,
    backgroundColor: COLORS.gray[50],
  },
  greetingText: {
    fontSize: FONT_SIZES.xxxl,
    fontWeight: '800',
    color: COLORS.gray[900],
    letterSpacing: -0.5,
  },
  greetingSubtext: {
    fontSize: FONT_SIZES.md,
    color: COLORS.gray[500],
    marginTop: 4,
  },
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.coralLight,
    padding: SPACING.md,
    marginHorizontal: SPACING.md,
    marginTop: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.coral,
  },
  alertText: {
    flex: 1,
    marginLeft: SPACING.sm,
    color: COLORS.coral,
    fontWeight: '600',
    fontSize: FONT_SIZES.sm,
  },
  statsGrid: {
    flexDirection: 'row',
    padding: SPACING.md,
    gap: SPACING.md,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.sm,
    borderRadius: BORDER_RADIUS.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.gray[200],
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.gray[100],
    marginBottom: SPACING.sm,
  },
  statValue: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.gray[500],
    marginTop: 2,
    textAlign: 'center',
  },
  section: {
    padding: SPACING.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.gray[900],
  },
  sectionLink: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: '500',
  },
  emptySection: {
    backgroundColor: COLORS.mintLight,
    padding: SPACING.lg,
    borderRadius: BORDER_RADIUS.xl,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  emptySectionText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.gray[500],
  },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    paddingVertical: SPACING.md,
    paddingRight: SPACING.md,
    paddingLeft: SPACING.md + 6,
    borderRadius: BORDER_RADIUS.xl,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.gray[200],
    overflow: 'hidden',
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  noticeRail: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 5,
  },
  noticeIcon: {
    width: 44,
    height: 44,
    borderRadius: BORDER_RADIUS.lg,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeInfo: {
    flex: 1,
    marginLeft: SPACING.md,
  },
  noticeType: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.gray[900],
  },
  noticeAmount: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.gray[500],
    marginTop: 2,
  },
  noticeDeadline: {
    alignItems: 'flex-end',
  },
  deadlineChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 5,
    borderRadius: BORDER_RADIUS.full,
    gap: 4,
  },
  deadlineChipText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.xl,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.gray[200],
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  taskPriority: {
    width: 4,
    height: 40,
    borderRadius: 2,
    marginRight: SPACING.md,
  },
  taskInfo: {
    flex: 1,
  },
  taskTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '500',
    color: COLORS.gray[900],
  },
  taskNotice: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.gray[500],
    marginTop: 2,
  },
  overdueTag: {
    backgroundColor: COLORS.coralLight,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: BORDER_RADIUS.full,
  },
  overdueText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.coral,
    fontWeight: '700',
  },
  quickActions: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  quickActionButton: {
    flex: 1,
    backgroundColor: COLORS.white,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.gray[200],
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
    gap: SPACING.sm,
  },
  quickActionLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.gray[700],
    fontWeight: '600',
    textAlign: 'center',
  },
  usageCard: {
    backgroundColor: COLORS.white,
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.md,
    gap: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.gray[200],
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  usageItem: {
    gap: SPACING.xs,
  },
  usageItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  usageItemLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.gray[600],
  },
  usageItemValue: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '500',
    color: COLORS.gray[900],
  },
  usageItemBar: {
    height: 6,
    backgroundColor: COLORS.gray[100],
    borderRadius: BORDER_RADIUS.full,
    overflow: 'hidden',
  },
  usageItemProgress: {
    height: '100%',
    borderRadius: BORDER_RADIUS.full,
  },
});
