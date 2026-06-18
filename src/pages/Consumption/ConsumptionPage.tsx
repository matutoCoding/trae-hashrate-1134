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
import { ConsumptionRecord, CalculationStep } from '@/types';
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
  floor: { label: '兜底', variant: 'danger' },
  base: { label: '基础', variant: 'default' },
};

export const ConsumptionPage: React.FC = () => {
  const { records } = useConsumptionStore();
  const [searchText, setSearchText] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [expandedBill, setExpandedBill] = useState<string | null>(null);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      const matchSearch =
        !searchText ||
        r.plateNumber.toLowerCase().includes(searchText.toLowerCase()) ||
        r.billNo.toLowerCase().includes(searchText.toLowerCase()) ||
        r.description.toLowerCase().includes(searchText.toLowerCase());
      const matchType = typeFilter === 'all' || r.type === typeFilter;
      return matchSearch && matchType;
    });
  }, [records, searchText, typeFilter]);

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
          <p className="text-sm text-slate-400">累计停车费收入</p>
          <p className="text-2xl font-bold font-mono text-emerald-400 mt-1">
            {formatCurrency(totalIncome)}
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

      <Card className="p-0 overflow-hidden">
        <div className="p-5 border-b border-slate-700/50 flex items-center gap-4">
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
              <TableCell isHeader>金额</TableCell>
              <TableCell isHeader>描述</TableCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRecords.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-12 text-slate-500">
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
                        colSpan={6}
                        className="bg-slate-900/40 py-4"
                      >
                        <div className="pl-4 border-l-2 border-blue-500/50 space-y-2">
                          <p className="text-xs text-slate-500 font-semibold uppercase mb-2">
                            同账单明细（{billGroup.length}条）
                          </p>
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
                                    计算步骤明细
                                  </div>
                                  {item.calculationSteps.map((step) => (
                                    <div
                                      key={`${item.id}-step-${step.step}`}
                                      className="flex items-center justify-between py-1.5 px-3 rounded bg-slate-800/30 border border-slate-700/30"
                                    >
                                      <div className="flex items-center gap-3">
                                        <span className="text-xs font-mono text-slate-500 w-6 text-center">
                                          #{step.step}
                                        </span>
                                        <span className="text-sm text-slate-300">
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
                                        <span className="font-mono text-sm text-emerald-400 min-w-[80px] text-right">
                                          -{formatCurrency(step.discountAmount)}
                                        </span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </React.Fragment>
                          ))}
                          <div className="flex items-center justify-between pt-2 mt-2 border-t border-slate-700/50">
                            <span className="text-sm text-slate-400">
                              本账单合计
                            </span>
                            <span className="font-mono font-bold text-lg text-white">
                              {formatCurrency(
                                billGroup.reduce((s, r) => s + r.amount, 0)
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
