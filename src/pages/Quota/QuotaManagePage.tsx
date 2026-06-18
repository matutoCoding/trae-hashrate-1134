import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Clock,
  Plus,
  RefreshCw,
  UserPlus,
  AlertTriangle,
  Pencil,
  ChevronRight,
  Calendar,
  History,
  Users,
  ListTree,
  Eye,
  CheckCircle,
  XCircle,
  FileText,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useQuotaStore } from '@/store/quotaStore';
import { useBillStore } from '@/store/billStore';
import { MonthlyCardUser, QuotaResetLog, QuotaTransaction } from '@/types';
import {
  getQuotaUsagePercent,
  getRemainingQuota,
} from '@/utils/quota';
import { formatCurrency, formatDate, formatDateTime, formatHours } from '@/utils/format';

const statusMap = {
  active: { label: '正常', variant: 'success' as const },
  expired: { label: '已过期', variant: 'danger' as const },
  suspended: { label: '已暂停', variant: 'warning' as const },
};

const txTypeMap: Record<string, { label: string; variant: any; icon: string }> = {
  auto_reset: { label: '跨月自动重置', variant: 'info', icon: '🔄' },
  manual_reset: { label: '人工一键重置', variant: 'warning', icon: '♻️' },
  manual_adjust: { label: '人工调整额度', variant: 'default', icon: '⚙️' },
  bill_deduction: { label: '账单扣减', variant: 'danger', icon: '📝' },
  release_deduction: { label: '放行扣减', variant: 'danger', icon: '🚗' },
};

export const QuotaManagePage: React.FC = () => {
  const { users, addUser, updateUser, resetAllQuotas, adjustQuota, resetLogs, checkAndAutoReset, transactions } =
    useQuotaStore();
  const { getBillById } = useBillStore();
  const [tab, setTab] = useState<'users' | 'transactions'>('users');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<MonthlyCardUser | null>(null);
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [adjustTarget, setAdjustTarget] = useState<MonthlyCardUser | null>(
    null
  );
  const [adjustHours, setAdjustHours] = useState('');
  const [txUserFilter, setTxUserFilter] = useState('all');
  const [txTypeFilter, setTxTypeFilter] = useState('all');
  const [txBillModalOpen, setTxBillModalOpen] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    plateNumber: '',
    ownerName: '',
    cardType: '普通月卡',
    monthlyFreeHours: '50',
    cardExpireDate: '',
    status: 'active' as MonthlyCardUser['status'],
  });

  useEffect(() => {
    checkAndAutoReset();
  }, [checkAndAutoReset]);

  const activeUsers = users.filter((u) => u.status === 'active');
  const totalQuota = activeUsers.reduce((s, u) => s + u.monthlyFreeHours, 0);
  const usedQuota = activeUsers.reduce((s, u) => s + u.usedHoursThisMonth, 0);
  const overallUsage = totalQuota > 0 ? (usedQuota / totalQuota) * 100 : 0;

  const handleSubmit = () => {
    if (editingUser) {
      updateUser(editingUser.id, {
        plateNumber: formData.plateNumber.toUpperCase(),
        ownerName: formData.ownerName,
        cardType: formData.cardType,
        monthlyFreeHours: Number(formData.monthlyFreeHours),
        cardExpireDate: formData.cardExpireDate,
        status: formData.status,
      });
    } else {
      addUser({
        plateNumber: formData.plateNumber.toUpperCase(),
        ownerName: formData.ownerName,
        cardType: formData.cardType,
        monthlyFreeHours: Number(formData.monthlyFreeHours),
        usedHoursThisMonth: 0,
        cardExpireDate: formData.cardExpireDate,
        status: formData.status,
      });
    }
    setModalOpen(false);
  };

  const handleOpenModal = (user?: MonthlyCardUser) => {
    if (user) {
      setEditingUser(user);
      setFormData({
        plateNumber: user.plateNumber,
        ownerName: user.ownerName,
        cardType: user.cardType,
        monthlyFreeHours: user.monthlyFreeHours.toString(),
        cardExpireDate: user.cardExpireDate,
        status: user.status,
      });
    } else {
      setEditingUser(null);
      setFormData({
        plateNumber: '',
        ownerName: '',
        cardType: '普通月卡',
        monthlyFreeHours: '50',
        cardExpireDate: '',
        status: 'active',
      });
    }
    setModalOpen(true);
  };

  const handleAdjustSubmit = () => {
    if (adjustTarget) {
      adjustQuota(adjustTarget.id, Number(adjustHours));
    }
    setAdjustModalOpen(false);
    setAdjustTarget(null);
    setAdjustHours('');
  };

  const filteredTransactions = useMemo(() => {
    return transactions.filter((t) => {
      if (txUserFilter !== 'all' && t.userId !== txUserFilter) return false;
      if (txTypeFilter !== 'all' && t.type !== txTypeFilter) return false;
      return true;
    });
  }, [transactions, txUserFilter, txTypeFilter]);

  const txSummary = useMemo(() => {
    const s = { autoReset: 0, manualReset: 0, manualAdjust: 0, billDeduct: 0, releaseDeduct: 0 };
    for (const t of transactions) {
      if (t.type === 'auto_reset') s.autoReset += 1;
      if (t.type === 'manual_reset') s.manualReset += 1;
      if (t.type === 'manual_adjust') s.manualAdjust += 1;
      if (t.type === 'bill_deduction') s.billDeduct += 1;
      if (t.type === 'release_deduction') s.releaseDeduct += 1;
    }
    return s;
  }, [transactions]);

  const txBill = txBillModalOpen ? getBillById(txBillModalOpen) : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">额度管理中心</h1>
          <p className="text-slate-400 text-sm">
            管理月卡用户免费时长额度、月度流水核对，每月1日自动重置不累加
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 p-1 bg-slate-800/60 rounded-lg border border-slate-700/50">
            <button
              onClick={() => setTab('users')}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
                tab === 'users' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-1.5"><Users size={14}/>用户额度</span>
            </button>
            <button
              onClick={() => setTab('transactions')}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
                tab === 'transactions' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-1.5"><ListTree size={14}/>额度流水</span>
            </button>
          </div>
          {tab === 'users' && (
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  if (confirm('确定重置所有用户本月额度？（不累加到下月）')) {
                    resetAllQuotas();
                  }
                }}
              >
                <RefreshCw size={16} />
                一键重置本月额度
              </Button>
              <Button size="md" onClick={() => handleOpenModal()}>
                <UserPlus size={16} />
                新增月卡用户
              </Button>
            </>
          )}
        </div>
      </div>

      {tab === 'users' && (
        <>
      <Card className="border-blue-500/30 bg-blue-500/5">
        <div className="flex items-start gap-3">
          <AlertTriangle size={20} className="text-blue-400 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-blue-300 font-medium">额度重置规则说明</p>
            <p className="text-sm text-blue-200/70 mt-1">
              每月1日 00:00 系统自动触发月度额度重置，所有月卡用户的已用时长清零，
              免费时长恢复为配置值。<span className="font-semibold text-white">上月剩余额度不累加</span>，
              请在本月内使用完毕。
            </p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-4 gap-6">
        <Card>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center">
              <Clock size={22} className="text-white" />
            </div>
            <div>
              <p className="text-sm text-slate-400">活跃月卡用户</p>
              <p className="text-2xl font-bold font-mono text-white">
                {activeUsers.length}
              </p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-500 flex items-center justify-center">
              <Calendar size={22} className="text-white" />
            </div>
            <div>
              <p className="text-sm text-slate-400">月度总免费时长</p>
              <p className="text-2xl font-bold font-mono text-white">
                {formatHours(totalQuota)}
              </p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center">
              <Clock size={22} className="text-white" />
            </div>
            <div>
              <p className="text-sm text-slate-400">本月已使用</p>
              <p className="text-2xl font-bold font-mono text-amber-400">
                {formatHours(usedQuota)}
              </p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center">
              <Clock size={22} className="text-white" />
            </div>
            <div>
              <p className="text-sm text-slate-400">整体使用率</p>
              <p className="text-2xl font-bold font-mono text-emerald-400">
                {overallUsage.toFixed(1)}%
              </p>
            </div>
          </div>
          <div className="h-2 bg-slate-700/50 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, overallUsage)}%` }}
              transition={{ duration: 1 }}
              className="h-full progress-bar rounded-full"
            />
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-6">
        {users.map((user, idx) => {
          const usagePercent = getQuotaUsagePercent(user);
          const remaining = getRemainingQuota(user);
          const isLow = usagePercent >= 80;

          return (
            <motion.div
              key={user.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
            >
              <Card hover>
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center text-white text-xl font-bold">
                      {user.ownerName[0]}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="text-lg font-bold font-mono text-white">
                          {user.plateNumber}
                        </h3>
                        <Badge variant={statusMap[user.status].variant}>
                          {statusMap[user.status].label}
                        </Badge>
                      </div>
                      <p className="text-sm text-slate-400">
                        {user.ownerName} · {user.cardType}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        到期日期：{formatDate(user.cardExpireDate)}
                      </p>
                      {user.lastResetDate && (
                        <p className="text-xs text-slate-500 mt-0.5">
                          上次重置：{formatDate(user.lastResetDate)}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleOpenModal(user)}
                    >
                      <Pencil size={16} />
                      编辑
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setAdjustTarget(user);
                        setAdjustHours('');
                        setAdjustModalOpen(true);
                      }}
                    >
                      <Plus size={16} />
                      调整
                    </Button>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-700/50">
                  <div className="flex justify-between items-center mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-slate-400">额度使用</span>
                      {isLow && user.status === 'active' && (
                        <Badge variant="danger">额度不足</Badge>
                      )}
                    </div>
                    <span className="text-sm font-mono font-semibold text-white">
                      {user.usedHoursThisMonth}h / {user.monthlyFreeHours}h
                    </span>
                  </div>
                  <div className="h-3 bg-slate-700/50 rounded-full overflow-hidden mb-3">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, usagePercent)}%` }}
                      transition={{ duration: 1, delay: 0.2 + idx * 0.05 }}
                      className={`h-full rounded-full ${
                        usagePercent >= 90
                          ? 'bg-gradient-to-r from-red-500 to-orange-500'
                          : usagePercent >= 70
                          ? 'bg-gradient-to-r from-amber-500 to-yellow-500'
                          : 'progress-bar'
                      }`}
                    />
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">剩余：</span>
                    <span
                      className={`font-mono font-medium ${
                        remaining <= 0 ? 'text-red-400' : 'text-emerald-400'
                      }`}
                    >
                      {remaining > 0 ? formatHours(remaining) : '已用完，需自费'}
                    </span>
                  </div>
                </div>

                {remaining <= 0 && user.status === 'active' && (
                  <div className="mt-3 p-3 rounded-lg bg-red-500/10 border border-red-500/30 flex items-center gap-2">
                    <AlertTriangle size={16} className="text-red-400 flex-shrink-0" />
                    <span className="text-sm text-red-300">
                      本月免费时长已用完，后续停车将按次计费
                    </span>
                    <ChevronRight size={14} className="text-red-400 ml-auto" />
                  </div>
                )}
              </Card>
            </motion.div>
          );
        })}
      </div>

      <Card>
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-purple-500 flex items-center justify-center">
            <History size={20} className="text-white" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">重置记录</h2>
            <p className="text-sm text-slate-400">额度自动/手动重置历史记录</p>
          </div>
        </div>
        {resetLogs.length === 0 ? (
          <div className="py-12 text-center">
            <History size={40} className="mx-auto text-slate-600 mb-3" />
            <p className="text-slate-500 text-sm">暂无重置记录</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-700/50">
                  <th className="text-left py-3 px-4 text-slate-400 font-medium">重置日期</th>
                  <th className="text-left py-3 px-4 text-slate-400 font-medium">车牌号码</th>
                  <th className="text-left py-3 px-4 text-slate-400 font-medium">车主姓名</th>
                  <th className="text-left py-3 px-4 text-slate-400 font-medium">重置前已用时长</th>
                  <th className="text-left py-3 px-4 text-slate-400 font-medium">重置后免费时长</th>
                </tr>
              </thead>
              <tbody>
                {resetLogs.map((log) => (
                  <tr key={log.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-mono text-slate-300">
                      {formatDateTime(log.resetDate)}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-white">
                      {log.plateNumber}
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      {log.ownerName}
                    </td>
                    <td className="py-3 px-4 font-mono text-amber-400">
                      {log.previousUsedHours}h
                    </td>
                    <td className="py-3 px-4 font-mono text-emerald-400">
                      {log.resetMonthlyFreeHours}h
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
        </>
      )}

      {tab === 'transactions' && (
        <>
          <div className="grid grid-cols-5 gap-4">
            <Card>
              <div className="flex items-center gap-2 mb-2"><span className="text-lg">🔄</span><p className="text-xs text-slate-400">跨月自动重置</p></div>
              <p className="text-2xl font-bold font-mono text-blue-400">{txSummary.autoReset}</p>
            </Card>
            <Card>
              <div className="flex items-center gap-2 mb-2"><span className="text-lg">♻️</span><p className="text-xs text-slate-400">人工一键重置</p></div>
              <p className="text-2xl font-bold font-mono text-amber-400">{txSummary.manualReset}</p>
            </Card>
            <Card>
              <div className="flex items-center gap-2 mb-2"><span className="text-lg">⚙️</span><p className="text-xs text-slate-400">人工调整额度</p></div>
              <p className="text-2xl font-bold font-mono text-slate-200">{txSummary.manualAdjust}</p>
            </Card>
            <Card>
              <div className="flex items-center gap-2 mb-2"><span className="text-lg">📝</span><p className="text-xs text-slate-400">账单扣减</p></div>
              <p className="text-2xl font-bold font-mono text-red-400">{txSummary.billDeduct}</p>
            </Card>
            <Card>
              <div className="flex items-center gap-2 mb-2"><span className="text-lg">🚗</span><p className="text-xs text-slate-400">放行扣减</p></div>
              <p className="text-2xl font-bold font-mono text-purple-400">{txSummary.releaseDeduct}</p>
            </Card>
          </div>

          <Card>
            <div className="flex flex-wrap items-end gap-4 mb-4">
              <Select
                label="月卡车主"
                value={txUserFilter}
                onChange={(e) => setTxUserFilter(e.target.value)}
                options={[
                  { value: 'all', label: '全部车主' },
                  ...users.map((u) => ({ value: u.id, label: `${u.plateNumber} · ${u.ownerName}` })),
                ]}
              />
              <Select
                label="流水类型"
                value={txTypeFilter}
                onChange={(e) => setTxTypeFilter(e.target.value)}
                options={[
                  { value: 'all', label: '全部类型' },
                  { value: 'auto_reset', label: '跨月自动重置' },
                  { value: 'manual_reset', label: '人工一键重置' },
                  { value: 'manual_adjust', label: '人工调整额度' },
                  { value: 'bill_deduction', label: '账单扣减' },
                  { value: 'release_deduction', label: '放行扣减' },
                ]}
              />
              <Button
                variant="secondary"
                onClick={() => {
                  setTxUserFilter('all');
                  setTxTypeFilter('all');
                }}
              >
                重置
              </Button>
              <p className="ml-auto text-sm text-slate-400">共 <span className="text-white font-mono font-bold">{filteredTransactions.length}</span> 条流水</p>
            </div>

            {filteredTransactions.length === 0 ? (
              <div className="py-16 text-center">
                <ListTree size={40} className="mx-auto text-slate-600 mb-3" />
                <p className="text-slate-500 text-sm">暂无额度流水记录，请先生成账单或放行车辆</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-700/50">
                      <th className="text-left py-3 px-4 text-slate-400 font-medium">时间</th>
                      <th className="text-left py-3 px-4 text-slate-400 font-medium">车牌</th>
                      <th className="text-left py-3 px-4 text-slate-400 font-medium">车主</th>
                      <th className="text-left py-3 px-4 text-slate-400 font-medium">类型</th>
                      <th className="text-left py-3 px-4 text-slate-400 font-medium">变更</th>
                      <th className="text-left py-3 px-4 text-slate-400 font-medium">变更前 → 变更后</th>
                      <th className="text-left py-3 px-4 text-slate-400 font-medium">说明</th>
                      <th className="text-right py-3 px-4 text-slate-400 font-medium">来源</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTransactions.map((tx) => {
                      const meta = txTypeMap[tx.type] || txTypeMap.auto_reset;
                      return (
                        <tr key={tx.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                          <td className="py-3 px-4 font-mono text-slate-400 text-xs">{formatDateTime(tx.createdAt)}</td>
                          <td className="py-3 px-4 font-mono font-semibold text-white">{tx.plateNumber}</td>
                          <td className="py-3 px-4 text-slate-300">{tx.ownerName}</td>
                          <td className="py-3 px-4">
                            <Badge variant={meta.variant as any}>
                              {meta.icon} {meta.label}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 font-mono">
                            <span className={tx.changeHours >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                              {tx.changeHours >= 0 ? '+' : ''}{tx.changeHours}h
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-slate-400">
                            {tx.beforeHours}h → {tx.afterHours}h
                          </td>
                          <td className="py-3 px-4 text-slate-300 text-xs max-w-[280px] truncate" title={tx.description}>
                            {tx.description}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {tx.relatedBillId ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setTxBillModalOpen(tx.relatedBillId!)}
                              >
                                <FileText size={14} />
                                {tx.relatedBillNo || '查看账单'}
                              </Button>
                            ) : (
                              <span className="text-xs text-slate-600">-</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      <Modal
        open={!!txBill}
        onClose={() => setTxBillModalOpen(null)}
        title="流水来源 - 账单详情"
        width="max-w-xl"
        footer={
          <Button variant="secondary" onClick={() => setTxBillModalOpen(null)}>
            关闭
          </Button>
        }
      >
        {txBill && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-slate-900/60 border border-slate-700/50">
              <div>
                <p className="text-xs text-slate-500 mb-1">账单编号</p>
                <p className="font-mono font-bold text-white">{txBill.billNo}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">状态</p>
                <Badge variant={statusMap[txBill.status as any].variant}>
                  {statusMap[txBill.status as any].label}
                </Badge>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">车牌号码</p>
                <p className="font-mono font-bold text-white">{txBill.plateNumber}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">月卡类型</p>
                <p className="text-purple-300">{txBill.monthlyCardType || '临停车'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">停车时长</p>
                <p className="font-mono text-white">{formatHours(txBill.parkingHours)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">实付金额</p>
                <p className="font-mono text-emerald-400 font-bold text-lg">{formatCurrency(txBill.finalAmount)}</p>
              </div>
              <div className="col-span-2">
                <p className="text-xs text-slate-500 mb-1">出入场时段</p>
                <p className="font-mono text-sm text-slate-300">
                  {formatDateTime(txBill.entryTime)} → {formatDateTime(txBill.exitTime)}
                </p>
              </div>
            </div>
            <div className="rounded-xl overflow-hidden border border-slate-700/50">
              <div className="px-4 py-2 bg-slate-800/60 text-xs text-slate-400">对账视图</div>
              <table className="w-full text-xs">
                <tbody>
                  <tr className="border-t border-slate-700/30">
                    <td className="px-4 py-2 text-slate-400">基础费用</td>
                    <td className="px-4 py-2 text-right font-mono text-white">{formatCurrency(txBill.reconciliation.baseAmount)}</td>
                  </tr>
                  <tr className="border-t border-slate-700/30">
                    <td className="px-4 py-2 text-slate-400">月卡抵扣</td>
                    <td className="px-4 py-2 text-right font-mono text-purple-400">-{formatCurrency(txBill.reconciliation.quotaDeduction)}</td>
                  </tr>
                  <tr className="border-t border-slate-700/30">
                    <td className="px-4 py-2 text-slate-400">优惠券减免</td>
                    <td className="px-4 py-2 text-right font-mono text-emerald-400">-{formatCurrency(txBill.reconciliation.couponDiscount)}</td>
                  </tr>
                  <tr className="border-t border-slate-700/30">
                    <td className="px-4 py-2 text-slate-400">满减减免</td>
                    <td className="px-4 py-2 text-right font-mono text-amber-400">-{formatCurrency(txBill.reconciliation.fullReductionDiscount)}</td>
                  </tr>
                  <tr className="border-t border-slate-700/30">
                    <td className="px-4 py-2 text-slate-400">兜底调整</td>
                    <td className="px-4 py-2 text-right font-mono text-slate-400">+{formatCurrency(txBill.reconciliation.floorAdjustment)}</td>
                  </tr>
                  <tr className="border-t border-slate-700/60 bg-gradient-to-r from-emerald-500/5 to-teal-500/5">
                    <td className="px-4 py-2 text-white font-semibold">实付金额</td>
                    <td className="px-4 py-2 text-right font-mono font-bold text-emerald-400 text-base">{formatCurrency(txBill.reconciliation.finalAmount)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingUser ? '编辑月卡用户' : '新增月卡用户'}
        width="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              取消
            </Button>
            <Button onClick={handleSubmit}>
              {editingUser ? '保存修改' : '创建用户'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="车牌号码"
              placeholder="京A12345"
              value={formData.plateNumber}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  plateNumber: e.target.value.toUpperCase(),
                })
              }
            />
            <Input
              label="车主姓名"
              placeholder="张三"
              value={formData.ownerName}
              onChange={(e) =>
                setFormData({ ...formData, ownerName: e.target.value })
              }
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="月卡类型"
              value={formData.cardType}
              onChange={(e) =>
                setFormData({ ...formData, cardType: e.target.value })
              }
              options={[
                { value: '普通月卡', label: '普通月卡' },
                { value: '黄金月卡', label: '黄金月卡' },
                { value: '铂金月卡', label: '铂金月卡' },
                { value: '钻石月卡', label: '钻石月卡' },
              ]}
            />
            <Input
              label="每月免费时长（小时）"
              type="number"
              placeholder="50"
              value={formData.monthlyFreeHours}
              onChange={(e) =>
                setFormData({ ...formData, monthlyFreeHours: e.target.value })
              }
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="月卡到期日期"
              type="date"
              value={formData.cardExpireDate}
              onChange={(e) =>
                setFormData({ ...formData, cardExpireDate: e.target.value })
              }
            />
            <Select
              label="状态"
              value={formData.status}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  status: e.target.value as MonthlyCardUser['status'],
                })
              }
              options={[
                { value: 'active', label: '正常' },
                { value: 'suspended', label: '已暂停' },
                { value: 'expired', label: '已过期' },
              ]}
            />
          </div>
        </div>
      </Modal>

      <Modal
        open={adjustModalOpen}
        onClose={() => setAdjustModalOpen(false)}
        title="调整免费时长额度"
        width="max-w-sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdjustModalOpen(false)}>
              取消
            </Button>
            <Button onClick={handleAdjustSubmit}>确认调整</Button>
          </>
        }
      >
        {adjustTarget && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-700/50">
              <p className="text-sm text-slate-400 mb-1">当前用户</p>
              <p className="font-mono font-bold text-white text-lg">
                {adjustTarget.plateNumber}
              </p>
              <p className="text-sm text-slate-400 mt-1">
                {adjustTarget.ownerName} · {adjustTarget.cardType}
              </p>
              <p className="text-sm text-slate-400 mt-2">
                当前月度额度：
                <span className="font-mono text-white font-semibold ml-1">
                  {adjustTarget.monthlyFreeHours}小时
                </span>
              </p>
            </div>
            <Input
              label="调整小时数（正数增加，负数减少）"
              type="number"
              placeholder="如：10 或 -5"
              value={adjustHours}
              onChange={(e) => setAdjustHours(e.target.value)}
            />
            {adjustHours && (
              <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/30 text-sm text-blue-300">
                调整后额度：
                <span className="font-mono font-bold text-white ml-1">
                  {adjustTarget.monthlyFreeHours + Number(adjustHours)} 小时
                </span>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
