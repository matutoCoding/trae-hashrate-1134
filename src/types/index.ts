export type DiscountScope = 'all' | 'temporary_only' | 'monthly_excess_only' | 'specific_plates';

export type PaymentMethod = 'cash' | 'wechat' | 'alipay' | 'monthly_topup' | 'none';
export type BillSource = 'manual_bill' | 'release_gate';
export type QuotaTransactionType =
  | 'auto_reset'
  | 'manual_adjust'
  | 'manual_reset'
  | 'bill_deduction'
  | 'release_deduction';

export interface DiscountRule {
  id: string;
  name: string;
  type: 'coupon' | 'full_reduction';
  value: number;
  threshold?: number;
  order: number;
  enabled: boolean;
  description: string;
  createdAt: string;
  scope: DiscountScope;
  applicablePlates?: string[];
}

export interface CalculationStep {
  step: number;
  ruleName: string;
  ruleType: 'coupon' | 'full_reduction' | 'base' | 'floor' | 'monthly_card_deduction';
  beforeAmount: number;
  afterAmount: number;
  discountAmount: number;
  description: string;
  ruleId?: string;
}

export interface QuotaResetLog {
  id: string;
  userId: string;
  plateNumber: string;
  ownerName: string;
  resetDate: string;
  previousUsedHours: number;
  resetMonthlyFreeHours: number;
}

export interface MonthlyCardUser {
  id: string;
  plateNumber: string;
  ownerName: string;
  cardType: string;
  monthlyFreeHours: number;
  usedHoursThisMonth: number;
  lastResetDate: string;
  cardExpireDate: string;
  status: 'active' | 'expired' | 'suspended';
}

export interface BillReconciliation {
  baseAmount: number;
  quotaDeduction: number;
  couponDiscount: number;
  fullReductionDiscount: number;
  floorAdjustment: number;
  totalDiscount: number;
  finalAmount: number;
  verificationPassed: boolean;
}

export interface Bill {
  id: string;
  billNo: string;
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
  status: 'unpaid' | 'paid' | 'waived';
  createdAt: string;
  paidAt?: string;
  paymentMethod?: PaymentMethod;
  source?: BillSource;
  monthlyCardType?: string;
}

export interface QuotaTransaction {
  id: string;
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
  createdAt: string;
}

export interface ConsumptionRecord {
  id: string;
  plateNumber: string;
  billId: string;
  billNo: string;
  type: 'parking_fee' | 'quota_deduction' | 'discount';
  amount: number;
  description: string;
  createdAt: string;
  calculationSteps?: CalculationStep[];
}

export interface DiscountContext {
  isMonthlyCard: boolean;
  isExcessParking: boolean;
  plateNumber: string;
}
