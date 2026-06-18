import { MonthlyCardUser } from '@/types';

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

export function resetMonthlyQuota(
  users: MonthlyCardUser[]
): MonthlyCardUser[] {
  const today = new Date().toISOString().split('T')[0];
  return users.map((user) => ({
    ...user,
    usedHoursThisMonth: 0,
    lastResetDate: today,
  }));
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
