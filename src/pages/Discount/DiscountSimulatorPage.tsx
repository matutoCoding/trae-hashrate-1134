import React, { useState, useMemo } from 'react';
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
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Toggle } from '@/components/ui/Toggle';
import { useDiscountStore } from '@/store/discountStore';
import { calculateWithDiscounts, filterApplicableRules } from '@/utils/calculator';
import { formatCurrency, formatHours } from '@/utils/format';
import { DiscountContext } from '@/types';

export const DiscountSimulatorPage: React.FC = () => {
  const rules = useDiscountStore((s) => s.rules);
  const [baseAmount, setBaseAmount] = useState('80');
  const [parkingHours, setParkingHours] = useState('8');
  const [calculated, setCalculated] = useState(false);

  const [isMonthlyCard, setIsMonthlyCard] = useState(false);
  const [isExcessParking, setIsExcessParking] = useState(false);
  const [plateNumber, setPlateNumber] = useState('');

  const ctx: DiscountContext = useMemo(
    () => ({ isMonthlyCard, isExcessParking, plateNumber }),
    [isMonthlyCard, isExcessParking, plateNumber]
  );

  const result = useMemo(() => {
    const amount = parseFloat(baseAmount) || 0;
    return calculateWithDiscounts(amount, rules, ctx);
  }, [baseAmount, rules, ctx]);

  const applicableRules = useMemo(
    () => filterApplicableRules(rules, ctx),
    [rules, ctx]
  );

  const handleCalculate = () => {
    setCalculated(true);
  };

  const isSkippedStep = (step: (typeof result.steps)[0]) =>
    step.ruleType !== 'base' &&
    step.ruleType !== 'floor' &&
    step.discountAmount === 0 &&
    step.description.startsWith('规则');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white mb-1">优惠模拟器</h1>
        <p className="text-slate-400 text-sm">
          输入基础费用，实时测试多优惠叠加效果，查看完整计算过程
        </p>
      </div>

      <div className="grid grid-cols-5 gap-6">
        <Card className="col-span-2">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center">
              <Calculator size={20} className="text-white" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">费用输入</h3>
              <p className="text-xs text-slate-400">输入停车参数</p>
            </div>
          </div>

          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-700/50 space-y-4">
              <div className="flex items-center gap-3 mb-1">
                <CreditCard size={16} className="text-blue-400" />
                <span className="text-sm font-medium text-white">场景上下文</span>
              </div>

              <Toggle
                checked={isMonthlyCard}
                onChange={setIsMonthlyCard}
                label="是否月卡用户"
              />

              {isMonthlyCard && (
                <Toggle
                  checked={isExcessParking}
                  onChange={setIsExcessParking}
                  label="是否月卡超额部分"
                />
              )}

              <Input
                label="车牌号码"
                value={plateNumber}
                onChange={(e) => setPlateNumber(e.target.value)}
                placeholder="如：京A12345"
              />
            </div>

            <Input
              label="停车时长（小时）"
              type="number"
              value={parkingHours}
              onChange={(e) => setParkingHours(e.target.value)}
              placeholder="8"
            />
            <Input
              label="基础停车费用（元）"
              type="number"
              value={baseAmount}
              onChange={(e) => setBaseAmount(e.target.value)}
              placeholder="80"
            />

            <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-700/50">
              <p className="text-xs text-slate-400 mb-2">当前停车时长</p>
              <p className="text-2xl font-bold font-mono text-white">
                {formatHours(parseFloat(parkingHours) || 0)}
              </p>
            </div>

            <Button size="lg" className="w-full" onClick={handleCalculate}>
              <PlayCircle size={18} />
              开始模拟计算
            </Button>
          </div>

          <div className="mt-6 pt-6 border-t border-slate-700/50">
            <p className="text-sm text-slate-400 mb-3">
              将按以下顺序应用 {applicableRules.length} 个优惠：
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
              <p className="text-xs text-slate-400">完整展示每一步的金额变化</p>
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={calculated ? 'result' : 'initial'}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <div className="relative pl-8 space-y-0">
                {result.steps.map((step, idx) => {
                  const skipped = isSkippedStep(step);
                  const isMonthlyDeduction = step.ruleType === 'monthly_card_deduction';

                  return (
                    <motion.div
                      key={step.step}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.1 }}
                      className={`relative pb-8 last:pb-0 ${
                        skipped ? 'opacity-50' : ''
                      }`}
                    >
                      <div className="absolute left-[-28px] top-1 flex flex-col items-center">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center font-mono text-sm font-bold ${
                            isMonthlyDeduction
                              ? 'bg-purple-500/20 text-purple-400 border-2 border-purple-500/50'
                              : step.ruleType === 'floor'
                              ? 'bg-amber-500/20 text-amber-400 border-2 border-amber-500/50'
                              : step.ruleType === 'base'
                              ? 'bg-slate-600/50 text-white'
                              : step.discountAmount > 0
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : 'bg-slate-700/50 text-slate-400'
                          }`}
                        >
                          {step.ruleType === 'floor' ? (
                            <ShieldAlert size={16} />
                          ) : (
                            step.step
                          )}
                        </div>
                        {idx < result.steps.length - 1 && (
                          <div className="w-px h-full bg-slate-700 mt-1 flex-1" />
                        )}
                      </div>

                      <div
                        className={`p-4 rounded-xl border ${
                          isMonthlyDeduction
                            ? 'bg-purple-500/10 border-purple-500/30'
                            : step.ruleType === 'floor'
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
                                  : step.ruleType === 'floor'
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
                                : step.ruleType === 'floor'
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
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: result.steps.length * 0.1 + 0.2 }}
            className="mt-6 p-6 rounded-2xl bg-gradient-to-br from-emerald-500/10 to-teal-500/10 border-2 border-emerald-500/30"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-emerald-500/20 flex items-center justify-center">
                  <CheckCircle2 size={24} className="text-emerald-400" />
                </div>
                <div>
                  <p className="text-sm text-emerald-300">最终应付金额</p>
                  <p className="text-4xl font-bold font-mono text-white mt-0.5">
                    {formatCurrency(result.finalAmount)}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm text-slate-400">累计优惠</p>
                <p className="text-2xl font-bold font-mono text-emerald-400">
                  -{formatCurrency(result.totalDiscount)}
                </p>
              </div>
            </div>
            {result.finalAmount === 0 && (
              <div className="mt-4 flex items-center gap-2 text-sm text-emerald-300">
                <ShieldAlert size={16} />
                <span>
                  经过负值兜底校验，最终金额已兜底为 ¥0.00，不会出现负数收费
                </span>
              </div>
            )}
          </motion.div>
        </Card>
      </div>
    </div>
  );
};
