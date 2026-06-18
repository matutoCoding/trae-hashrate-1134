import { DiscountRule, CalculationStep } from '@/types';

export function calculateWithDiscounts(
  baseAmount: number,
  rules: DiscountRule[]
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

  const enabledRules = [...rules]
    .filter((r) => r.enabled)
    .sort((a, b) => a.order - b.order);

  let stepIndex = 1;
  for (const rule of enabledRules) {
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
        });
      }
    }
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

export function calculateParkingFee(hours: number, hourlyRate = 5): number {
  const roundedHours = Math.ceil(hours);
  return roundedHours * hourlyRate;
}
