import { DiscountRule, CalculationStep, DiscountContext, BillReconciliation } from '@/types';

function isRuleApplicable(rule: DiscountRule, ctx: DiscountContext): boolean {
  if (rule.scope === 'all') return true;
  if (rule.scope === 'temporary_only') return !ctx.isMonthlyCard;
  if (rule.scope === 'monthly_excess_only') return ctx.isMonthlyCard && ctx.isExcessParking;
  if (rule.scope === 'specific_plates') {
    return (rule.applicablePlates || []).some(
      (p) => p.toUpperCase() === ctx.plateNumber.toUpperCase()
    );
  }
  return true;
}

export function filterApplicableRules(
  rules: DiscountRule[],
  ctx: DiscountContext
): DiscountRule[] {
  return rules
    .filter((r) => r.enabled)
    .filter((r) => isRuleApplicable(r, ctx))
    .sort((a, b) => a.order - b.order);
}

export function calculateWithDiscounts(
  baseAmount: number,
  rules: DiscountRule[],
  ctx?: DiscountContext
): {
  finalAmount: number;
  totalDiscount: number;
  steps: CalculationStep[];
} {
  const steps: CalculationStep[] = [];
  let currentAmount = baseAmount;

  steps.push({
    step: 0,
    ruleName: '基础停车费',
    ruleType: 'base',
    beforeAmount: 0,
    afterAmount: baseAmount,
    discountAmount: 0,
    description: `根据停车时长计算基础费用：¥${baseAmount.toFixed(2)}`,
  });

  const effectiveCtx: DiscountContext = ctx || {
    isMonthlyCard: false,
    isExcessParking: false,
    plateNumber: '',
  };

  const applicableRules = filterApplicableRules(rules, effectiveCtx);
  const allEnabledRules = [...rules].filter((r) => r.enabled).sort((a, b) => a.order - b.order);
  const skippedRules = allEnabledRules.filter(
    (r) => !applicableRules.find((ar) => ar.id === r.id)
  );

  let stepIndex = 1;
  for (const rule of applicableRules) {
    const beforeAmount = currentAmount;
    let discountAmount = 0;

    if (rule.type === 'coupon') {
      discountAmount = Math.min(rule.value, currentAmount);
      currentAmount = currentAmount - discountAmount;
      steps.push({
        step: stepIndex,
        ruleName: rule.name,
        ruleType: 'coupon',
        beforeAmount,
        afterAmount: currentAmount,
        discountAmount,
        description: `应用优惠券「${rule.name}」：减 ¥${discountAmount.toFixed(2)}`,
        ruleId: rule.id,
      });
    } else if (rule.type === 'full_reduction') {
      const threshold = rule.threshold || 0;
      if (currentAmount >= threshold) {
        discountAmount = rule.value;
        currentAmount = currentAmount - discountAmount;
        steps.push({
          step: stepIndex,
          ruleName: rule.name,
          ruleType: 'full_reduction',
          beforeAmount,
          afterAmount: currentAmount,
          discountAmount,
          description: `满足满减条件「满 ¥${threshold.toFixed(2)} 减 ¥${rule.value.toFixed(2)}」：减 ¥${discountAmount.toFixed(2)}`,
          ruleId: rule.id,
        });
      } else {
        steps.push({
          step: stepIndex,
          ruleName: rule.name,
          ruleType: 'full_reduction',
          beforeAmount,
          afterAmount: currentAmount,
          discountAmount: 0,
          description: `未满足满减条件（当前 ¥${beforeAmount.toFixed(2)} < 门槛 ¥${threshold.toFixed(2)}），跳过`,
          ruleId: rule.id,
        });
      }
    }
    stepIndex++;
  }

  for (const rule of skippedRules) {
    let reason = '';
    if (rule.scope === 'temporary_only') {
      reason = '仅限临停车使用';
    } else if (rule.scope === 'monthly_excess_only') {
      reason = '仅限月卡超额部分使用';
    } else if (rule.scope === 'specific_plates') {
      reason = `仅限指定车牌使用（${(rule.applicablePlates || []).join('、')}）`;
    }
    steps.push({
      step: stepIndex,
      ruleName: rule.name,
      ruleType: rule.type,
      beforeAmount: currentAmount,
      afterAmount: currentAmount,
      discountAmount: 0,
      description: `规则「${rule.name}」不适用于当前场景，跳过（${reason}）`,
      ruleId: rule.id,
    });
    stepIndex++;
  }

  const beforeFloor = currentAmount;
  if (currentAmount < 0) {
    currentAmount = 0;
    steps.push({
      step: stepIndex,
      ruleName: '负值兜底校验',
      ruleType: 'floor',
      beforeAmount: beforeFloor,
      afterAmount: 0,
      discountAmount: Math.abs(beforeFloor),
      description: `优惠后金额为负，触发负值兜底，最终金额置为 ¥0.00`,
    });
  }

  const totalDiscount = baseAmount - currentAmount;

  return {
    finalAmount: currentAmount,
    totalDiscount: Math.max(0, totalDiscount),
    steps,
  };
}

export function addMonthlyCardDeductionStep(
  baseSteps: CalculationStep[],
  quotaUsedHours: number,
  quotaDeductionAmount: number,
  amountBeforeDeduction: number,
  amountAfterDeduction: number
): CalculationStep[] {
  const deductionStep: CalculationStep = {
    step: 0.5,
    ruleName: '月卡免费时长抵扣',
    ruleType: 'monthly_card_deduction',
    beforeAmount: amountBeforeDeduction,
    afterAmount: amountAfterDeduction,
    discountAmount: quotaDeductionAmount,
    description: `月卡免费时长抵扣 ${quotaUsedHours} 小时，减免 ¥${quotaDeductionAmount.toFixed(2)}`,
  };

  const result: CalculationStep[] = [baseSteps[0]];
  result.push(deductionStep);

  for (let i = 1; i < baseSteps.length; i++) {
    result.push(baseSteps[i]);
  }

  return result;
}

export function buildReconciliation(
  baseAmount: number,
  steps: CalculationStep[],
  quotaDeductionAmount: number,
  finalAmount: number
): BillReconciliation {
  let couponDiscount = 0;
  let fullReductionDiscount = 0;
  let floorAdjustment = 0;

  for (const step of steps) {
    if (step.ruleType === 'coupon' && step.discountAmount > 0) {
      couponDiscount += step.discountAmount;
    } else if (step.ruleType === 'full_reduction' && step.discountAmount > 0) {
      fullReductionDiscount += step.discountAmount;
    } else if (step.ruleType === 'floor' && step.discountAmount > 0) {
      floorAdjustment += step.discountAmount;
    }
  }

  const totalDiscount = quotaDeductionAmount + couponDiscount + fullReductionDiscount - floorAdjustment;
  const expectedFinal = baseAmount - totalDiscount;
  const verificationPassed = Math.abs(expectedFinal - finalAmount) < 0.01;

  return {
    baseAmount,
    quotaDeduction: quotaDeductionAmount,
    couponDiscount,
    fullReductionDiscount,
    floorAdjustment,
    totalDiscount,
    finalAmount,
    verificationPassed,
  };
}

export function calculateParkingFee(hours: number, hourlyRate = 5): number {
  const roundedHours = Math.ceil(hours);
  return roundedHours * hourlyRate;
}
