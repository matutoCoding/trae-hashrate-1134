import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CarFront,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  User,
  ArrowRight,
  Zap,
  ShieldCheck,
  DollarSign,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { useQuotaStore } from '@/store/quotaStore';
import { useDiscountStore } from '@/store/discountStore';
import { useBillStore } from '@/store/billStore';
import { useConsumptionStore } from '@/store/consumptionStore';
import { formatCurrency, formatHours } from '@/utils/format';
import {
  calculateParkingFee,
  calculateWithDiscounts,
  addMonthlyCardDeductionStep,
  buildReconciliation,
} from '@/utils/calculator';
import { deductQuota, getRemainingQuota } from '@/utils/quota';
import { DiscountContext, CalculationStep } from '@/types';

type ReleaseStatus =
  | 'idle'
  | 'scanning'
  | 'monthly_pass'
  | 'need_pay'
  | 'released';

export const QuotaReleasePage: React.FC = () => {
  const { findUserByPlate, deductUserQuota, checkAndAutoReset } = useQuotaStore();
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'wechat' | 'alipay' | 'monthly_topup'>('wechat');
  const { rules } = useDiscountStore();
  const { addBill } = useBillStore();
  const { addRecords } = useConsumptionStore();

  const [plateInput, setPlateInput] = useState('');
  const [entryTimeInput, setEntryTimeInput] = useState('');
  const [status, setStatus] = useState<ReleaseStatus>('idle');
  const [scanResult, setScanResult] = useState<{
    user: ReturnType<typeof findUserByPlate>;
    parkingHours: number;
    quotaUsed: number;
    billableHours: number;
    baseAmount: number;
    fullBaseAmount: number;
    finalAmount: number;
    couponAndReductionDiscount: number;
    quotaDeductionAmount: number;
    discountSteps: CalculationStep[];
    discountContext: DiscountContext;
  } | null>(null);

  useEffect(() => {
    checkAndAutoReset();
  }, [checkAndAutoReset]);

  const handleScan = () => {
    if (!plateInput || !entryTimeInput) return;
    setStatus('scanning');

    setTimeout(() => {
      const user = findUserByPlate(plateInput);
      const entry = new Date(entryTimeInput);
      const now = new Date();
      const parkingHours = Math.max(
        0.5,
        Math.ceil(((now.getTime() - entry.getTime()) / 3600000) * 2) / 2
      );

      const remaining = user ? getRemainingQuota(user) : 0;

      const discountContext: DiscountContext = {
        isMonthlyCard: !!user && user.status === 'active',
        isExcessParking: !!user && remaining < parkingHours,
        plateNumber: plateInput.toUpperCase(),
      };

      if (user && user.status === 'active') {
        const result = deductQuota(user, parkingHours);

        if (remaining >= parkingHours) {
          setStatus('monthly_pass');
        } else {
          setStatus('need_pay');
        }

        const fullBaseAmount = calculateParkingFee(parkingHours);
        const baseAmount =
          result.billableHours > 0 ? calculateParkingFee(result.billableHours) : 0;
        const discountResult = calculateWithDiscounts(baseAmount, rules, discountContext);
        const quotaDeductionAmount = fullBaseAmount - baseAmount;

        setScanResult({
          user,
          parkingHours,
          quotaUsed: result.quotaUsed,
          billableHours: result.billableHours,
          baseAmount,
          fullBaseAmount,
          finalAmount: discountResult.finalAmount,
          couponAndReductionDiscount: discountResult.totalDiscount,
          quotaDeductionAmount,
          discountSteps: discountResult.steps,
          discountContext,
        });
      } else {
        setStatus('need_pay');
        const fullBaseAmount = calculateParkingFee(parkingHours);
        const baseAmount = fullBaseAmount;
        const discountResult = calculateWithDiscounts(baseAmount, rules, discountContext);

        setScanResult({
          user: null,
          parkingHours,
          quotaUsed: 0,
          billableHours: parkingHours,
          baseAmount,
          fullBaseAmount,
          finalAmount: discountResult.finalAmount,
          couponAndReductionDiscount: discountResult.totalDiscount,
          quotaDeductionAmount: 0,
          discountSteps: discountResult.steps,
          discountContext,
        });
      }
    }, 1000);
  };

  const handleRelease = () => {
    if (!scanResult) return;

    const { fullBaseAmount, quotaDeductionAmount, baseAmount } = scanResult;

    let calculationSteps = scanResult.discountSteps;
    let monthlyCardDeductionStep: any = null;

    if (scanResult.quotaUsed > 0) {
      calculationSteps = addMonthlyCardDeductionStep(
        calculationSteps,
        scanResult.quotaUsed,
        quotaDeductionAmount,
        fullBaseAmount,
        baseAmount
      );
      monthlyCardDeductionStep = calculationSteps.find(
        (s) => s.ruleType === 'monthly_card_deduction'
      );
    }

    const reconciliation = buildReconciliation(
      fullBaseAmount,
      calculationSteps,
      quotaDeductionAmount,
      scanResult.finalAmount
    );

    const finalPaymentMethod =
      scanResult.finalAmount === 0 ? 'none' : paymentMethod;

    const bill = addBill({
      plateNumber: plateInput.toUpperCase(),
      entryTime: entryTimeInput,
      exitTime: new Date().toISOString(),
      parkingHours: scanResult.parkingHours,
      baseAmount: fullBaseAmount,
      discountAmount:
        fullBaseAmount - scanResult.finalAmount,
      finalAmount: scanResult.finalAmount,
      quotaUsedHours: scanResult.quotaUsed || undefined,
      quotaDeductionAmount: quotaDeductionAmount || undefined,
      calculationSteps,
      reconciliation,
      source: 'release_gate',
      monthlyCardType: scanResult.user?.cardType,
      paymentMethod: finalPaymentMethod,
    });

    if (scanResult.user && scanResult.quotaUsed > 0) {
      deductUserQuota(
        scanResult.user.id,
        scanResult.quotaUsed,
        'release',
        bill.id,
        bill.billNo
      );
    }

    const consumptionRecords: any[] = [];
    consumptionRecords.push({
      plateNumber: bill.plateNumber,
      billId: bill.id,
      billNo: bill.billNo,
      type: 'parking_fee',
      amount: fullBaseAmount,
      description: `停车${formatHours(scanResult.parkingHours)}基础费用`,
    });
    if (scanResult.quotaUsed > 0 && monthlyCardDeductionStep) {
      consumptionRecords.push({
        plateNumber: bill.plateNumber,
        billId: bill.id,
        billNo: bill.billNo,
        type: 'quota_deduction',
        amount: -(fullBaseAmount - scanResult.baseAmount),
        description: `月卡免费时长抵扣${formatHours(scanResult.quotaUsed)}`,
        calculationSteps: [monthlyCardDeductionStep],
      });
    }

    scanResult.discountSteps.forEach((step) => {
      if (step.discountAmount > 0 && step.ruleType !== 'base' && step.ruleType !== 'floor') {
        consumptionRecords.push({
          plateNumber: bill.plateNumber,
          billId: bill.id,
          billNo: bill.billNo,
          type: 'discount',
          amount: -step.discountAmount,
          description: step.ruleName,
          calculationSteps: [step],
        });
      }
    });

    addRecords(consumptionRecords);
    setStatus('released');
  };

  const handleReset = () => {
    setStatus('idle');
    setScanResult(null);
    setPlateInput('');
    setEntryTimeInput('');
  };

  const renderDiscountSteps = () => {
    if (!scanResult) return null;

    const stepsToShow = scanResult.discountSteps.filter(
      (s) => s.ruleType !== 'base' && s.ruleType !== 'floor'
    );
    const hasFloor = scanResult.discountSteps.some((s) => s.ruleType === 'floor');

    return (
      <div className="mt-3 space-y-1.5">
        {scanResult.quotaDeductionAmount > 0 && (
          <div className="flex justify-between items-center text-sm">
            <div className="flex items-center gap-2">
              <Badge className="bg-purple-500/20 text-purple-400 border border-purple-500/30">
                月卡抵扣
              </Badge>
              <span className="text-slate-300">月卡免费时长抵扣 {formatHours(scanResult.quotaUsed)}</span>
            </div>
            <span className="font-mono text-purple-400">
              -{formatCurrency(scanResult.quotaDeductionAmount)}
            </span>
          </div>
        )}
        {stepsToShow.map((step) => (
          <div key={step.step} className="flex justify-between items-center text-sm">
            <div className="flex items-center gap-2">
              {step.ruleType === 'coupon' && (
                <Badge variant="info">优惠券</Badge>
              )}
              {step.ruleType === 'full_reduction' && (
                <Badge variant="warning">满减</Badge>
              )}
              <span className="text-slate-300">{step.ruleName}</span>
            </div>
            <span
              className={`font-mono ${
                step.discountAmount > 0 ? 'text-emerald-400' : 'text-slate-500'
              }`}
            >
              {step.discountAmount > 0
                ? `-${formatCurrency(step.discountAmount)}`
                : '跳过'}
            </span>
          </div>
        ))}
        {hasFloor && (
          <div className="flex justify-between items-center text-sm">
            <div className="flex items-center gap-2">
              <Badge variant="warning">兜底校验</Badge>
              <span className="text-slate-400 text-xs">金额为负兜底至0（不计入优惠）</span>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white mb-1">车辆放行台</h1>
        <p className="text-slate-400 text-sm">
          识别车牌，自动校验月卡额度，完成放行或转自费计费
        </p>
      </div>

      <div className="grid grid-cols-5 gap-6">
        <Card className="col-span-2">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center">
              <CarFront size={20} className="text-white" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">车牌识别</h3>
              <p className="text-xs text-slate-400">输入车牌和入场时间</p>
            </div>
          </div>

          <div className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                车牌号码
              </label>
              <div className="relative">
                <Input
                  placeholder="请输入车牌号，如：京A12345"
                  value={plateInput}
                  onChange={(e) =>
                    setPlateInput(e.target.value.toUpperCase())
                  }
                  className="text-lg font-mono uppercase tracking-widest py-4"
                />
              </div>
            </div>
            <Input
              label="入场时间"
              type="datetime-local"
              value={entryTimeInput}
              onChange={(e) => setEntryTimeInput(e.target.value)}
            />

            <div className="grid grid-cols-3 gap-3">
              {['京A12345', '京B67890', '沪C54321'].map((plate) => (
                <button
                  key={plate}
                  onClick={() => {
                    setPlateInput(plate);
                    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
                    setEntryTimeInput(
                      twoHoursAgo.toISOString().slice(0, 16)
                    );
                  }}
                  className="p-3 rounded-lg bg-slate-900/50 border border-slate-700/50 hover:border-blue-500/50 transition-colors text-sm font-mono text-slate-300 hover:text-white"
                >
                  {plate}
                </button>
              ))}
            </div>

            <AnimatePresence mode="wait">
              {status === 'idle' && (
                <motion.div
                  key="scan"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                >
                  <Button
                    size="lg"
                    className="w-full"
                    onClick={handleScan}
                    disabled={!plateInput || !entryTimeInput}
                  >
                    <Zap size={20} />
                    开始识别
                  </Button>
                </motion.div>
              )}

              {status === 'released' && (
                <motion.div
                  key="reset"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                >
                  <Button
                    size="lg"
                    className="w-full"
                    variant="secondary"
                    onClick={handleReset}
                  >
                    处理下一辆
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </Card>

        <Card className="col-span-3 relative overflow-hidden min-h-[500px]">
          <AnimatePresence mode="wait">
            {status === 'idle' && (
              <motion.div
                key="idle"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="h-full flex flex-col items-center justify-center py-16"
              >
                <div className="w-32 h-32 rounded-full bg-slate-800/50 flex items-center justify-center mb-6">
                  <CarFront size={64} className="text-slate-600" />
                </div>
                <p className="text-xl text-slate-400">等待车辆识别...</p>
                <p className="text-sm text-slate-500 mt-2">
                  在左侧输入车牌和入场时间开始识别
                </p>
              </motion.div>
            )}

            {status === 'scanning' && (
              <motion.div
                key="scanning"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="h-full flex flex-col items-center justify-center py-16"
              >
                <div className="relative w-40 h-40 mb-6">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                    className="absolute inset-0 rounded-full border-4 border-slate-700 border-t-blue-500"
                  />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <CarFront size={56} className="text-blue-400" />
                  </div>
                </div>
                <p className="text-xl text-white font-medium">正在识别车辆信息...</p>
                <p className="text-sm text-slate-500 mt-2">校验月卡额度中</p>
              </motion.div>
            )}

            {status === 'monthly_pass' && scanResult && (
              <motion.div
                key="pass"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="h-full flex flex-col"
              >
                <div className="flex-1 flex flex-col items-center justify-center py-8">
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', delay: 0.1 }}
                    className="w-28 h-28 rounded-full bg-emerald-500/20 flex items-center justify-center mb-5"
                  >
                    <CheckCircle2 size={64} className="text-emerald-400" />
                  </motion.div>
                  <h2 className="text-3xl font-bold text-emerald-400 mb-2">
                    月卡用户，免费放行
                  </h2>
                  <p className="text-slate-400">
                    免费时长充足，祝您出行愉快
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-slate-900/60 border border-slate-700/50 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">车牌号码</span>
                    <span className="font-mono font-bold text-white text-lg">
                      {scanResult.user?.plateNumber}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">车主信息</span>
                    <span className="text-white">
                      {scanResult.user?.ownerName} · {scanResult.user?.cardType}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">停车时长</span>
                    <span className="font-mono text-white">
                      {formatHours(scanResult.parkingHours)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">扣减免费时长</span>
                    <Badge variant="success">
                      <Clock size={12} className="mr-1" />
                      {formatHours(scanResult.quotaUsed)}
                    </Badge>
                  </div>
                  <div className="flex justify-between items-center pt-3 border-t border-slate-700/50">
                    <span className="text-slate-400">应付金额</span>
                    <span className="text-3xl font-bold font-mono text-emerald-400">
                      {formatCurrency(0)}
                    </span>
                  </div>
                </div>

                <Button
                  size="lg"
                  variant="success"
                  className="w-full mt-5"
                  onClick={handleRelease}
                >
                  <ShieldCheck size={20} />
                  确认放行
                </Button>
              </motion.div>
            )}

            {(status === 'need_pay' || status === 'released') && scanResult && (
              <motion.div
                key="pay"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="h-full flex flex-col"
              >
                <div className="flex-1 flex flex-col items-center justify-center py-6">
                  {scanResult.user ? (
                    <>
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ type: 'spring', delay: 0.1 }}
                        className="w-28 h-28 rounded-full bg-amber-500/20 flex items-center justify-center mb-5"
                      >
                        <AlertTriangle size={64} className="text-amber-400" />
                      </motion.div>
                      <h2 className="text-2xl font-bold text-amber-400 mb-2">
                        额度不足，需自费补差价
                      </h2>
                      <p className="text-slate-400 text-sm">
                        月卡免费时长已用完或不足，超出部分按次计费
                      </p>
                    </>
                  ) : (
                    <>
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ type: 'spring', delay: 0.1 }}
                        className="w-28 h-28 rounded-full bg-blue-500/20 flex items-center justify-center mb-5"
                      >
                        <DollarSign size={64} className="text-blue-400" />
                      </motion.div>
                      <h2 className="text-2xl font-bold text-blue-400 mb-2">
                        临时车辆，请缴费放行
                      </h2>
                      <p className="text-slate-400 text-sm">
                        非月卡用户，按标准费率计费
                      </p>
                    </>
                  )}
                </div>

                <div className="p-5 rounded-xl bg-slate-900/60 border border-slate-700/50 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">车牌号码</span>
                    <span className="font-mono font-bold text-white text-lg">
                      {plateInput.toUpperCase()}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">停车时长</span>
                    <span className="font-mono text-white">
                      {formatHours(scanResult.parkingHours)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">基础费用（总时长）</span>
                    <span className="font-mono text-white">
                      {formatCurrency(scanResult.fullBaseAmount)}
                    </span>
                  </div>
                  {scanResult.quotaDeductionAmount > 0 && (
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">月卡抵扣（{formatHours(scanResult.quotaUsed)}免费时长）</span>
                      <span className="font-mono text-purple-400">
                        -{formatCurrency(scanResult.quotaDeductionAmount)}
                      </span>
                    </div>
                  )}
                  {scanResult.couponAndReductionDiscount > 0 && (
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">优惠减免（优惠券+满减）</span>
                      <span className="font-mono text-emerald-400">
                        -{formatCurrency(scanResult.couponAndReductionDiscount)}
                      </span>
                    </div>
                  )}
                  {renderDiscountSteps()}
                  {scanResult.finalAmount > 0 && status !== 'released' && (
                    <div className="pt-2 border-t border-slate-700/40">
                      <p className="text-xs text-slate-400 mb-2">选择支付方式</p>
                      <div className="grid grid-cols-4 gap-2">
                        {[
                          { key: 'wechat', label: '微信支付', icon: '💚' },
                          { key: 'alipay', label: '支付宝', icon: '💙' },
                          { key: 'cash', label: '现金', icon: '💵' },
                          { key: 'monthly_topup', label: '月卡补扣', icon: '🎫' },
                        ].map((pm) => (
                          <button
                            key={pm.key}
                            onClick={() =>
                              setPaymentMethod(
                                pm.key as 'wechat' | 'alipay' | 'cash' | 'monthly_topup'
                              )
                            }
                            className={`p-2 rounded-lg text-xs flex flex-col items-center gap-1 transition-all border ${
                              paymentMethod === pm.key
                                ? 'bg-blue-600/20 border-blue-500/60 text-blue-200'
                                : 'bg-slate-900/40 border-slate-700/50 text-slate-400 hover:border-blue-500/30'
                            }`}
                          >
                            <span className="text-lg">{pm.icon}</span>
                            <span>{pm.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {scanResult.finalAmount === 0 && status !== 'released' && (
                    <div className="pt-2 border-t border-slate-700/40 p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-center text-xs text-emerald-300">
                      月卡额度全额抵扣，无需支付
                    </div>
                  )}
                  {status === 'released' && scanResult.finalAmount > 0 && (
                    <div className="pt-2 border-t border-slate-700/40 p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-center text-xs text-emerald-300 flex items-center justify-center gap-2">
                      <span>
                        支付方式：
                        {paymentMethod === 'wechat'
                          ? '💚 微信支付'
                          : paymentMethod === 'alipay'
                          ? '💙 支付宝'
                          : paymentMethod === 'cash'
                          ? '💵 现金'
                          : '🎫 月卡补扣'}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between items-center pt-3 border-t border-slate-700/50">
                    <span className="text-white font-medium">应付金额</span>
                    <span className="text-3xl font-bold font-mono text-amber-400">
                      {formatCurrency(scanResult.finalAmount)}
                    </span>
                  </div>
                </div>

                {status === 'released' ? (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-5 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-3"
                  >
                    <CheckCircle2 size={24} className="text-emerald-400" />
                    <div>
                      <p className="text-emerald-300 font-medium">已完成缴费并放行</p>
                      <p className="text-sm text-emerald-300/70">
                        账单已生成，可在账单管理中查看
                      </p>
                    </div>
                  </motion.div>
                ) : (
                  <Button
                    size="lg"
                    variant="primary"
                    className="w-full mt-5"
                    onClick={handleRelease}
                  >
                    <DollarSign size={20} />
                    确认缴费并放行
                  </Button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </Card>
      </div>
    </div>
  );
};
