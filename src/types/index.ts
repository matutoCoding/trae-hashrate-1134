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
}

export interface CalculationStep {
  step: number;
  ruleName: string;
  ruleType: 'coupon' | 'full_reduction' | 'base' | 'floor';
  beforeAmount: number;
  afterAmount: number;
  discountAmount: number;
  description: string;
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
  calculationSteps: CalculationStep[];
  status: 'unpaid' | 'paid' | 'waived';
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
}
