import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  FileText,
  Plus,
  Eye,
  Printer,
  CheckCircle,
  XCircle,
  Clock,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Car,
  Calendar,
  Receipt,
  Tag,
  X,
  AlertTriangle,
} from 'lucide-react';
import { Select } from '@/components/ui/Select';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
} from '@/components/ui/Table';
import { useBillStore } from '@/store/billStore';
import { useDiscountStore } from '@/store/discountStore';
import { useQuotaStore } from '@/store/quotaStore';
import { useConsumptionStore } from '@/store/consumptionStore';
import { Bill, DiscountContext } from '@/types';
import {
  formatCurrency,
  formatDateTime,
  formatHours,
  generateBillNo,
} from '@/utils/format';
import {
  calculateWithDiscounts,
  calculateParkingFee,
  buildReconciliation,
  addMonthlyCardDeductionStep,
} from '@/utils/calculator';
import { deductQuota } from '@/utils/quota';

const statusMap = {
  unpaid: { label: '待支付', variant: 'warning' as const },
  paid: { label: '已支付', variant: 'success' as const },
  waived: { label: '已豁免', variant: 'info' as const },
};

export const BillsPage: React.FC = () => {
  const { bills, addBill, updateBillStatus, getBillById } = useBillStore();
  const { rules } = useDiscountStore();
  const { findUserByPlate, deductUserQuota, checkAndAutoReset } = useQuotaStore();
  const { addRecords } = useConsumptionStore();
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
  const [tab, setTab] = useState<'list' | 'report'>('list');

  useEffect(() => {
    checkAndAutoReset();
  }, []);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    plateNumber: '',
    entryTime: '',
    exitTime: '',
  });
  const [formErrors, setFormErrors] = useState<{
    plateNumber?: string;
    entryTime?: string;
    exitTime?: string;
  }>({});

  const validateForm = () => {
    const errors: typeof formErrors = {};
    if (!formData.plateNumber.trim()) errors.plateNumber = '请输入车牌号码';
    if (!formData.entryTime) errors.entryTime = '请选择入场时间';
    if (!formData.exitTime) errors.exitTime = '请选择出场时间';
    if (formData.entryTime && formData.exitTime && new Date(formData.exitTime) <= new Date(formData.entryTime)) {
      errors.exitTime = '出场时间必须晚于入场时间';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleGenerateBill = () => {
    if (!validateForm()) return;
    checkAndAutoReset();

    const entry = new Date(formData.entryTime);
    const exit = new Date(formData.exitTime);
    const parkingHours = Math.max(
      0.5,
      Math.ceil(((exit.getTime() - entry.getTime()) / 3600000) * 2) / 2
    );

    const baseAmount = calculateParkingFee(parkingHours);
    let finalBaseAmount = baseAmount;
    let quotaUsedHours = 0;
    let billableHours = 0;
    let quotaDeductionAmount = 0;
    let monthlyCardDeductionStep: any = null;

    const monthlyUser = findUserByPlate(formData.plateNumber);
    const isMonthlyCard = !!(monthlyUser && monthlyUser.status === 'active');

    if (isMonthlyCard) {
      const quotaResult = deductQuota(monthlyUser, parkingHours);
      quotaUsedHours = quotaResult.quotaUsed;
      billableHours = quotaResult.billableHours;
      finalBaseAmount = billableHours > 0 ? calculateParkingFee(billableHours) : 0;
      quotaDeductionAmount = baseAmount - finalBaseAmount;
    }

    const ctx: DiscountContext = {
      isMonthlyCard,
      isExcessParking: isMonthlyCard && billableHours > 0,
      plateNumber: formData.plateNumber.toUpperCase(),
    };

    const discountResult = calculateWithDiscounts(finalBaseAmount, rules, ctx);

    let calculationSteps = [...discountResult.steps];
    if (quotaUsedHours > 0) {
      calculationSteps = addMonthlyCardDeductionStep(
        calculationSteps,
        quotaUsedHours,
        quotaDeductionAmount,
        baseAmount,
        finalBaseAmount
      );
      monthlyCardDeductionStep = calculationSteps.find(
        (s) => s.ruleType === 'monthly_card_deduction'
      );
    }

    const reconciliation = buildReconciliation(
      baseAmount,
      calculationSteps,
      quotaDeductionAmount,
      discountResult.finalAmount
    );

    const discountAmount = baseAmount - discountResult.finalAmount;

    const newBill = addBill({
      plateNumber: formData.plateNumber.toUpperCase(),
      entryTime: formData.entryTime,
      exitTime: formData.exitTime,
      parkingHours,
      baseAmount,
      discountAmount,
      finalAmount: discountResult.finalAmount,
      quotaUsedHours: quotaUsedHours || undefined,
      quotaDeductionAmount: quotaDeductionAmount || undefined,
      calculationSteps,
      reconciliation,
      source: 'manual_bill',
      monthlyCardType: monthlyUser?.cardType,
    });

    if (monthlyUser && quotaUsedHours > 0) {
      deductUserQuota(monthlyUser.id, quotaUsedHours, 'bill', newBill.id, newBill.billNo);
    }

    const consumptionRecords: Omit<
      import('@/types').ConsumptionRecord,
      'id' | 'createdAt'
    >[] = [];

    consumptionRecords.push({
      plateNumber: newBill.plateNumber,
      billId: newBill.id,
      billNo: newBill.billNo,
      type: 'parking_fee',
      amount: baseAmount,
      description: `停车${formatHours(parkingHours)}基础费用`,
    });

    if (quotaUsedHours > 0 && monthlyCardDeductionStep) {
      consumptionRecords.push({
        plateNumber: newBill.plateNumber,
        billId: newBill.id,
        billNo: newBill.billNo,
        type: 'quota_deduction',
        amount: -(baseAmount - finalBaseAmount),
        description: `月卡免费时长抵扣${formatHours(quotaUsedHours)}`,
        calculationSteps: [monthlyCardDeductionStep],
      });
    }

    discountResult.steps.forEach((step) => {
      if (step.discountAmount > 0 && step.ruleType !== 'base' && step.ruleType !== 'floor') {
        consumptionRecords.push({
          plateNumber: newBill.plateNumber,
          billId: newBill.id,
          billNo: newBill.billNo,
          type: 'discount',
          amount: -step.discountAmount,
          description: step.ruleName,
          calculationSteps: [step],
        });
      }
    });

    addRecords(consumptionRecords);
    setCreateModalOpen(false);
    setSelectedBill(newBill);
    setFormData({ plateNumber: '', entryTime: '', exitTime: '' });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">账单管理</h1>
          <p className="text-slate-400 text-sm">
            查看和管理所有停车账单，支持生成新账单与经营对账分析
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 p-1 bg-slate-800/60 rounded-lg border border-slate-700/50">
            <button
              onClick={() => setTab('list')}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
                tab === 'list'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <FileText size={14} />
                账单列表
              </span>
            </button>
            <button
              onClick={() => setTab('report')}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
                tab === 'report'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Receipt size={14} />
                对账报表
              </span>
            </button>
          </div>
          {tab === 'list' && (
            <Button size="lg" onClick={() => setCreateModalOpen(true)}>
              <Plus size={18} />
              生成账单
            </Button>
          )}
        </div>
      </div>

      {tab === 'list' && (
        <BillsListView
          bills={bills}
          updateBillStatus={updateBillStatus}
          setSelectedBill={setSelectedBill}
        />
      )}

      {tab === 'report' && (
        <BillsReportView
          bills={bills}
          getBillById={getBillById}
          onJumpToBill={(b) => {
            setSelectedBill(b);
          }}
        />
      )}

      <Modal
        open={!!selectedBill}
        onClose={() => setSelectedBill(null)}
        title="账单详情"
        width="max-w-2xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSelectedBill(null)}>
              关闭
            </Button>
            {selectedBill && selectedBill.status === 'unpaid' && (
              <Button
                variant="success"
                onClick={() => {
                  if (selectedBill) {
                    updateBillStatus(selectedBill.id, 'paid');
                    setSelectedBill({ ...selectedBill, status: 'paid' });
                  }
                }}
              >
                <CheckCircle size={16} />
                确认支付
              </Button>
            )}
            <Button variant="primary">
              <Printer size={16} />
              打印
            </Button>
          </>
        }
      >
        {selectedBill && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-4 p-5 rounded-xl bg-slate-900/50 border border-slate-700/50">
              <div>
                <p className="text-xs text-slate-500 mb-1">账单编号</p>
                <p className="font-mono text-lg font-bold text-white">
                  {selectedBill.billNo}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">状态</p>
                <Badge variant={statusMap[selectedBill.status].variant}>
                  {statusMap[selectedBill.status].label}
                </Badge>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">来源</p>
                <Badge variant={selectedBill.source === 'release_gate' ? 'info' : 'default'}>
                  {selectedBill.source === 'release_gate' ? '车辆放行台' : '手工账单'}
                </Badge>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">车牌号码</p>
                <p className="font-mono text-lg font-bold text-white">
                  {selectedBill.plateNumber}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">停车时长</p>
                <p className="font-mono text-lg font-bold text-white">
                  {formatHours(selectedBill.parkingHours)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">月卡类型</p>
                <p className="font-mono font-semibold text-purple-300">
                  {selectedBill.monthlyCardType || '临停车'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">入场时间</p>
                <p className="font-mono text-sm text-slate-300">
                  {formatDateTime(selectedBill.entryTime)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">出场时间</p>
                <p className="font-mono text-sm text-slate-300">
                  {formatDateTime(selectedBill.exitTime)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">支付方式</p>
                <p className="font-mono font-semibold">
                  {selectedBill.status === 'unpaid' ? (
                    <span className="text-amber-400">待支付</span>
                  ) : selectedBill.paymentMethod === 'wechat' ? (
                    <span className="text-emerald-400">💚 微信支付</span>
                  ) : selectedBill.paymentMethod === 'alipay' ? (
                    <span className="text-blue-400">💙 支付宝</span>
                  ) : selectedBill.paymentMethod === 'cash' ? (
                    <span className="text-amber-300">💵 现金</span>
                  ) : selectedBill.paymentMethod === 'monthly_topup' ? (
                    <span className="text-purple-400">🎫 月卡补扣</span>
                  ) : (
                    <span className="text-emerald-400">🎁 全免（额度抵扣）</span>
                  )}
                </p>
              </div>
              {selectedBill.paidAt && (
                <div className="col-span-3">
                  <p className="text-xs text-slate-500 mb-1">支付时间</p>
                  <p className="font-mono text-sm text-slate-300">
                    {formatDateTime(selectedBill.paidAt)}
                  </p>
                </div>
              )}
            </div>

            <div>
              <h4 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
                费用明细
                <span className="text-xs text-slate-500 font-normal">
                  （合计 = 实付 {formatCurrency(selectedBill.finalAmount)}）
                </span>
              </h4>
              <div className="rounded-xl overflow-hidden border border-slate-700/50">
                {selectedBill.calculationSteps.map((step, idx) => {
                  const isFloor = step.ruleType === 'floor';
                  return (
                  <div
                    key={idx}
                    className={`flex items-center justify-between p-3 border-b border-slate-700/30 last:border-0 ${isFloor ? 'bg-amber-500/5' : 'bg-slate-800/40'}`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={`w-6 h-6 rounded-full text-xs font-mono flex items-center justify-center ${isFloor ? 'bg-amber-500/20 text-amber-400' : 'bg-slate-700/50 text-slate-400'}`}>
                        {idx + 1}
                      </span>
                      <span className={`text-sm ${isFloor ? 'text-amber-300' : 'text-slate-300'}`}>
                        {step.ruleName}
                      </span>
                      {step.discountAmount > 0 && step.ruleType === 'monthly_card_deduction' && (
                        <Badge variant="info" className="bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">月卡抵扣</Badge>
                      )}
                      {step.discountAmount > 0 && step.ruleType === 'coupon' && (
                        <Badge variant="success">优惠券</Badge>
                      )}
                      {step.discountAmount > 0 && step.ruleType === 'full_reduction' && (
                        <Badge variant="warning">满减</Badge>
                      )}
                      {isFloor && (
                        <Badge variant="warning">计算说明</Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {step.discountAmount > 0 && !isFloor && (
                        <span className="text-sm text-emerald-400 font-mono">
                          -{formatCurrency(step.discountAmount)}
                        </span>
                      )}
                      {isFloor && step.discountAmount > 0 && (
                        <span className="text-xs text-amber-400 font-mono">
                          （调回0 +{formatCurrency(step.discountAmount)}，不计入优惠）
                        </span>
                      )}
                      <ChevronRight size={14} className="text-slate-600" />
                      <span className="font-mono font-semibold text-white">
                        {formatCurrency(step.afterAmount)}
                      </span>
                    </div>
                  </div>
                );})}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2 mb-3">
                <h4 className="text-sm font-semibold text-white">对账视图</h4>
                {selectedBill.reconciliation.verificationPassed ? (
                  <Badge variant="success">
                    <CheckCircle size={12} />
                    校验通过
                  </Badge>
                ) : (
                  <Badge variant="danger">
                    <XCircle size={12} />
                    校验未通过
                  </Badge>
                )}
              </div>
              <div className="rounded-xl overflow-hidden border border-slate-700/50">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-800/80">
                      <th className="px-3 py-2 text-left text-slate-400 font-medium">基础费用</th>
                      <th className="px-3 py-2 text-left text-slate-400 font-medium">月卡抵扣</th>
                      <th className="px-3 py-2 text-left text-slate-400 font-medium">优惠券减免</th>
                      <th className="px-3 py-2 text-left text-slate-400 font-medium">满减减免</th>
                      <th className="px-3 py-2 text-left text-slate-400 font-medium">兜底调整</th>
                      <th className="px-3 py-2 text-left text-slate-400 font-medium">优惠合计</th>
                      <th className="px-3 py-2 text-right text-slate-400 font-medium">实付金额</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="bg-slate-800/40">
                      <td className="px-3 py-2 font-mono text-white">{formatCurrency(selectedBill.reconciliation.baseAmount)}</td>
                      <td className="px-3 py-2 font-mono text-indigo-400">-{formatCurrency(selectedBill.reconciliation.quotaDeduction)}</td>
                      <td className="px-3 py-2 font-mono text-emerald-400">-{formatCurrency(selectedBill.reconciliation.couponDiscount)}</td>
                      <td className="px-3 py-2 font-mono text-emerald-400">-{formatCurrency(selectedBill.reconciliation.fullReductionDiscount)}</td>
                      <td className="px-3 py-2 font-mono text-amber-400">+{formatCurrency(selectedBill.reconciliation.floorAdjustment)}</td>
                      <td className="px-3 py-2 font-mono text-blue-400">{formatCurrency(selectedBill.reconciliation.totalDiscount)}</td>
                      <td className="px-3 py-2 font-mono font-bold text-white text-right">{formatCurrency(selectedBill.reconciliation.finalAmount)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-xs text-slate-500 font-mono">
                {formatCurrency(selectedBill.reconciliation.baseAmount)} - {formatCurrency(selectedBill.reconciliation.quotaDeduction)}（月卡抵扣） - {formatCurrency(selectedBill.reconciliation.couponDiscount)}（优惠券） - {formatCurrency(selectedBill.reconciliation.fullReductionDiscount)}（满减） + {formatCurrency(selectedBill.reconciliation.floorAdjustment)}（兜底调整） = {formatCurrency(selectedBill.reconciliation.finalAmount)}
              </p>
            </div>

            <div className="p-5 rounded-xl bg-gradient-to-br from-emerald-500/10 to-teal-500/10 border border-emerald-500/30 flex items-center justify-between">
              <span className="text-slate-300">应付总额</span>
              <span className="text-3xl font-bold font-mono text-white">
                {formatCurrency(selectedBill.finalAmount)}
              </span>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={createModalOpen}
        onClose={() => {
          setCreateModalOpen(false);
          setFormErrors({});
        }}
        title="生成停车账单"
        width="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => {
              setCreateModalOpen(false);
              setFormErrors({});
            }}>
              取消
            </Button>
            <Button onClick={handleGenerateBill}>生成账单</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <Input
              label="车牌号码"
              placeholder="如：京A12345"
              value={formData.plateNumber}
              onChange={(e) => {
                setFormData({ ...formData, plateNumber: e.target.value.toUpperCase() });
                if (formErrors.plateNumber) setFormErrors({ ...formErrors, plateNumber: undefined });
              }}
              className={formErrors.plateNumber ? 'border-red-500 focus:border-red-500' : ''}
            />
            {formErrors.plateNumber && (
              <p className="mt-1 text-xs text-red-400 flex items-center gap-1">
                <AlertTriangle size={12} />
                {formErrors.plateNumber}
              </p>
            )}
          </div>
          <div>
            <Input
              label="入场时间"
              type="datetime-local"
              value={formData.entryTime}
              onChange={(e) => {
                setFormData({ ...formData, entryTime: e.target.value });
                if (formErrors.entryTime) setFormErrors({ ...formErrors, entryTime: undefined });
              }}
              className={formErrors.entryTime ? 'border-red-500 focus:border-red-500' : ''}
            />
            {formErrors.entryTime && (
              <p className="mt-1 text-xs text-red-400 flex items-center gap-1">
                <AlertTriangle size={12} />
                {formErrors.entryTime}
              </p>
            )}
          </div>
          <div>
            <Input
              label="出场时间"
              type="datetime-local"
              value={formData.exitTime}
              onChange={(e) => {
                setFormData({ ...formData, exitTime: e.target.value });
                if (formErrors.exitTime) setFormErrors({ ...formErrors, exitTime: undefined });
              }}
              className={formErrors.exitTime ? 'border-red-500 focus:border-red-500' : ''}
            />
            {formErrors.exitTime && (
              <p className="mt-1 text-xs text-red-400 flex items-center gap-1">
                <AlertTriangle size={12} />
                {formErrors.exitTime}
              </p>
            )}
          </div>

          {formData.entryTime && formData.exitTime && (() => {
            const entry = new Date(formData.entryTime);
            const exit = new Date(formData.exitTime);
            const hours = Math.max(
              0,
              Math.ceil(((exit.getTime() - entry.getTime()) / 3600000) * 2) / 2
            );
            const fee = calculateParkingFee(hours);
            const user = formData.plateNumber ? findUserByPlate(formData.plateNumber) : null;
            return (
              <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-700/50 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">预计停车时长</span>
                  <span className="text-white font-mono">{formatHours(hours)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">基础费用</span>
                  <span className="text-white font-mono">{formatCurrency(fee)}</span>
                </div>
                {user && (
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-400">月卡用户</span>
                    <Badge variant="success">
                      {user.ownerName} · {user.cardType}
                    </Badge>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </Modal>
    </div>
  );
};

const paymentMethodMap: Record<string, { label: string; color: string }> = {
  wechat: { label: '微信', color: 'text-emerald-400' },
  alipay: { label: '支付宝', color: 'text-blue-400' },
  cash: { label: '现金', color: 'text-amber-300' },
  monthly_topup: { label: '月卡补扣', color: 'text-purple-400' },
  none: { label: '免付', color: 'text-emerald-500' },
};

function BillsListView({
  bills,
  updateBillStatus,
  setSelectedBill,
}: {
  bills: Bill[];
  updateBillStatus: (id: string, status: Bill['status'], pm?: any) => void;
  setSelectedBill: (b: Bill) => void;
}) {
  return (
    <>
      <div className="grid grid-cols-4 gap-6">
        <Card>
          <div className="flex items-center justify-between mb-3">
            <Receipt size={20} className="text-slate-400" />
            <Badge variant="default">总计</Badge>
          </div>
          <p className="text-sm text-slate-400">账单总数</p>
          <p className="text-2xl font-bold font-mono text-white mt-1">
            {bills.length}
          </p>
        </Card>
        <Card>
          <div className="flex items-center justify-between mb-3">
            <Clock size={20} className="text-amber-400" />
            <Badge variant="warning">待支付</Badge>
          </div>
          <p className="text-sm text-slate-400">待支付金额</p>
          <p className="text-2xl font-bold font-mono text-amber-400 mt-1">
            {formatCurrency(
              bills
                .filter((b) => b.status === 'unpaid')
                .reduce((s, b) => s + b.finalAmount, 0)
            )}
          </p>
        </Card>
        <Card>
          <div className="flex items-center justify-between mb-3">
            <CheckCircle size={20} className="text-emerald-400" />
            <Badge variant="success">已支付</Badge>
          </div>
          <p className="text-sm text-slate-400">已收款</p>
          <p className="text-2xl font-bold font-mono text-emerald-400 mt-1">
            {formatCurrency(
              bills
                .filter((b) => b.status === 'paid')
                .reduce((s, b) => s + b.finalAmount, 0)
            )}
          </p>
        </Card>
        <Card>
          <div className="flex items-center justify-between mb-3">
            <Tag size={20} className="text-blue-400" />
            <Badge variant="info">优惠</Badge>
          </div>
          <p className="text-sm text-slate-400">累计优惠</p>
          <p className="text-2xl font-bold font-mono text-blue-400 mt-1">
            {formatCurrency(bills.reduce((s, b) => s + b.discountAmount, 0))}
          </p>
        </Card>
      </div>

      <Card className="p-0 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableCell isHeader>账单编号</TableCell>
              <TableCell isHeader>车牌号</TableCell>
              <TableCell isHeader>入场时间</TableCell>
              <TableCell isHeader>出场时间</TableCell>
              <TableCell isHeader>停车时长</TableCell>
              <TableCell isHeader>基础费用</TableCell>
              <TableCell isHeader>优惠金额</TableCell>
              <TableCell isHeader>实付金额</TableCell>
              <TableCell isHeader>支付方式</TableCell>
              <TableCell isHeader>状态</TableCell>
              <TableCell isHeader className="text-right">操作</TableCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bills.map((bill, idx) => (
              <TableRow key={bill.id}>
                <TableCell className="font-mono text-sm text-blue-400">
                  {bill.billNo}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Car size={16} className="text-slate-500" />
                    <span className="font-mono font-medium">
                      {bill.plateNumber}
                    </span>
                    {bill.monthlyCardType && (
                      <Badge variant="info" className="text-[10px] px-1.5 py-0">
                        {bill.monthlyCardType}
                      </Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-slate-400 font-mono text-xs">
                  {formatDateTime(bill.entryTime)}
                </TableCell>
                <TableCell className="text-slate-400 font-mono text-xs">
                  {formatDateTime(bill.exitTime)}
                </TableCell>
                <TableCell>{formatHours(bill.parkingHours)}</TableCell>
                <TableCell className="font-mono">
                  {formatCurrency(bill.baseAmount)}
                </TableCell>
                <TableCell className="font-mono text-emerald-400">
                  -{formatCurrency(bill.discountAmount)}
                </TableCell>
                <TableCell className="font-mono font-bold text-white">
                  {formatCurrency(bill.finalAmount)}
                </TableCell>
                <TableCell>
                  {bill.status === 'paid' && bill.paymentMethod ? (
                    <span className={`text-xs font-mono ${paymentMethodMap[bill.paymentMethod]?.color || 'text-slate-400'}`}>
                      {paymentMethodMap[bill.paymentMethod]?.label || bill.paymentMethod}
                    </span>
                  ) : bill.status === 'unpaid' ? (
                    <span className="text-xs text-amber-400">待支付</span>
                  ) : (
                    <span className="text-xs text-slate-500">-</span>
                  )}
                </TableCell>
                <TableCell>
                  <Badge variant={statusMap[bill.status].variant}>
                    {statusMap[bill.status].label}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedBill(bill)}
                    >
                      <Eye size={16} />
                      详情
                    </Button>
                    {bill.status === 'unpaid' && (
                      <Button
                        variant="success"
                        size="sm"
                        onClick={() => updateBillStatus(bill.id, 'paid', 'wechat')}
                      >
                        <CheckCircle size={16} />
                        核销
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}

function BillsReportView({
  bills,
  onJumpToBill,
}: {
  bills: Bill[];
  getBillById: (id: string) => Bill | undefined;
  onJumpToBill: (b: Bill) => void;
}) {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [plateFilter, setPlateFilter] = useState('');
  const [cardTypeFilter, setCardTypeFilter] = useState('all');
  const [expandedDate, setExpandedDate] = useState<string | null>(null);

  const cardTypes = useMemo(() => {
    const set = new Set<string>();
    bills.forEach((b) => b.monthlyCardType && set.add(b.monthlyCardType));
    return ['all', ...Array.from(set)];
  }, [bills]);

  const filteredBills = useMemo(() => {
    return bills.filter((b) => {
      if (dateFrom && b.exitTime.slice(0, 10) < dateFrom) return false;
      if (dateTo && b.exitTime.slice(0, 10) > dateTo) return false;
      if (plateFilter && !b.plateNumber.toLowerCase().includes(plateFilter.toLowerCase())) return false;
      if (cardTypeFilter !== 'all' && b.monthlyCardType !== cardTypeFilter) {
        if (!(cardTypeFilter === '临时车' && !b.monthlyCardType)) return false;
      }
      return true;
    });
  }, [bills, dateFrom, dateTo, plateFilter, cardTypeFilter]);

  type DailyAgg = {
    date: string;
    count: number;
    base: number;
    quota: number;
    coupon: number;
    fullRed: number;
    floor: number;
    final: number;
  };

  const { dailySummary, totals } = useMemo(() => {
    const map = new Map<string, DailyAgg>();
    for (const b of filteredBills) {
      const d = b.exitTime.slice(0, 10);
      if (!map.has(d)) {
        map.set(d, { date: d, count: 0, base: 0, quota: 0, coupon: 0, fullRed: 0, floor: 0, final: 0 });
      }
      const a = map.get(d)!;
      a.count += 1;
      a.base += b.reconciliation.baseAmount;
      a.quota += b.reconciliation.quotaDeduction;
      a.coupon += b.reconciliation.couponDiscount;
      a.fullRed += b.reconciliation.fullReductionDiscount;
      a.floor += b.reconciliation.floorAdjustment;
      a.final += b.reconciliation.finalAmount;
    }
    const rows = Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
    const t = rows.reduce(
      (s, r) => ({
        count: s.count + r.count,
        base: s.base + r.base,
        quota: s.quota + r.quota,
        coupon: s.coupon + r.coupon,
        fullRed: s.fullRed + r.fullRed,
        floor: s.floor + r.floor,
        final: s.final + r.final,
      }),
      { count: 0, base: 0, quota: 0, coupon: 0, fullRed: 0, floor: 0, final: 0 }
    );
    return { dailySummary: rows, totals: t };
  }, [filteredBills]);

  const getBillsForDate = (date: string) =>
    filteredBills.filter((b) => b.exitTime.slice(0, 10) === date);

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-end gap-4">
          <div className="grid grid-cols-4 gap-4 flex-1 min-w-[600px]">
            <Input
              label="起始日期"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
            <Input
              label="截止日期"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
            <Input
              label="车牌号码"
              placeholder="模糊搜索车牌"
              value={plateFilter}
              onChange={(e) => setPlateFilter(e.target.value.toUpperCase())}
            />
            <Select
              label="月卡类型"
              value={cardTypeFilter}
              onChange={(e) => setCardTypeFilter(e.target.value)}
              options={cardTypes.map((v) => ({
                value: v,
                label: v === 'all' ? '全部类型' : v,
              }))}
            />
          </div>
          <Button
            variant="secondary"
            onClick={() => {
              setDateFrom('');
              setDateTo('');
              setPlateFilter('');
              setCardTypeFilter('all');
            }}
          >
            重置筛选
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-7 gap-4">
        <Card>
          <p className="text-xs text-slate-400 mb-1">账单笔数</p>
          <p className="text-2xl font-bold font-mono text-white">{totals.count}</p>
        </Card>
        <Card>
          <p className="text-xs text-slate-400 mb-1">基础停车费</p>
          <p className="text-xl font-bold font-mono text-white">{formatCurrency(totals.base)}</p>
        </Card>
        <Card>
          <p className="text-xs text-slate-400 mb-1">月卡抵扣</p>
          <p className="text-xl font-bold font-mono text-purple-400">-{formatCurrency(totals.quota)}</p>
        </Card>
        <Card>
          <p className="text-xs text-slate-400 mb-1">优惠券减免</p>
          <p className="text-xl font-bold font-mono text-emerald-400">-{formatCurrency(totals.coupon)}</p>
        </Card>
        <Card>
          <p className="text-xs text-slate-400 mb-1">满减减免</p>
          <p className="text-xl font-bold font-mono text-amber-400">-{formatCurrency(totals.fullRed)}</p>
        </Card>
        <Card>
          <p className="text-xs text-slate-400 mb-1">兜底调整</p>
          <p className="text-xl font-bold font-mono text-slate-400">+{formatCurrency(totals.floor)}</p>
        </Card>
        <Card className="bg-gradient-to-br from-emerald-500/10 border-emerald-500/40">
          <p className="text-xs text-emerald-300 mb-1">实收金额合计</p>
          <p className="text-2xl font-bold font-mono text-emerald-400">{formatCurrency(totals.final)}</p>
        </Card>
      </div>

      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700/50 bg-slate-800/60">
                <th className="px-4 py-3 text-left text-slate-400 font-medium">日期</th>
                <th className="px-4 py-3 text-right text-slate-400 font-medium">笔数</th>
                <th className="px-4 py-3 text-right text-slate-400 font-medium">基础停车费</th>
                <th className="px-4 py-3 text-right text-slate-400 font-medium">月卡抵扣</th>
                <th className="px-4 py-3 text-right text-slate-400 font-medium">优惠券</th>
                <th className="px-4 py-3 text-right text-slate-400 font-medium">满减</th>
                <th className="px-4 py-3 text-right text-slate-400 font-medium">兜底调整</th>
                <th className="px-4 py-3 text-right text-slate-400 font-medium">实收金额</th>
                <th className="px-4 py-3 text-right text-slate-400 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {dailySummary.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-slate-500">
                    暂无符合条件的对账数据
                  </td>
                </tr>
              ) : (
                <>
                  <tr className="border-b border-slate-700/50 bg-blue-500/5 font-semibold">
                    <td className="px-4 py-3 text-white">合计</td>
                    <td className="px-4 py-3 text-right font-mono text-white">{totals.count}</td>
                    <td className="px-4 py-3 text-right font-mono text-white">{formatCurrency(totals.base)}</td>
                    <td className="px-4 py-3 text-right font-mono text-purple-400">-{formatCurrency(totals.quota)}</td>
                    <td className="px-4 py-3 text-right font-mono text-emerald-400">-{formatCurrency(totals.coupon)}</td>
                    <td className="px-4 py-3 text-right font-mono text-amber-400">-{formatCurrency(totals.fullRed)}</td>
                    <td className="px-4 py-3 text-right font-mono text-slate-400">+{formatCurrency(totals.floor)}</td>
                    <td className="px-4 py-3 text-right font-mono text-emerald-400">{formatCurrency(totals.final)}</td>
                    <td className="px-4 py-3" />
                  </tr>
                  {dailySummary.map((row) => (
                    <React.Fragment key={row.date}>
                      <tr className="border-b border-slate-800/50 hover:bg-slate-800/40">
                        <td className="px-4 py-3 font-mono font-semibold text-white">
                          {row.date}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-300">{row.count}</td>
                        <td className="px-4 py-3 text-right font-mono text-slate-300">{formatCurrency(row.base)}</td>
                        <td className="px-4 py-3 text-right font-mono text-purple-400">-{formatCurrency(row.quota)}</td>
                        <td className="px-4 py-3 text-right font-mono text-emerald-400">-{formatCurrency(row.coupon)}</td>
                        <td className="px-4 py-3 text-right font-mono text-amber-400">-{formatCurrency(row.fullRed)}</td>
                        <td className="px-4 py-3 text-right font-mono text-slate-400">+{formatCurrency(row.floor)}</td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-emerald-400">{formatCurrency(row.final)}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() =>
                              setExpandedDate(expandedDate === row.date ? null : row.date)
                            }
                            className="text-xs text-blue-400 hover:text-blue-300 font-medium flex items-center gap-1 ml-auto"
                          >
                            {expandedDate === row.date ? (
                              <>收起详情 <ChevronUp size={14} /></>
                            ) : (
                              <>下钻账单 <ChevronDown size={14} /></>
                            )}
                          </button>
                        </td>
                      </tr>
                      {expandedDate === row.date && (
                        <tr>
                          <td colSpan={9} className="bg-slate-900/40 px-4 py-3">
                            <div className="border-l-2 border-blue-500/40 pl-4 space-y-2">
                              <p className="text-xs text-slate-500 font-semibold uppercase mb-2">
                                {row.date} 账单明细（共 {getBillsForDate(row.date).length} 条）
                              </p>
                              <div className="overflow-x-auto rounded-lg border border-slate-700/50">
                                <table className="w-full text-xs">
                                  <thead className="bg-slate-800/60">
                                    <tr>
                                      <th className="px-3 py-2 text-left text-slate-400">账单号</th>
                                      <th className="px-3 py-2 text-left text-slate-400">车牌</th>
                                      <th className="px-3 py-2 text-left text-slate-400">月卡类型</th>
                                      <th className="px-3 py-2 text-right text-slate-400">时长</th>
                                      <th className="px-3 py-2 text-right text-slate-400">基础</th>
                                      <th className="px-3 py-2 text-right text-slate-400">月卡抵扣</th>
                                      <th className="px-3 py-2 text-right text-slate-400">优惠</th>
                                      <th className="px-3 py-2 text-right text-slate-400">实收</th>
                                      <th className="px-3 py-2 text-center text-slate-400">状态</th>
                                      <th className="px-3 py-2 text-right text-slate-400">操作</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {getBillsForDate(row.date).map((b) => (
                                      <tr key={b.id} className="border-t border-slate-700/30 hover:bg-slate-800/40">
                                        <td className="px-3 py-2 font-mono text-blue-400">{b.billNo}</td>
                                        <td className="px-3 py-2 font-mono">{b.plateNumber}</td>
                                        <td className="px-3 py-2 text-slate-400">{b.monthlyCardType || '临停车'}</td>
                                        <td className="px-3 py-2 text-right font-mono">{formatHours(b.parkingHours)}</td>
                                        <td className="px-3 py-2 text-right font-mono">{formatCurrency(b.reconciliation.baseAmount)}</td>
                                        <td className="px-3 py-2 text-right font-mono text-purple-400">-{formatCurrency(b.reconciliation.quotaDeduction)}</td>
                                        <td className="px-3 py-2 text-right font-mono text-emerald-400">-{formatCurrency(b.reconciliation.couponDiscount + b.reconciliation.fullReductionDiscount)}</td>
                                        <td className="px-3 py-2 text-right font-mono font-bold text-white">{formatCurrency(b.reconciliation.finalAmount)}</td>
                                        <td className="px-3 py-2 text-center">
                                          <Badge variant={statusMap[b.status].variant}>{statusMap[b.status].label}</Badge>
                                        </td>
                                        <td className="px-3 py-2 text-right">
                                          <button
                                            onClick={() => onJumpToBill(b)}
                                            className="text-blue-400 hover:text-blue-300 text-xs font-medium"
                                          >
                                            查看详情 →
                                          </button>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
