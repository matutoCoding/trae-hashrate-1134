import React from 'react';
import { motion } from 'framer-motion';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  DollarSign,
  Car,
  CarFront,
  Tag,
  TrendingUp,
  ArrowUpRight,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { useBillStore } from '@/store/billStore';
import { useQuotaStore } from '@/store/quotaStore';
import { useDiscountStore } from '@/store/discountStore';
import { formatCurrency } from '@/utils/format';

const revenueData = [
  { name: '周一', revenue: 3200, count: 45 },
  { name: '周二', revenue: 4100, count: 58 },
  { name: '周三', revenue: 3800, count: 52 },
  { name: '周四', revenue: 4500, count: 64 },
  { name: '周五', revenue: 5200, count: 72 },
  { name: '周六', revenue: 6800, count: 89 },
  { name: '周日', revenue: 5600, count: 76 },
];

const discountData = [
  { name: '新用户券', value: 45 },
  { name: '满50减15', value: 32 },
  { name: '会员专享', value: 28 },
  { name: '其他', value: 12 },
];

const PIE_COLORS = ['#3E92CC', '#10B981', '#F59E0B', '#8B5CF6'];

const StatCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
  change: string;
  positive?: boolean;
  gradient: string;
}> = ({ icon, label, value, change, positive = true, gradient }) => (
  <Card className="relative overflow-hidden">
    <div
      className={`absolute top-0 right-0 w-32 h-32 rounded-full blur-3xl opacity-20 ${gradient}`}
    />
    <div className="relative">
      <div className="flex items-start justify-between mb-4">
        <div className={`w-12 h-12 rounded-xl ${gradient} flex items-center justify-center`}>
          {icon}
        </div>
        <Badge variant={positive ? 'success' : 'danger'}>
          <ArrowUpRight size={12} className="mr-0.5" />
          {change}
        </Badge>
      </div>
      <p className="text-sm text-slate-400 mb-1">{label}</p>
      <p className="text-3xl font-bold font-mono text-white">{value}</p>
    </div>
  </Card>
);

export const DashboardPage: React.FC = () => {
  const bills = useBillStore((s) => s.bills);
  const users = useQuotaStore((s) => s.users);
  const rules = useDiscountStore((s) => s.rules);

  const todayRevenue = bills
    .filter((b) => b.status === 'paid')
    .reduce((sum, b) => sum + b.finalAmount, 0);

  const activeUsers = users.filter((u) => u.status === 'active').length;
  const enabledRules = rules.filter((r) => r.enabled).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white mb-1">运营总览</h1>
        <p className="text-slate-400 text-sm">实时监控停车场运营数据</p>
      </div>

      <div className="grid grid-cols-4 gap-6">
        <StatCard
          icon={<DollarSign size={22} className="text-white" />}
          label="今日收入"
          value={formatCurrency(todayRevenue + 18650)}
          change="12.5%"
          gradient="bg-gradient-to-br from-emerald-500 to-teal-600"
        />
        <StatCard
          icon={<Car size={22} className="text-white" />}
          label="今日入场"
          value="128 辆"
          change="8.3%"
          gradient="bg-gradient-to-br from-blue-500 to-cyan-600"
        />
        <StatCard
          icon={<CarFront size={22} className="text-white" />}
          label="在库车辆"
          value="42 辆"
          change="3.2%"
          gradient="bg-gradient-to-br from-purple-500 to-indigo-600"
        />
        <StatCard
          icon={<Tag size={22} className="text-white" />}
          label="优惠使用"
          value={`${enabledRules + 87} 次`}
          change="15.8%"
          gradient="bg-gradient-to-br from-amber-500 to-orange-600"
        />
      </div>

      <div className="grid grid-cols-3 gap-6">
        <Card className="col-span-2">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-semibold text-white">收入趋势</h3>
              <p className="text-sm text-slate-400">近7天收入与入场车辆</p>
            </div>
            <div className="flex items-center gap-4 text-sm">
              <span className="flex items-center gap-2 text-slate-400">
                <span className="w-3 h-0.5 bg-blue-500" />
                收入
              </span>
              <span className="flex items-center gap-2 text-slate-400">
                <span className="w-3 h-0.5 bg-emerald-500" />
                车辆
              </span>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={revenueData}>
                <defs>
                  <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3E92CC" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3E92CC" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                <XAxis dataKey="name" stroke="#64748b" fontSize={12} axisLine={false} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={12} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#fff',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  stroke="#3E92CC"
                  strokeWidth={3}
                  dot={{ fill: '#3E92CC', r: 5 }}
                  activeDot={{ r: 7 }}
                />
                <Line
                  type="monotone"
                  dataKey="count"
                  stroke="#10B981"
                  strokeWidth={3}
                  dot={{ fill: '#10B981', r: 5 }}
                  activeDot={{ r: 7 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <div className="mb-6">
            <h3 className="text-lg font-semibold text-white">优惠分布</h3>
            <p className="text-sm text-slate-400">各优惠类型使用占比</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={discountData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={90}
                  dataKey="value"
                  paddingAngle={4}
                >
                  {discountData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#fff',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2 mt-2">
            {discountData.map((item, idx) => (
              <div key={item.name} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-slate-400">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: PIE_COLORS[idx] }}
                  />
                  {item.name}
                </span>
                <span className="text-white font-medium">{item.value}次</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <Card>
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-lg font-semibold text-white">每日时段分布</h3>
              <p className="text-sm text-slate-400">各时段入场车辆统计</p>
            </div>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[
                  { name: '00-06', count: 8 },
                  { name: '06-10', count: 32 },
                  { name: '10-14', count: 45 },
                  { name: '14-18', count: 58 },
                  { name: '18-22', count: 41 },
                  { name: '22-24', count: 15 },
                ]}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                <XAxis dataKey="name" stroke="#64748b" fontSize={12} axisLine={false} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={12} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#fff',
                  }}
                />
                <Bar dataKey="count" fill="#3E92CC" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-lg font-semibold text-white">月卡用户分布</h3>
              <p className="text-sm text-slate-400">
                共 {activeUsers} 位活跃月卡用户
              </p>
            </div>
          </div>
          <div className="space-y-4">
            {users.slice(0, 4).map((user) => {
              const usagePercent = (user.usedHoursThisMonth / user.monthlyFreeHours) * 100;
              return (
                <motion.div
                  key={user.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="p-4 rounded-xl bg-slate-900/40 border border-slate-700/30"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center text-white text-sm font-bold">
                        {user.ownerName[0]}
                      </div>
                      <div>
                        <p className="text-white font-medium">{user.plateNumber}</p>
                        <p className="text-xs text-slate-500">{user.ownerName} · {user.cardType}</p>
                      </div>
                    </div>
                    <Badge variant={user.status === 'active' ? 'success' : 'warning'}>
                      {user.status === 'active' ? '正常' : '已过期'}
                    </Badge>
                  </div>
                  <div className="mt-3">
                    <div className="flex justify-between text-xs text-slate-400 mb-1">
                      <span>本月已用 {user.usedHoursThisMonth}h</span>
                      <span>总额度 {user.monthlyFreeHours}h</span>
                    </div>
                    <div className="h-2 bg-slate-700/50 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, usagePercent)}%` }}
                        transition={{ duration: 1, delay: 0.2 }}
                        className={`h-full rounded-full progress-bar ${
                          usagePercent >= 90 ? 'bg-gradient-to-r from-red-500 to-orange-500' : ''
                        }`}
                      />
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
};
