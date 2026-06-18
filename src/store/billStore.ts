import { create } from 'zustand';
import { Bill, CalculationStep, BillReconciliation, PaymentMethod, BillSource } from '@/types';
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
    source?: BillSource;
    monthlyCardType?: string;
    paymentMethod?: PaymentMethod;
  }) => Bill;
  updateBillStatus: (id: string, status: Bill['status'], paymentMethod?: PaymentMethod) => void;
  getBillById: (id: string) => Bill | undefined;
}

export const useBillStore = create<BillStore>((set, get) => ({
  bills: mockBills,
  addBill: (data) => {
    const now = new Date().toISOString();
    const newBill: Bill = {
      id: generateId(),
      billNo: generateBillNo(),
      status: data.paymentMethod ? 'paid' : 'unpaid',
      createdAt: now,
      paidAt: data.paymentMethod ? now : undefined,
      ...data,
    };
    set((state) => ({ bills: [newBill, ...state.bills] }));
    return newBill;
  },
  updateBillStatus: (id, status, paymentMethod) =>
    set((state) => ({
      bills: state.bills.map((b) =>
        b.id === id
          ? {
              ...b,
              status,
              paymentMethod: paymentMethod || b.paymentMethod,
              paidAt: status === 'paid' && !b.paidAt ? new Date().toISOString() : b.paidAt,
            }
          : b
      ),
    })),
  getBillById: (id) => get().bills.find((b) => b.id === id),
}));
