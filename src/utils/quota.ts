import { MonthlyCardUser, QuotaResetLog } from '@/types';
import { generateId } from '@/utils/format';

export function deductQuota(
  user: MonthlyCardUser,
  parkingHours: number
): {
  quotaUsed: number;
  billableHours: number;
  remainingQuota: number;
} {
  const remainingQuota = Math.max(
    0,
    user.monthlyFreeHours - user.usedHoursThisMonth
  );

  let quotaUsed = 0;
  let billableHours = 0;

  if (remainingQuota >= parkingHours) {
    quotaUsed = parkingHours;
    billableHours = 0;
  } else {
    quotaUsed = remainingQuota;
    billableHours = parkingHours - remainingQuota;
  }

  return {
    quotaUsed,
    billableHours,
    remainingQuota: remainingQuota - quotaUsed,
  };
}

export function checkAndResetExpiredQuotas(
  users: MonthlyCardUser[]
): { updatedUsers: MonthlyCardUser[]; resetLogs: QuotaResetLog[] } {
  const resetLogs: QuotaResetLog[] = [];
  const today = new Date().toISOString().split('T')[0];

  const updatedUsers = users.map((user) => {
    if (user.status !== 'active') return user;
    if (!shouldResetQuota(user)) return user;

    const log: QuotaResetLog = {
      id: generateId(),
      userId: user.id,
      plateNumber: user.plateNumber,
      ownerName: user.ownerName,
      resetDate: today,
      previousUsedHours: user.usedHoursThisMonth,
      resetMonthlyFreeHours: user.monthlyFreeHours,
    };
    resetLogs.push(log);

    return {
      ...user,
      usedHoursThisMonth: 0,
      lastResetDate: today,
    };
  });

  return { updatedUsers, resetLogs };
}

export function resetMonthlyQuota(
  users: MonthlyCardUser[]
): { updatedUsers: MonthlyCardUser[]; resetLogs: QuotaResetLog[] } {
  const today = new Date().toISOString().split('T')[0];
  const resetLogs: QuotaResetLog[] = [];

  const updatedUsers = users.map((user) => {
    const log: QuotaResetLog = {
      id: generateId(),
      userId: user.id,
      plateNumber: user.plateNumber,
      ownerName: user.ownerName,
      resetDate: today,
      previousUsedHours: user.usedHoursThisMonth,
      resetMonthlyFreeHours: user.monthlyFreeHours,
    };
    resetLogs.push(log);

    return {
      ...user,
      usedHoursThisMonth: 0,
      lastResetDate: today,
    };
  });

  return { updatedUsers, resetLogs };
}

export function getRemainingQuota(user: MonthlyCardUser): number {
  return Math.max(0, user.monthlyFreeHours - user.usedHoursThisMonth);
}

export function getQuotaUsagePercent(user: MonthlyCardUser): number {
  if (user.monthlyFreeHours <= 0) return 100;
  return Math.min(
    100,
    (user.usedHoursThisMonth / user.monthlyFreeHours) * 100
  );
}

export function shouldResetQuota(user: MonthlyCardUser): boolean {
  const today = new Date();
  const lastReset = new Date(user.lastResetDate);
  const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  return lastReset < firstOfMonth;
}
