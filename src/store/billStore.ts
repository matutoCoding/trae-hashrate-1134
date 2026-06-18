import { create } from 'zustand';
import { Bill, CalculationStep, BillReconciliation } from '@/types';
import { mockBills } from '@/data/bills';
import { generateBillNo, generateId } from '@/utils/format';

interface BillStore {
  bills: Bill[];
  addBill: (data: {
    plateNumber: string;
    entryTime: string;
    exitTime: string;
    parkingHours: number;
    baseAmount: number;
    discountAmount: number;
    finalAmount: number;
    quotaUsedHours?: number;
    quotaDeductionAmount?: number;
    calculationSteps: CalculationStep[];
    reconciliation: BillReconciliation;
  }) => Bill;
  updateBillStatus: (id: string, status: Bill['status']) => void;
  getBillById: (id: string) => Bill | undefined;
}

export const useBillStore = create<BillStore>((set, get) => ({
  bills: mockBills,
  addBill: (data) => {
    const now = new Date().toISOString();
    const newBill: Bill = {
      id: generateId(),
      billNo: generateBillNo(),
      status: 'unpaid',
      createdAt: now,
      ...data,
    };
    set((state) => ({ bills: [newBill, ...state.bills] }));
    return newBill;
  },
  updateBillStatus: (id, status) =>
    set((state) => ({
      bills: state.bills.map((b) => (b.id === id ? { ...b, status } : b)),
    })),
  getBillById: (id) => get().bills.find((b) => b.id === id),
}));
