import { create } from 'zustand';
import { MonthlyCardUser, QuotaResetLog } from '@/types';
import { mockMonthlyUsers } from '@/data/users';
import { checkAndResetExpiredQuotas, resetMonthlyQuota } from '@/utils/quota';
import { generateId } from '@/utils/format';

interface QuotaStore {
  users: MonthlyCardUser[];
  resetLogs: QuotaResetLog[];
  addUser: (user: Omit<MonthlyCardUser, 'id' | 'lastResetDate'>) => void;
  updateUser: (id: string, updates: Partial<MonthlyCardUser>) => void;
  deductUserQuota: (id: string, hours: number) => number;
  resetAllQuotas: () => void;
  checkAndAutoReset: () => void;
  findUserByPlate: (plateNumber: string) => MonthlyCardUser | undefined;
  adjustQuota: (id: string, additionalHours: number) => void;
}

export const useQuotaStore = create<QuotaStore>((set, get) => ({
  users: mockMonthlyUsers,
  resetLogs: [],
  addUser: (user) =>
    set((state) => ({
      users: [
        ...state.users,
        {
          ...user,
          id: generateId(),
          lastResetDate: new Date().toISOString().split('T')[0],
        },
      ],
    })),
  updateUser: (id, updates) =>
    set((state) => ({
      users: state.users.map((u) =>
        u.id === id ? { ...u, ...updates } : u
      ),
    })),
  deductUserQuota: (id, hours) => {
    const user = get().users.find((u) => u.id === id);
    if (!user) return 0;
    const remaining = Math.max(
      0,
      user.monthlyFreeHours - user.usedHoursThisMonth
    );
    const actualDeducted = Math.min(remaining, hours);
    set((state) => ({
      users: state.users.map((u) =>
        u.id === id
          ? { ...u, usedHoursThisMonth: u.usedHoursThisMonth + actualDeducted }
          : u
      ),
    }));
    return actualDeducted;
  },
  resetAllQuotas: () =>
    set((state) => {
      const { updatedUsers, resetLogs: newLogs } = resetMonthlyQuota(state.users);
      return {
        users: updatedUsers,
        resetLogs: [...newLogs, ...state.resetLogs],
      };
    }),
  checkAndAutoReset: () =>
    set((state) => {
      const { updatedUsers, resetLogs: newLogs } = checkAndResetExpiredQuotas(state.users);
      if (newLogs.length === 0) return state;
      return {
        users: updatedUsers,
        resetLogs: [...newLogs, ...state.resetLogs],
      };
    }),
  findUserByPlate: (plateNumber) =>
    get().users.find(
      (u) => u.plateNumber.toLowerCase() === plateNumber.toLowerCase()
    ),
  adjustQuota: (id, additionalHours) =>
    set((state) => ({
      users: state.users.map((u) =>
        u.id === id
          ? {
              ...u,
              monthlyFreeHours: Math.max(0, u.monthlyFreeHours + additionalHours),
            }
          : u
      ),
    })),
}));
