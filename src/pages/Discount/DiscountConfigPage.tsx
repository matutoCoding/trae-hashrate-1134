import React, { useState } from 'react';
import {
  GripVertical,
  Plus,
  Pencil,
  Trash2,
  Tag,
  Percent,
  AlertTriangle,
  ToggleLeft,
  ToggleRight,
  Car,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { motion } from 'framer-motion';
import { Select } from '@/components/ui/Select';
import { useDiscountStore } from '@/store/discountStore';
import { DiscountRule, DiscountScope } from '@/types';
import { formatCurrency } from '@/utils/format';

const SCOPE_OPTIONS: { value: DiscountScope; label: string; badge: string }[] = [
  { value: 'all', label: '全部车辆', badge: '全部' },
  { value: 'temporary_only', label: '仅临停车', badge: '临停车' },
  { value: 'monthly_excess_only', label: '仅月卡超额', badge: '月卡超额' },
  { value: 'specific_plates', label: '指定车牌', badge: '指定车牌' },
];

const getScopeBadge = (scope: DiscountScope): string => {
  return SCOPE_OPTIONS.find((o) => o.value === scope)?.badge ?? '全部';
};

export const DiscountConfigPage: React.FC = () => {
  const { rules, addRule, updateRule, deleteRule, toggleRule, reorderRules } =
    useDiscountStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<DiscountRule | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    type: 'coupon' as 'coupon' | 'full_reduction',
    value: '',
    threshold: '',
    description: '',
    enabled: true,
    scope: 'all' as DiscountScope,
    applicablePlates: '',
  });
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  const sortedRules = [...rules].sort((a, b) => a.order - b.order);

  const handleOpenModal = (rule?: DiscountRule) => {
    if (rule) {
      setEditingRule(rule);
      setFormData({
        name: rule.name,
        type: rule.type,
        value: rule.value.toString(),
        threshold: rule.threshold?.toString() || '',
        description: rule.description,
        enabled: rule.enabled,
        scope: rule.scope,
        applicablePlates: rule.applicablePlates?.join(', ') || '',
      });
    } else {
      setEditingRule(null);
      setFormData({
        name: '',
        type: 'coupon',
        value: '',
        threshold: '',
        description: '',
        enabled: true,
        scope: 'all',
        applicablePlates: '',
      });
    }
    setModalOpen(true);
  };

  const handleSubmit = () => {
    const data = {
      name: formData.name,
      type: formData.type,
      value: Number(formData.value),
      threshold: formData.threshold ? Number(formData.threshold) : undefined,
      order: editingRule ? editingRule.order : rules.length + 1,
      enabled: formData.enabled,
      description: formData.description,
      scope: formData.scope,
      applicablePlates:
        formData.scope === 'specific_plates' && formData.applicablePlates.trim()
          ? formData.applicablePlates
              .split(',')
              .map((p) => p.trim())
              .filter(Boolean)
          : undefined,
    };

    if (editingRule) {
      updateRule(editingRule.id, data);
    } else {
      addRule(data);
    }
    setModalOpen(false);
  };

  const handleDragStart = (index: number) => {
    setDraggedIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;

    const newRules = [...sortedRules];
    const [dragged] = newRules.splice(draggedIndex, 1);
    newRules.splice(index, 0, dragged);
    reorderRules(newRules);
    setDraggedIndex(index);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">优惠配置中心</h1>
          <p className="text-slate-400 text-sm">
            管理优惠规则，拖拽调整执行顺序（越靠前越先执行）
          </p>
        </div>
        <Button size="lg" onClick={() => handleOpenModal()}>
          <Plus size={18} />
          新增规则
        </Button>
      </div>

      <Card className="border-amber-500/30 bg-amber-500/5">
        <div className="flex items-start gap-3">
          <AlertTriangle size={20} className="text-amber-400 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-amber-300 font-medium">负值兜底校验已启用</p>
            <p className="text-sm text-amber-200/70 mt-1">
              多优惠叠加计算后，若最终金额小于0，系统会自动将金额兜底为 ¥0.00，确保收费不为负数。
              当前优惠顺序将直接影响最终优惠金额，请合理配置。
            </p>
          </div>
        </div>
      </Card>

      <div className="space-y-3">
        {sortedRules.map((rule, index) => (
          <motion.div
            key={rule.id}
            draggable
            onDragStart={() => handleDragStart(index)}
            onDragOver={(e) => handleDragOver(e, index)}
            onDragEnd={handleDragEnd}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
            className={`group relative p-5 rounded-xl border transition-all duration-200 cursor-move ${
              rule.enabled
                ? 'bg-slate-800/60 border-slate-700/50 hover:border-blue-500/50'
                : 'bg-slate-800/30 border-slate-700/30 opacity-60'
            } ${draggedIndex === index ? 'border-blue-500 scale-[1.02] shadow-lg shadow-blue-500/20' : ''}`}
          >
            <div className="flex items-center gap-4">
              <div className="text-slate-500 hover:text-slate-300 cursor-grab active:cursor-grabbing">
                <GripVertical size={20} />
              </div>

              <div className="w-10 h-10 rounded-lg bg-slate-900/60 border border-slate-700 flex items-center justify-center font-mono font-bold text-slate-300">
                {rule.order}
              </div>

              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                  rule.type === 'coupon'
                    ? 'bg-gradient-to-br from-blue-500 to-cyan-500'
                    : 'bg-gradient-to-br from-amber-500 to-orange-500'
                }`}
              >
                {rule.type === 'coupon' ? (
                  <Tag size={22} className="text-white" />
                ) : (
                  <Percent size={22} className="text-white" />
                )}
              </div>

              <div className="flex-1">
                <div className="flex items-center gap-3 mb-1">
                  <h3 className="text-base font-semibold text-white">
                    {rule.name}
                  </h3>
                  <Badge
                    variant={rule.type === 'coupon' ? 'info' : 'warning'}
                  >
                    {rule.type === 'coupon' ? '优惠券' : '满减'}
                  </Badge>
                  <Badge variant="default">{getScopeBadge(rule.scope)}</Badge>
                  {!rule.enabled && (
                    <Badge variant="default">已停用</Badge>
                  )}
                </div>
                <p className="text-sm text-slate-400">{rule.description}</p>
                <div className="flex items-center gap-4 mt-2 text-sm">
                  <span className="text-slate-300">
                    {rule.type === 'coupon' ? (
                      <>立减 <span className="text-emerald-400 font-mono font-medium">{formatCurrency(rule.value)}</span></>
                    ) : (
                      <>
                        满 <span className="text-slate-200 font-mono">{formatCurrency(rule.threshold || 0)}</span>{' '}
                        减 <span className="text-emerald-400 font-mono font-medium">{formatCurrency(rule.value)}</span>
                      </>
                    )}
                  </span>
                  <span className="text-slate-500">
                    创建于 {rule.createdAt}
                  </span>
                </div>
                {rule.scope === 'specific_plates' && rule.applicablePlates && rule.applicablePlates.length > 0 && (
                  <div className="flex items-center gap-2 mt-2">
                    <Car size={14} className="text-slate-400 flex-shrink-0" />
                    <div className="flex flex-wrap gap-1">
                      {rule.applicablePlates.map((plate) => (
                        <span
                          key={plate}
                          className="inline-block px-2 py-0.5 text-xs font-mono rounded bg-slate-700/60 text-slate-300 border border-slate-600/50"
                        >
                          {plate}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => toggleRule(rule.id)}
                  className="p-2 rounded-lg hover:bg-slate-700/50 transition-colors"
                >
                  {rule.enabled ? (
                    <ToggleRight size={22} className="text-blue-400" />
                  ) : (
                    <ToggleLeft size={22} className="text-slate-500" />
                  )}
                </button>
                <button
                  onClick={() => handleOpenModal(rule)}
                  className="p-2 rounded-lg hover:bg-slate-700/50 text-slate-400 hover:text-blue-400 transition-colors"
                >
                  <Pencil size={18} />
                </button>
                <button
                  onClick={() => deleteRule(rule.id)}
                  className="p-2 rounded-lg hover:bg-slate-700/50 text-slate-400 hover:text-red-400 transition-colors"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRule ? '编辑优惠规则' : '新增优惠规则'}
        width="max-w-xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              取消
            </Button>
            <Button onClick={handleSubmit}>
              {editingRule ? '保存修改' : '创建规则'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="规则名称"
              placeholder="如：新用户立减券"
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
            />
            <Select
              label="优惠类型"
              value={formData.type}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  type: e.target.value as 'coupon' | 'full_reduction',
                })
              }
              options={[
                { value: 'coupon', label: '优惠券（立减）' },
                { value: 'full_reduction', label: '满减' },
              ]}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label={formData.type === 'coupon' ? '减免金额（元）' : '优惠金额（元）'}
              type="number"
              placeholder="10"
              value={formData.value}
              onChange={(e) =>
                setFormData({ ...formData, value: e.target.value })
              }
            />
            {formData.type === 'full_reduction' && (
              <Input
                label="满足门槛（元）"
                type="number"
                placeholder="50"
                value={formData.threshold}
                onChange={(e) =>
                  setFormData({ ...formData, threshold: e.target.value })
                }
              />
            )}
          </div>
          <Select
            label="适用范围"
            value={formData.scope}
            onChange={(e) =>
              setFormData({
                ...formData,
                scope: e.target.value as DiscountScope,
                applicablePlates:
                  e.target.value !== 'specific_plates'
                    ? ''
                    : formData.applicablePlates,
              })
            }
            options={SCOPE_OPTIONS.map((o) => ({
              value: o.value,
              label: o.label,
            }))}
          />
          {formData.scope === 'specific_plates' && (
            <Input
              label="适用车牌（逗号分隔）"
              placeholder="如：京A12345, 沪B67890"
              value={formData.applicablePlates}
              onChange={(e) =>
                setFormData({ ...formData, applicablePlates: e.target.value })
              }
            />
          )}
          <Input
            label="规则描述"
            placeholder="详细描述该优惠规则的使用场景"
            value={formData.description}
            onChange={(e) =>
              setFormData({ ...formData, description: e.target.value })
            }
          />
          <div className="flex items-center justify-between p-3 rounded-lg bg-slate-900/40 border border-slate-700/50">
            <span className="text-sm text-slate-300">立即启用该规则</span>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only"
                checked={formData.enabled}
                onChange={(e) =>
                  setFormData({ ...formData, enabled: e.target.checked })
                }
              />
              <div
                className={`w-11 h-6 rounded-full transition-colors ${
                  formData.enabled ? 'bg-blue-600' : 'bg-slate-600'
                }`}
              />
              <div
                className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                  formData.enabled && 'translate-x-5'
                }`}
              />
            </label>
          </div>
        </div>
      </Modal>
    </div>
  );
};
