import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Percent,
  Calculator,
  FileText,
  Clock,
  CarFront,
  Receipt,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

interface NavItem {
  path: string;
  icon: React.ReactNode;
  label: string;
  group?: string;
}

const navItems: NavItem[] = [
  {
    path: '/dashboard',
    icon: <LayoutDashboard size={20} />,
    label: '总览仪表盘',
    group: '概览',
  },
  {
    path: '/discount/config',
    icon: <Percent size={20} />,
    label: '优惠配置中心',
    group: '优惠计算',
  },
  {
    path: '/discount/simulator',
    icon: <Calculator size={20} />,
    label: '优惠模拟器',
    group: '优惠计算',
  },
  {
    path: '/bills',
    icon: <FileText size={20} />,
    label: '账单管理',
    group: '账单生成',
  },
  {
    path: '/quota/manage',
    icon: <Clock size={20} />,
    label: '额度管理中心',
    group: '额度管控',
  },
  {
    path: '/quota/release',
    icon: <CarFront size={20} />,
    label: '车辆放行台',
    group: '额度管控',
  },
  {
    path: '/consumption',
    icon: <Receipt size={20} />,
    label: '消费明细',
    group: '消费明细',
  },
];

export const Sidebar: React.FC = () => {
  const location = useLocation();
  const groups = Array.from(new Set(navItems.map((item) => item.group)));

  return (
    <aside className="w-64 h-screen bg-slate-900/80 backdrop-blur-xl border-r border-slate-700/50 flex flex-col fixed left-0 top-0 z-40">
      <div className="p-6 border-b border-slate-700/50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-blue-500/30">
            <CarFront size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white tracking-tight">
              智慧停车
            </h1>
            <p className="text-xs text-slate-500">运营管理系统</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-6">
        {groups.map((group) => (
          <div key={group}>
            <p className="px-3 mb-2 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {group}
            </p>
            <div className="space-y-1">
              {navItems
                .filter((item) => item.group === group)
                .map((item) => {
                  const isActive = location.pathname === item.path;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      className={cn(
                        'relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
                        isActive
                          ? 'text-white'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                      )}
                    >
                      {isActive && (
                        <motion.div
                          layoutId="activeNav"
                          className="absolute inset-0 bg-gradient-to-r from-blue-600 to-blue-500 rounded-lg shadow-lg shadow-blue-600/30"
                          transition={{
                            type: 'spring',
                            stiffness: 500,
                            damping: 30,
                          }}
                        />
                      )}
                      <span className="relative z-10">{item.icon}</span>
                      <span className="relative z-10">{item.label}</span>
                    </NavLink>
                  );
                })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-slate-700/50">
        <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-slate-800/50">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white font-bold text-sm">
            管
          </div>
          <div>
            <p className="text-sm font-medium text-white">管理员</p>
            <p className="text-xs text-slate-500">admin@parking.com</p>
          </div>
        </div>
      </div>
    </aside>
  );
};
