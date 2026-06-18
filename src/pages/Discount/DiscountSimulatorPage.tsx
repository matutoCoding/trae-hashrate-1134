import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calculator,
  PlayCircle,
  TrendingDown,
  CheckCircle2,
  ArrowRight,
  ShieldAlert,
  Tag,
  Percent,
  CreditCard,
  Clock,
  User,
  Car,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useDiscountStore } from '@/store/discountStore';
import { useQuotaStore } from '@/store/quotaStore';
import {
  calculateWithDiscounts,
  filterApplicableRules,
  calculateParkingFee,
  addMonthlyCardDeductionStep,
  buildReconciliation,
} from '@/utils/calculator';
import { deductQuota, getRemainingQuota } from '@/utils/quota';
import { formatCurrency, formatHours } from '@/utils/format';
import { DiscountContext, BillReconciliation, CalculationStep } from '@/types';

const QUICK_PLATES = [
  { plate: '京A12345', label: '京A12345（铂金月卡）' },
  { plate: '京B67890', label: '京B67890（黄金月卡，额度不足）' },
  { plate: '沪C54321', label: '沪C54321（普通月卡，已用完）' },
  { plate: '京F88888', label: '京F88888（临时车）' },
];

export const DiscountSimulatorPage: React.FC = () => {
  const rules = useDiscountStore((s) => s.rules);
  const { findUserByPlate, checkAndAutoReset } = useQuotaStore();

  const [mode, setMode] = useState<'plate' | 'manual'>('plate');
  const [plateNumber, setPlateNumber] = useState('京B67890');
  const [parkingHours, setParkingHours] = useState('3');
  const [baseAmount, setBaseAmount] = useState('15');
  const [isMonthlyCardManual, setIsMonthlyCardManual] = useState(false);
  const [isExcessParkingManual, setIsExcessParkingManual] = useState(false);
  const [calculated, setCalculated] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  useEffect(() => {
    checkAndAutoReset();
  }, [checkAndAutoReset]);

  const monthlyUser = useMemo(
    () => (mode === 'plate' && plateNumber ? findUserByPlate(plateNumber) : null),
    [mode, plateNumber, findUserByPlate]
  );

  const realtimeResult = useMemo(() => {
    if (mode === 'manual') return null;
    if (!plateNumber) return null;
    const hours = parseFloat(parkingHours) || 0;
    const isMonthly = !!(monthlyUser && monthlyUser.status === 'active');
    let feeForDiscount = calculateParkingFee(hours);
    let quotaUsed = 0;
    let billableHours = hours;
    let quotaDeduction = 0;

    if (isMonthly) {
      const qr = deductQuota(monthlyUser, hours);
      quotaUsed = qr.quotaUsed;
      billableHours = qr.billableHours;
      feeForDiscount = billableHours > 0 ? calculateParkingFee(billableHours) : 0;
      quotaDeduction = calculateParkingFee(hours) - feeForDiscount;
    }

    const ctx: DiscountContext = {
      isMonthlyCard: isMonthly,
      isExcessParking: isMonthly && billableHours > 0,
      plateNumber: plateNumber.toUpperCase(),
    };

    const discountResult = calculateWithDiscounts(feeForDiscount, rules, ctx);

    let steps: CalculationStep[] = [...discountResult.steps];
    if (quotaUsed > 0) {
      steps = addMonthlyCardDeductionStep(
        steps,
        quotaUsed,
        quotaDeduction,
        calculateParkingFee(hours),
        feeForDiscount
      );
    }

    const fullBase = calculateParkingFee(hours);
    const reconciliation = buildReconciliation(
      fullBase,
      steps,
      quotaDeduction,
      discountResult.finalAmount
    );

    return {
      isMonthlyCard: isMonthly,
      isExcess: isMonthly && billableHours > 0,
      monthlyUser,
      remaining: isMonthly ? getRemainingQuota(monthlyUser) : 0,
      quotaUsed,
      billableHours,
      quotaDeduction,
      fullBaseAmount: fullBase,
      feeForDiscount,
      discountResult,
      steps,
      reconciliation,
      ctx,
    };
  }, [mode, plateNumber, parkingHours, monthlyUser, rules]);

  const manualResult = useMemo(() => {
    if (mode !== 'manual') return null;
    const amount = parseFloat(baseAmount) || 0;
    const ctx: DiscountContext = {
      isMonthlyCard: isMonthlyCardManual,
      isExcessParking: isMonthlyCardManual && isExcessParkingManual,
      plateNumber,
    };
    const discountResult = calculateWithDiscounts(amount, rules, ctx);
    const steps = [...discountResult.steps];
    const reconciliation = buildReconciliation(amount, steps, 0, discountResult.finalAmount);
    return { discountResult, steps, reconciliation, ctx };
  }, [mode, baseAmount, isMonthlyCardManual, isExcessParkingManual, plateNumber, rules]);

  const displayResult = mode === 'plate' ? realtimeResult : manualResult;

  const applicableRules = useMemo(() => {
    if (!displayResult) return [];
    return filterApplicableRules(rules, displayResult.ctx);
  }, [rules, displayResult]);

  const handleCalculate = () => {
    if (mode === 'plate' && !plateNumber) {
      setShowErrors(true);
      return;
    }
    setShowErrors(false);
    setCalculated(true);
  };

  const isSkippedStep = (step: CalculationStep) =>
    step.ruleType !== 'base' &&
    step.ruleType !== 'floor' &&
    step.ruleType !== 'monthly_card_deduction' &&
    step.discountAmount === 0 &&
    step.description.startsWith('规则');

  const handleQuickPlate = (p: string) => {
    setPlateNumber(p);
    setCalculated(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">优惠模拟器</h1>
          <p className="text-slate-400 text-sm">
            按车牌走真实计费链路，与账单管理、车辆放行台计算结果完全一致
          </p>
        </div>
        <div className="flex items-center gap-2 p-1 bg-slate-800/60 rounded-lg border border-slate-700/50">
          <button
            onClick={() => setMode('plate')}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
              mode === 'plate'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            真实计费（按车牌）
          </button>
          <button
            onClick={() => setMode('manual')}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
              mode === 'manual'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            手动输入
          </button>
        </div>
      </div>

      <div className="grid grid-cols-5 gap-6">
        <Card className="col-span-2">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center">
              <Calculator size={20} className="text-white" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">费用输入</h3>
              <p className="text-xs text-slate-400">
                {mode === 'plate' ? '按车牌自动识别月卡并真实计费' : '手动输入参数测试'}
              </p>
            </div>
          </div>

          <div className="space-y-5">
            {mode === 'plate' && (
              <>
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-slate-300">
                    车牌号码 <span className="text-red-400">*</span>
                  </label>
                  <Input
                    value={plateNumber}
                    onChange={(e) => {
                      setPlateNumber(e.target.value.toUpperCase());
                      setCalculated(false);
                    }}
                    placeholder="如：京A12345"
                    className={`text-lg font-mono tracking-widest py-4 ${
                      showErrors && !plateNumber ? 'border-red-500' : ''
                    }`}
                  />
                  {showErrors && !plateNumber && (
                    <p className="text-xs text-red-400">请输入车牌号码</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {QUICK_PLATES.map((item) => (
                    <button
                      key={item.plate}
                      onClick={() => handleQuickPlate(item.plate)}
                      className={`p-2.5 rounded-lg text-left text-xs transition-all border ${
                        plateNumber.toUpperCase() === item.plate.toUpperCase()
                          ? 'bg-blue-600/20 border-blue-500/50 text-blue-300'
                          : 'bg-slate-900/40 border-slate-700/50 text-slate-400 hover:border-blue-500/30 hover:text-slate-300'
                      }`}
                    >
                      <div className="font-mono font-medium">{item.plate}</div>
                      <div className="text-[10px] opacity-75 mt-0.5">
                        {item.label.split('（')[1]?.replace('）', '')}
                      </div>
                    </button>
                  ))}
                </div>

                <Input
                  label="停车时长（小时）"
                  type="number"
                  value={parkingHours}
                  onChange={(e) => {
                    setParkingHours(e.target.value);
                    setCalculated(false);
                  }}
                  placeholder="3"
                />

                {realtimeResult && monthlyUser && (
                  <div className="p-4 rounded-xl bg-gradient-to-br from-purple-500/10 to-indigo-500/10 border border-purple-500/30 space-y-3">
                    <div className="flex items-center gap-2">
                      <User size={16} className="text-purple-400" />
                      <span className="text-sm font-medium text-purple-300">
                        识别到月卡用户
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-slate-400 text-xs">车主</p>
                        <p className="text-white font-medium">{monthlyUser.ownerName}</p>
                      </div>
                      <div>
                        <p className="text-slate-400 text-xs">月卡类型</p>
                        <p className="text-white font-medium">{monthlyUser.cardType}</p>
                      </div>
                      <div>
                        <p className="text-slate-400 text-xs">月度总时长</p>
                        <p className="text-white font-mono font-medium">
                          {monthlyUser.monthlyFreeHours}h
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400 text-xs">已用时长</p>
                        <p className="text-white font-mono font-medium">
                          {monthlyUser.usedHoursThisMonth}h
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400 text-xs">剩余额度</p>
                        <p className="text-emerald-400 font-mono font-bold">
                          {realtimeResult.remaining}h
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400 text-xs">本次计费</p>
                        <p
                          className={`font-mono font-bold ${
                            realtimeResult.isExcess ? 'text-amber-400' : 'text-emerald-400'
                          }`}
                        >
                          {realtimeResult.isExcess
                            ? `${formatHours(realtimeResult.billableHours)}（超额）`
                            : '0（免费）'}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {realtimeResult && !monthlyUser && plateNumber && (
                  <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-700/50">
                    <div className="flex items-center gap-2 text-sm text-slate-400">
                      <Car size={16} />
                      <span>临时车辆，按临停车优惠规则计费</span>
                    </div>
                  </div>
                )}
              </>
            )}

            {mode === 'manual' && (
              <>
                <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-700/50 space-y-4">
                  <div className="flex items-center gap-3 mb-1">
                    <CreditCard size={16} className="text-blue-400" />
                    <span className="text-sm font-medium text-white">场景上下文</span>
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-300">是否月卡用户</span>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={isMonthlyCardManual}
                          onChange={(e) => setIsMonthlyCardManual(e.target.checked)}
                        />
                        <div
                          className={`w-11 h-6 rounded-full transition-colors ${
                            isMonthlyCardManual ? 'bg-blue-600' : 'bg-slate-600'
                          }`}
                        />
                        <div
                          className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                            isMonthlyCardManual && 'translate-x-5'
                          }`}
                        />
                      </label>
                    </div>
                    {isMonthlyCardManual && (
                      <div className="flex items-center justify-between pl-4 border-l-2 border-blue-500/30">
                        <span className="text-sm text-slate-300">是否超额部分</span>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={isExcessParkingManual}
                            onChange={(e) => setIsExcessParkingManual(e.target.checked)}
                          />
                          <div
                            className={`w-11 h-6 rounded-full transition-colors ${
                              isExcessParkingManual ? 'bg-amber-600' : 'bg-slate-600'
                            }`}
                          />
                          <div
                            className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                              isExcessParkingManual && 'translate-x-5'
                            }`}
                          />
                        </label>
                      </div>
                    )}
                    <Input
                      label="车牌号码（用于指定车牌优惠）"
                      value={plateNumber}
                      onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                      placeholder="如：京F88888"
                    />
                  </div>
                </div>

                <Input
                  label="基础停车费用（元）"
                  type="number"
                  value={baseAmount}
                  onChange={(e) => setBaseAmount(e.target.value)}
                  placeholder="80"
                />
              </>
            )}

            {realtimeResult && (
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-900/50 border border-slate-700/50">
                  <p className="text-xs text-slate-400 mb-1">基础费用</p>
                  <p className="text-xl font-bold font-mono text-white">
                    {formatCurrency(realtimeResult.fullBaseAmount)}
                  </p>
                </div>
                {realtimeResult.quotaDeduction > 0 && (
                  <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/30">
                    <p className="text-xs text-purple-400 mb-1">月卡抵扣</p>
                    <p className="text-xl font-bold font-mono text-purple-400">
                      -{formatCurrency(realtimeResult.quotaDeduction)}
                    </p>
                  </div>
                )}
                {realtimeResult.discountResult.totalDiscount > 0 && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                    <p className="text-xs text-emerald-400 mb-1">优惠减免</p>
                    <p className="text-xl font-bold font-mono text-emerald-400">
                      -{formatCurrency(realtimeResult.discountResult.totalDiscount)}
                    </p>
                  </div>
                )}
                <div className="p-3 rounded-xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20 border border-blue-500/50">
                  <p className="text-xs text-blue-300 mb-1">应付金额</p>
                  <p className="text-xl font-bold font-mono text-white">
                    {formatCurrency(realtimeResult.discountResult.finalAmount)}
                  </p>
                </div>
              </div>
            )}

            <Button size="lg" className="w-full" onClick={handleCalculate}>
              <PlayCircle size={18} />
              {mode === 'plate' ? '按真实链路计算' : '开始模拟计算'}
            </Button>
          </div>

          <div className="mt-6 pt-6 border-t border-slate-700/50">
            <p className="text-sm text-slate-400 mb-3">
              当前场景适用 {applicableRules.length} 个优惠规则：
            </p>
            <div className="space-y-2">
              {applicableRules.map((rule, idx) => (
                <div
                  key={rule.id}
                  className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-900/40"
                >
                  <span className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 text-xs font-bold flex items-center justify-center font-mono">
                    {idx + 1}
                  </span>
                  {rule.type === 'coupon' ? (
                    <Tag size={14} className="text-blue-400" />
                  ) : (
                    <Percent size={14} className="text-amber-400" />
                  )}
                  <span className="text-sm text-slate-300 flex-1">
                    {rule.name}
                  </span>
                  <span className="text-xs text-emerald-400 font-mono">
                    {rule.type === 'coupon'
                      ? `-${formatCurrency(rule.value)}`
                      : `满${rule.threshold}减${rule.value}`}
                  </span>
                </div>
              ))}
              {applicableRules.length === 0 && (
                <p className="text-sm text-slate-500 italic">
                  暂无适用的优惠规则
                </p>
              )}
            </div>
          </div>
        </Card>

        <Card className="col-span-3">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center">
              <TrendingDown size={20} className="text-white" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">计算过程</h3>
              <p className="text-xs text-slate-400">
                与账单管理、车辆放行台完全一致的真实计算链路
              </p>
            </div>
          </div>

          {displayResult ? (
            <>
              <AnimatePresence mode="wait">
                <motion.div
                  key={calculated ? 'result' : 'realtime'}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                >
                  <div className="relative pl-8 space-y-0">
                    {displayResult.steps.map((step, idx) => {
                      const skipped = isSkippedStep(step);
                      const isMonthlyDeduction = step.ruleType === 'monthly_card_deduction';
                      const isFloor = step.ruleType === 'floor';

                      return (
                        <motion.div
                          key={`${step.step}-${idx}`}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: calculated ? idx * 0.08 : 0 }}
                          className={`relative pb-8 last:pb-0 ${
                            skipped ? 'opacity-50' : ''
                          }`}
                        >
                          <div className="absolute left-[-28px] top-1 flex flex-col items-center">
                            <div
                              className={`w-8 h-8 rounded-full flex items-center justify-center font-mono text-sm font-bold ${
                                isMonthlyDeduction
                                  ? 'bg-purple-500/20 text-purple-400 border-2 border-purple-500/50'
                                  : isFloor
                                  ? 'bg-amber-500/20 text-amber-400 border-2 border-amber-500/50'
                                  : step.ruleType === 'base'
                                  ? 'bg-slate-600/50 text-white'
                                  : step.discountAmount > 0
                                  ? 'bg-emerald-500/20 text-emerald-400'
                                  : 'bg-slate-700/50 text-slate-400'
                              }`}
                            >
                              {isFloor ? (
                                <ShieldAlert size={16} />
                              ) : isMonthlyDeduction ? (
                                <Clock size={16} />
                              ) : (
                                step.step
                              )}
                            </div>
                            {idx < displayResult.steps.length - 1 && (
                              <div className="w-px h-full bg-slate-700 mt-1 flex-1" />
                            )}
                          </div>

                          <div
                            className={`p-4 rounded-xl border ${
                              isMonthlyDeduction
                                ? 'bg-purple-500/10 border-purple-500/30'
                                : isFloor
                                ? 'bg-amber-500/10 border-amber-500/30'
                                : skipped
                                ? 'bg-slate-800/20 border-slate-700/20'
                                : step.discountAmount > 0
                                ? 'bg-slate-800/60 border-slate-700/50'
                                : 'bg-slate-800/30 border-slate-700/30 opacity-70'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`font-medium ${
                                    skipped ? 'text-slate-500 text-xs' : 'text-white'
                                  }`}
                                >
                                  {step.ruleName}
                                </span>
                                <Badge
                                  variant={
                                    isMonthlyDeduction
                                      ? 'info'
                                      : step.ruleType === 'coupon'
                                      ? 'info'
                                      : step.ruleType === 'full_reduction'
                                      ? 'warning'
                                      : isFloor
                                      ? 'danger'
                                      : 'default'
                                  }
                                >
                                  {isMonthlyDeduction
                                    ? '月卡抵扣'
                                    : step.ruleType === 'coupon'
                                    ? '优惠券'
                                    : step.ruleType === 'full_reduction'
                                    ? '满减'
                                    : isFloor
                                    ? '兜底校验'
                                    : '基础费用'}
                                </Badge>
                              </div>
                              <div className="flex items-center gap-2">
                                {step.discountAmount > 0 && (
                                  <span
                                    className={`text-sm font-mono ${
                                      isMonthlyDeduction
                                        ? 'text-purple-400'
                                        : isFloor
                                        ? 'text-amber-400'
                                        : 'text-emerald-400'
                                    }`}
                                  >
                                    -{formatCurrency(step.discountAmount)}
                                  </span>
                                )}
                                <ArrowRight size={14} className="text-slate-500" />
                                <span
                                  className={`font-mono font-bold ${
                                    step.afterAmount === 0
                                      ? 'text-emerald-400'
                                      : 'text-white'
                                  }`}
                                >
                                  {formatCurrency(step.afterAmount)}
                                </span>
                              </div>
                            </div>
                            <p
                              className={`text-sm ${
                                skipped ? 'text-slate-500 text-xs' : 'text-slate-400'
                              }`}
                            >
                              {step.description}
                            </p>
                            {step.ruleType !== 'base' && !skipped && (
                              <div className="mt-2 text-xs text-slate-500 font-mono">
                                {formatCurrency(step.beforeAmount)} →{' '}
                                {formatCurrency(step.afterAmount)}
                              </div>
                            )}
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </motion.div>
              </AnimatePresence>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-6 p-5 rounded-2xl bg-slate-900/60 border border-slate-700/50"
              >
                <h4 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
                  <CreditCard size={14} />
                  对账视图（与账单管理、车辆放行台完全一致）
                </h4>
                <ReconciliationView reconciliation={displayResult.reconciliation} />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: displayResult.steps.length * 0.05 + 0.2 }}
                className="mt-5 p-6 rounded-2xl bg-gradient-to-br from-emerald-500/10 to-teal-500/10 border-2 border-emerald-500/30"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-emerald-500/20 flex items-center justify-center">
                      <CheckCircle2 size={24} className="text-emerald-400" />
                    </div>
                    <div>
                      <p className="text-sm text-emerald-300">最终应付金额</p>
                      <p className="text-4xl font-bold font-mono text-white mt-0.5">
                        {formatCurrency(displayResult.reconciliation.finalAmount)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right space-y-1">
                    <div className="flex items-center justify-end gap-3 text-sm">
                      <span className="text-slate-400">基础费用</span>
                      <span className="font-mono text-white">
                        {formatCurrency(displayResult.reconciliation.baseAmount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-end gap-3 text-sm">
                      <span className="text-slate-400">累计优惠</span>
                      <span className="font-mono text-emerald-400 font-bold">
                        -{formatCurrency(displayResult.reconciliation.totalDiscount)}
                      </span>
                    </div>
                  </div>
                </div>
                {displayResult.reconciliation.finalAmount === 0 &&
                  displayResult.reconciliation.floorAdjustment > 0 && (
                    <div className="mt-4 flex items-center gap-2 text-sm text-amber-300">
                      <ShieldAlert size={16} />
                      <span>
                        满减后金额为负，经负值兜底校验为 ¥0.00，
                        兜底调整（不计入优惠统计）：
                        <span className="font-mono font-bold ml-1">
                          +{formatCurrency(displayResult.reconciliation.floorAdjustment)}
                        </span>
                      </span>
                    </div>
                  )}
              </motion.div>
            </>
          ) : (
            <div className="h-[400px] flex flex-col items-center justify-center text-center">
              <Calculator size={56} className="text-slate-700 mb-4" />
              <p className="text-slate-500">
                点击「{mode === 'plate' ? '按真实链路计算' : '开始模拟计算'}」查看完整过程
              </p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};

function ReconciliationView({ reconciliation }: { reconciliation: BillReconciliation }) {
  const formula =
    reconciliation.baseAmount -
    reconciliation.quotaDeduction -
    reconciliation.couponDiscount -
    reconciliation.fullReductionDiscount +
    reconciliation.floorAdjustment;
  const passed = Math.abs(formula - reconciliation.finalAmount) < 0.01;

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-700/50">
            <th className="text-left py-2 px-2 text-xs font-semibold text-slate-500 uppercase">基础费用</th>
            <th className="text-left py-2 px-2 text-xs font-semibold text-slate-500 uppercase">月卡抵扣</th>
            <th className="text-left py-2 px-2 text-xs font-semibold text-slate-500 uppercase">优惠券</th>
            <th className="text-left py-2 px-2 text-xs font-semibold text-slate-500 uppercase">满减</th>
            <th className="text-left py-2 px-2 text-xs font-semibold text-slate-500 uppercase">兜底调整</th>
            <th className="text-left py-2 px-2 text-xs font-semibold text-slate-500 uppercase">优惠合计</th>
            <th className="text-left py-2 px-2 text-xs font-semibold text-slate-500 uppercase">实付金额</th>
            <th className="text-left py-2 px-2 text-xs font-semibold text-slate-500 uppercase">校验</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="py-3 px-2 font-mono font-semibold text-white">
              {formatCurrency(reconciliation.baseAmount)}
            </td>
            <td className="py-3 px-2 font-mono text-indigo-400">
              {reconciliation.quotaDeduction > 0
                ? `-${formatCurrency(reconciliation.quotaDeduction)}`
                : '-'}
            </td>
            <td className="py-3 px-2 font-mono text-blue-400">
              {reconciliation.couponDiscount > 0
                ? `-${formatCurrency(reconciliation.couponDiscount)}`
                : '-'}
            </td>
            <td className="py-3 px-2 font-mono text-amber-400">
              {reconciliation.fullReductionDiscount > 0
                ? `-${formatCurrency(reconciliation.fullReductionDiscount)}`
                : '-'}
            </td>
            <td className="py-3 px-2 font-mono text-slate-400">
              {reconciliation.floorAdjustment > 0
                ? `+${formatCurrency(reconciliation.floorAdjustment)}`
                : '-'}
            </td>
            <td className="py-3 px-2 font-mono font-bold text-emerald-400">
              -{formatCurrency(reconciliation.totalDiscount)}
            </td>
            <td className="py-3 px-2 font-mono text-xl font-bold text-white">
              {formatCurrency(reconciliation.finalAmount)}
            </td>
            <td className="py-3 px-2">
              <Badge variant={passed ? 'success' : 'danger'}>
                {passed ? (
                  <span className="flex items-center gap-1">
                    <CheckCircle2 size={12} />
                    通过
                  </span>
                ) : (
                  <span className="flex items-center gap-1">
                    <ShieldAlert size={12} />
                    未通过
                  </span>
                )}
              </Badge>
            </td>
          </tr>
        </tbody>
      </table>
      <div className="mt-3 p-3 rounded-lg bg-slate-900/60 text-xs font-mono text-slate-400">
        计算公式：基础费用 - 月卡抵扣 - 优惠券 - 满减 + 兜底调整 = 实付金额
      </div>
    </div>
  );
}
