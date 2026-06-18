import { create } from 'zustand';
import { MonthlyCardUser, QuotaResetLog, QuotaTransaction, QuotaTransactionType } from '@/types';
import { mockMonthlyUsers } from '@/data/users';
import { checkAndResetExpiredQuotas, resetMonthlyQuota } from '@/utils/quota';
import { generateBillNo, generateId } from '@/utils/format';

function createTx(params: {
  userId: string;
  plateNumber: string;
  ownerName: string;
  type: QuotaTransactionType;
  changeHours: number;
  beforeHours: number;
  afterHours: number;
  description: string;
  relatedBillId?: string;
  relatedBillNo?: string;
}): QuotaTransaction {
  return {
    id: generateId(),
    createdAt: new Date().toISOString(),
    ...params,
  };
}

interface QuotaStore {
  users: MonthlyCardUser[];
  resetLogs: QuotaResetLog[];
  transactions: QuotaTransaction[];
  addUser: (user: Omit<MonthlyCardUser, 'id' | 'lastResetDate'>) => void;
  updateUser: (id: string, updates: Partial<MonthlyCardUser>) => void;
  deductUserQuota: (
    id: string,
    hours: number,
    source: 'bill' | 'release',
    relatedBillId?: string,
    relatedBillNo?: string
  ) => number;
  resetAllQuotas: () => void;
  checkAndAutoReset: () => void;
  findUserByPlate: (plateNumber: string) => MonthlyCardUser | undefined;
  adjustQuota: (id: string, additionalHours: number) => void;
}

export const useQuotaStore = create<QuotaStore>((set, get) => ({
  users: mockMonthlyUsers,
  resetLogs: [],
  transactions: [],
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
  deductUserQuota: (id, hours, source, relatedBillId, relatedBillNo) => {
    const user = get().users.find((u) => u.id === id);
    if (!user) return 0;
    const remaining = Math.max(
      0,
      user.monthlyFreeHours - user.usedHoursThisMonth
    );
    const actualDeducted = Math.min(remaining, hours);
    if (actualDeducted === 0) return 0;

    const beforeUsed = user.usedHoursThisMonth;
    const afterUsed = beforeUsed + actualDeducted;

    const tx = createTx({
      userId: user.id,
      plateNumber: user.plateNumber,
      ownerName: user.ownerName,
      type: source === 'bill' ? 'bill_deduction' : 'release_deduction',
      changeHours: -actualDeducted,
      beforeHours: beforeUsed,
      afterHours: afterUsed,
      description:
        source === 'bill'
          ? `账单生成扣减免费时长 ${actualDeducted}h`
          : `车辆放行扣减免费时长 ${actualDeducted}h`,
      relatedBillId,
      relatedBillNo,
    });

    set((state) => ({
      users: state.users.map((u) =>
        u.id === id
          ? { ...u, usedHoursThisMonth: u.usedHoursThisMonth + actualDeducted }
          : u
      ),
      transactions: [tx, ...state.transactions],
    }));
    return actualDeducted;
  },
  resetAllQuotas: () =>
    set((state) => {
      const { updatedUsers, resetLogs: newLogs } = resetMonthlyQuota(state.users);
      const newTxs: QuotaTransaction[] = newLogs.map((log) => {
        const user = state.users.find((u) => u.id === log.userId)!;
        return createTx({
          userId: log.userId,
          plateNumber: log.plateNumber,
          ownerName: log.ownerName,
          type: 'manual_reset',
          changeHours: log.previousUsedHours,
          beforeHours: log.previousUsedHours,
          afterHours: 0,
          description: `人工重置月度额度（上月已用 ${log.previousUsedHours}h 清零）`,
        });
      });
      return {
        users: updatedUsers,
        resetLogs: [...newLogs, ...state.resetLogs],
        transactions: [...newTxs, ...state.transactions],
      };
    }),
  checkAndAutoReset: () =>
    set((state) => {
      const { updatedUsers, resetLogs: newLogs } = checkAndResetExpiredQuotas(state.users);
      if (newLogs.length === 0) return state;
      const newTxs: QuotaTransaction[] = newLogs.map((log) => {
        return createTx({
          userId: log.userId,
          plateNumber: log.plateNumber,
          ownerName: log.ownerName,
          type: 'auto_reset',
          changeHours: log.previousUsedHours,
          beforeHours: log.previousUsedHours,
          afterHours: 0,
          description: `跨月自动重置额度（上月已用 ${log.previousUsedHours}h 清零）`,
        });
      });
      return {
        users: updatedUsers,
        resetLogs: [...newLogs, ...state.resetLogs],
        transactions: [...newTxs, ...state.transactions],
      };
    }),
  findUserByPlate: (plateNumber) =>
    get().users.find(
      (u) => u.plateNumber.toLowerCase() === plateNumber.toLowerCase()
    ),
  adjustQuota: (id, additionalHours) => {
    const user = get().users.find((u) => u.id === id);
    if (!user) return;
    const before = user.monthlyFreeHours;
    const after = Math.max(0, before + additionalHours);

    const tx = createTx({
      userId: user.id,
      plateNumber: user.plateNumber,
      ownerName: user.ownerName,
      type: 'manual_adjust',
      changeHours: additionalHours,
      beforeHours: before,
      afterHours: after,
      description: `人工调整月度总额度 ${additionalHours > 0 ? '+' : ''}${additionalHours}h（${before}h → ${after}h）`,
    });

    set((state) => ({
      users: state.users.map((u) =>
        u.id === id
          ? {
              ...u,
              monthlyFreeHours: after,
            }
          : u
      ),
      transactions: [tx, ...state.transactions],
    }));
  },
}));
