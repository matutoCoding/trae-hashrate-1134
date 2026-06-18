import React, { useState, useMemo } from 'react';
import {
  Receipt,
  Download,
  Search,
  Filter,
  ChevronDown,
  ChevronUp,
  Tag,
  Clock,
  DollarSign,
  Car,
  Layers,
  Wallet,
  CreditCard,
  Smartphone,
  Ticket,
  Gift,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
} from '@/components/ui/Table';
import { useConsumptionStore } from '@/store/consumptionStore';
import { useBillStore } from '@/store/billStore';
import { ConsumptionRecord, CalculationStep, PaymentMethod } from '@/types';
import { formatCurrency, formatDateTime } from '@/utils/format';

const typeMap = {
  parking_fee: {
    label: '停车费',
    variant: 'default' as const,
    icon: <DollarSign size={14} />,
  },
  quota_deduction: {
    label: '额度抵扣',
    variant: 'info' as const,
    icon: <Clock size={14} />,
  },
  discount: {
    label: '优惠减免',
    variant: 'success' as const,
    icon: <Tag size={14} />,
  },
};

const stepRuleTypeMap: Record<CalculationStep['ruleType'], { label: string; variant: 'info' | 'warning' | 'default' | 'danger' }> = {
  coupon: { label: '优惠券', variant: 'info' },
  full_reduction: { label: '满减', variant: 'warning' },
  monthly_card_deduction: { label: '月卡抵扣', variant: 'default' },
  floor: { label: '兜底说明', variant: 'warning' },
  base: { label: '基础', variant: 'default' },
};

const pmMap: Record<string, { label: string; icon: any; color: string }> = {
  wechat: { label: '微信支付', icon: <Smartphone size={18} className="text-white" />, color: 'from-emerald-500 to-green-500' },
  alipay: { label: '支付宝', icon: <CreditCard size={18} className="text-white" />, color: 'from-blue-500 to-sky-500' },
  cash: { label: '现金', icon: <Wallet size={18} className="text-white" />, color: 'from-amber-500 to-orange-500' },
  monthly_topup: { label: '月卡补扣', icon: <Ticket size={18} className="text-white" />, color: 'from-purple-500 to-violet-500' },
  none: { label: '免付(全抵扣)', icon: <Gift size={18} className="text-white" />, color: 'from-teal-500 to-cyan-500' },
  all: { label: '未支付/合计', icon: <Receipt size={18} className="text-white" />, color: 'from-slate-500 to-slate-600' },
};

export const ConsumptionPage: React.FC = () => {
  const { records } = useConsumptionStore();
  const { bills, getBillById } = useBillStore();
  const [searchText, setSearchText] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState('all_bills');
  const [expandedBill, setExpandedBill] = useState<string | null>(null);

  const getBillPaymentMethod = (billId: string): PaymentMethod | undefined => {
    const bill = getBillById(billId);
    if (!bill) return undefined;
    return bill.paymentMethod;
  };

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      const matchSearch =
        !searchText ||
        r.plateNumber.toLowerCase().includes(searchText.toLowerCase()) ||
        r.billNo.toLowerCase().includes(searchText.toLowerCase()) ||
        r.description.toLowerCase().includes(searchText.toLowerCase());
      const matchType = typeFilter === 'all' || r.type === typeFilter;
      let matchPM = true;
      if (paymentMethodFilter === 'paid') {
        const pm = getBillPaymentMethod(r.billId);
        matchPM = !!pm && pm !== 'none';
      } else if (paymentMethodFilter === 'unpaid') {
        matchPM = !getBillPaymentMethod(r.billId);
      } else if (paymentMethodFilter !== 'all_bills') {
        matchPM = getBillPaymentMethod(r.billId) === paymentMethodFilter;
      }
      return matchSearch && matchType && matchPM;
    });
  }, [records, searchText, typeFilter, paymentMethodFilter]);

  const groupedByBill = useMemo(() => {
    const groups: Record<string, ConsumptionRecord[]> = {};
    filteredRecords.forEach((r) => {
      if (!groups[r.billId]) groups[r.billId] = [];
      groups[r.billId].push(r);
    });
    return groups;
  }, [filteredRecords]);

  const totalIncome = useMemo(
    () =>
      records
        .filter((r) => r.type === 'parking_fee')
        .reduce((s, r) => s + r.amount, 0),
    [records]
  );

  const totalDiscount = useMemo(
    () =>
      Math.abs(
        records
          .filter((r) => r.type !== 'parking_fee')
          .reduce((s, r) => s + r.amount, 0)
      ),
    [records]
  );

  const paymentStats = useMemo(() => {
    const result: Record<string, number> = { wechat: 0, alipay: 0, cash: 0, monthly_topup: 0, none: 0, unpaid: 0 };
    for (const bill of bills) {
      if (bill.status === 'paid') {
        const key = bill.paymentMethod || 'none';
        result[key] = (result[key] || 0) + bill.finalAmount;
      } else {
        result.unpaid += bill.finalAmount;
      }
    }
    return result;
  }, [bills]);

  const handleExport = () => {
    const headers = ['时间', '车牌号', '账单号', '类型', '金额', '描述', '计算步骤编号', '步骤名称', '步骤类型', '步骤减免金额', '步骤描述'];
    const rows: string[][] = [];
    filteredRecords.forEach((r) => {
      rows.push([
        formatDateTime(r.createdAt),
        r.plateNumber,
        r.billNo,
        typeMap[r.type].label,
        formatCurrency(r.amount),
        r.description,
        '',
        '',
        '',
        '',
        '',
      ]);
      if (r.calculationSteps && r.calculationSteps.length > 0) {
        r.calculationSteps.forEach((step) => {
          rows.push([
            '',
            '',
            '',
            '',
            '',
            '',
            String(step.step),
            step.ruleName,
            stepRuleTypeMap[step.ruleType]?.label || step.ruleType,
            formatCurrency(step.discountAmount),
            step.description,
          ]);
        });
      }
    });
    const csv =
      headers.join(',') +
      '\n' +
      rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csv], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `消费明细_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">消费明细</h1>
          <p className="text-slate-400 text-sm">
            查看所有消费记录，支持按账单追溯费用明细
          </p>
        </div>
        <Button onClick={handleExport}>
          <Download size={16} />
          导出明细
        </Button>
      </div>

      <div className="grid grid-cols-4 gap-6">
        <Card>
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center">
              <Receipt size={18} className="text-white" />
            </div>
            <Badge variant="info">总记录</Badge>
          </div>
          <p className="text-sm text-slate-400">消费记录数</p>
          <p className="text-2xl font-bold font-mono text-white mt-1">
            {records.length}
          </p>
        </Card>
        <Card>
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center">
              <DollarSign size={18} className="text-white" />
            </div>
            <Badge variant="success">收入</Badge>
          </div>
          <p className="text-sm text-slate-400">累计实收金额</p>
          <p className="text-2xl font-bold font-mono text-emerald-400 mt-1">
            {formatCurrency(
              bills.filter(b => b.status === 'paid').reduce((s, b) => s + b.finalAmount, 0)
            )}
          </p>
        </Card>
        <Card>
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center">
              <Tag size={18} className="text-white" />
            </div>
            <Badge variant="warning">优惠</Badge>
          </div>
          <p className="text-sm text-slate-400">累计优惠减免</p>
          <p className="text-2xl font-bold font-mono text-amber-400 mt-1">
            {formatCurrency(totalDiscount)}
          </p>
        </Card>
        <Card>
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-purple-500 to-indigo-500 flex items-center justify-center">
              <Clock size={18} className="text-white" />
            </div>
            <Badge variant="default">抵扣</Badge>
          </div>
          <p className="text-sm text-slate-400">月卡抵扣记录</p>
          <p className="text-2xl font-bold font-mono text-purple-400 mt-1">
            {records.filter((r) => r.type === 'quota_deduction').length} 次
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-6 gap-4">
        {[
          { key: 'wechat', ...pmMap.wechat, amount: paymentStats.wechat },
          { key: 'alipay', ...pmMap.alipay, amount: paymentStats.alipay },
          { key: 'cash', ...pmMap.cash, amount: paymentStats.cash },
          { key: 'monthly_topup', ...pmMap.monthly_topup, amount: paymentStats.monthly_topup },
          { key: 'none', ...pmMap.none, amount: paymentStats.none },
          { key: 'all', label: '待支付', icon: <Clock size={18} className="text-white" />, color: 'from-red-500 to-rose-500', amount: paymentStats.unpaid },
        ].map((p) => (
          <Card key={p.key} hover onClick={() => setPaymentMethodFilter(p.key === '待支付' ? 'unpaid' : p.key)}>
            <div className="flex items-center gap-2 mb-2">
              <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${p.color} flex items-center justify-center`}>
                {p.icon}
              </div>
              <p className="text-xs text-slate-400">{p.label}</p>
            </div>
            <p className={`text-xl font-bold font-mono ${p.key === '待支付' ? 'text-red-400' : 'text-white'}`}>
              {formatCurrency(p.amount)}
            </p>
          </Card>
        ))}
      </div>

      <Card className="p-0 overflow-hidden">
        <div className="p-5 border-b border-slate-700/50 flex flex-wrap items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
            />
            <Input
              placeholder="搜索车牌号、账单号或描述..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            options={[
              { value: 'all', label: '全部类型' },
              { value: 'parking_fee', label: '停车费' },
              { value: 'quota_deduction', label: '额度抵扣' },
              { value: 'discount', label: '优惠减免' },
            ]}
            className="w-40"
          />
          <Select
            value={paymentMethodFilter}
            onChange={(e) => setPaymentMethodFilter(e.target.value)}
            options={[
              { value: 'all_bills', label: '全部账单' },
              { value: 'paid', label: '已支付（全部）' },
              { value: 'unpaid', label: '待支付' },
              { value: 'wechat', label: '💚 微信支付' },
              { value: 'alipay', label: '💙 支付宝' },
              { value: 'cash', label: '💵 现金' },
              { value: 'monthly_topup', label: '🎫 月卡补扣' },
              { value: 'none', label: '🎁 全免(无实付)' },
            ]}
            className="w-44"
          />
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Filter size={16} />
            共 {filteredRecords.length} 条记录
          </div>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableCell isHeader style={{ width: 40 }}>{' '}</TableCell>
              <TableCell isHeader>时间</TableCell>
              <TableCell isHeader>车牌号</TableCell>
              <TableCell isHeader>账单号</TableCell>
              <TableCell isHeader>类型</TableCell>
              <TableCell isHeader>支付方式</TableCell>
              <TableCell isHeader>金额</TableCell>
              <TableCell isHeader>描述</TableCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRecords.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-12 text-slate-500">
                  暂无匹配的消费记录
                </TableCell>
              </TableRow>
            )}
            {filteredRecords.map((record, idx) => {
              const billGroup = groupedByBill[record.billId];
              const isFirstOfBill =
                billGroup && billGroup[0]?.id === record.id;
              const isExpanded = expandedBill === record.billId;
              const hasSteps = record.calculationSteps && record.calculationSteps.length > 0;
              const bill = getBillById(record.billId);
              const pm = bill?.paymentMethod;
              const pmInfo = pm ? pmMap[pm] : undefined;

              return (
                <React.Fragment key={record.id}>
                  <TableRow>
                    <TableCell>
                      {isFirstOfBill && billGroup && billGroup.length > 1 && (
                        <button
                          onClick={() =>
                            setExpandedBill(
                              isExpanded ? null : record.billId
                            )
                          }
                          className="p-1 rounded hover:bg-slate-700/50 text-slate-400"
                        >
                          {isExpanded ? (
                            <ChevronUp size={14} />
                          ) : (
                            <ChevronDown size={14} />
                          )}
                        </button>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-slate-400">
                      {formatDateTime(record.createdAt)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Car size={14} className="text-slate-500" />
                        <span className="font-mono font-medium">
                          {record.plateNumber}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-blue-400">
                      {record.billNo}
                    </TableCell>
                    <TableCell>
                      <Badge variant={typeMap[record.type].variant}>
                        <span className="flex items-center gap-1">
                          {typeMap[record.type].icon}
                          {typeMap[record.type].label}
                        </span>
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {bill ? (
                        bill.status === 'paid' ? (
                          <span className={`text-xs font-mono ${pmInfo ? (pm === 'wechat' ? 'text-emerald-400' : pm === 'alipay' ? 'text-blue-400' : pm === 'cash' ? 'text-amber-300' : pm === 'monthly_topup' ? 'text-purple-400' : 'text-teal-400') : 'text-slate-300'}`}>
                            {pmInfo?.label || '已支付'}
                          </span>
                        ) : (
                          <span className="text-xs text-amber-400 font-mono">待支付</span>
                        )
                      ) : (
                        <span className="text-xs text-slate-600">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span
                        className={`font-mono font-semibold ${
                          record.amount >= 0 ? 'text-white' : 'text-emerald-400'
                        }`}
                      >
                        {record.amount >= 0 ? '+' : ''}
                        {formatCurrency(record.amount)}
                      </span>
                    </TableCell>
                    <TableCell className="text-slate-400 text-sm">
                      {record.description}
                      {hasSteps && (
                        <span className="ml-2 text-xs text-slate-500">
                          ({record.calculationSteps!.length}步计算)
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                  {isFirstOfBill && isExpanded && billGroup && (
                    <TableRow>
                      <TableCell>{' '}</TableCell>
                      <TableCell
                        colSpan={7}
                        className="bg-slate-900/40 py-4"
                      >
                        <div className="pl-4 border-l-2 border-blue-500/50 space-y-2">
                          <div className="flex items-center justify-between mb-1">
                            <p className="text-xs text-slate-500 font-semibold uppercase">
                              同账单明细（{billGroup.length}条）
                            </p>
                            {bill && (
                              <div className="flex items-center gap-3 text-xs text-slate-500">
                                {bill.monthlyCardType && <span>月卡类型：<span className="text-purple-300">{bill.monthlyCardType}</span></span>}
                                <span>来源：{bill.source === 'release_gate' ? '车辆放行台' : '手工账单'}</span>
                              </div>
                            )}
                          </div>
                          {billGroup.map((item, i) => (
                            <React.Fragment key={item.id}>
                              <div className="flex items-center justify-between p-2 rounded bg-slate-800/50">
                                <div className="flex items-center gap-3">
                                  <span className="text-xs text-slate-500 w-5 text-center">
                                    {i + 1}
                                  </span>
                                  <Badge
                                    variant={typeMap[item.type].variant}
                                  >
                                    {typeMap[item.type].label}
                                  </Badge>
                                  <span className="text-sm text-slate-300">
                                    {item.description}
                                  </span>
                                </div>
                                <span
                                  className={`font-mono font-semibold text-sm ${
                                    item.amount >= 0
                                      ? 'text-white'
                                      : 'text-emerald-400'
                                  }`}
                                >
                                  {item.amount >= 0 ? '+' : ''}
                                  {formatCurrency(item.amount)}
                                </span>
                              </div>
                              {item.calculationSteps && item.calculationSteps.length > 0 && (
                                <div className="ml-8 mt-1 mb-2 space-y-1">
                                  <div className="flex items-center gap-1 text-xs text-slate-500 mb-1">
                                    <Layers size={12} />
                                    计算步骤明细（仅作计算说明，不作为合计依据）
                                  </div>
                                  {item.calculationSteps.map((step) => {
                                    const isFloor = step.ruleType === 'floor';
                                    return (
                                    <div
                                      key={`${item.id}-step-${step.step}`}
                                      className={`flex items-center justify-between py-1.5 px-3 rounded border ${isFloor ? 'bg-amber-500/5 border-amber-500/20' : 'bg-slate-800/30 border-slate-700/30'}`}
                                    >
                                      <div className="flex items-center gap-3">
                                        <span className="text-xs font-mono text-slate-500 w-6 text-center">
                                          #{step.step}
                                        </span>
                                        <span className={`text-sm ${isFloor ? 'text-amber-300' : 'text-slate-300'}`}>
                                          {step.ruleName}
                                        </span>
                                        <Badge variant={stepRuleTypeMap[step.ruleType]?.variant || 'default'}>
                                          {stepRuleTypeMap[step.ruleType]?.label || step.ruleType}
                                        </Badge>
                                      </div>
                                      <div className="flex items-center gap-4">
                                        <span className="text-xs text-slate-400 max-w-xs truncate">
                                          {step.description}
                                        </span>
                                        {isFloor && step.discountAmount > 0 ? (
                                          <span className="font-mono text-xs text-amber-400 min-w-[140px] text-right">
                                            （调回0 +{formatCurrency(step.discountAmount)}，不计入优惠）
                                          </span>
                                        ) : step.discountAmount > 0 ? (
                                          <span className="font-mono text-sm text-emerald-400 min-w-[80px] text-right">
                                            -{formatCurrency(step.discountAmount)}
                                          </span>
                                        ) : (
                                          <span className="font-mono text-xs text-slate-500 min-w-[80px] text-right">
                                            跳过
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                    );
                                  })}
                                </div>
                              )}
                            </React.Fragment>
                          ))}
                          <div className="flex items-center justify-between pt-2 mt-2 border-t border-slate-700/50 bg-gradient-to-r from-emerald-500/5 to-transparent p-3 -mx-1 rounded">
                            <div>
                              <span className="text-sm text-slate-400">
                                本账单合计（对齐实付）
                              </span>
                              {bill && bill.reconciliation?.floorAdjustment > 0 && (
                                <span className="ml-2 text-xs text-amber-400">
                                  （含兜底 +{formatCurrency(bill.reconciliation.floorAdjustment)}，已计入实付）
                                </span>
                              )}
                            </div>
                            <span className="font-mono font-bold text-xl text-emerald-400">
                              {formatCurrency(
                                bill ? bill.finalAmount : billGroup.reduce((s, r) => s + r.amount, 0)
                              )}
                            </span>
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </React.Fragment>
              );
            })}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
};
