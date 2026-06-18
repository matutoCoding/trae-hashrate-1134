import { create } from 'zustand';
import { DiscountRule } from '@/types';
import { mockDiscountRules } from '@/data/discounts';
import { generateId } from '@/utils/format';

interface DiscountStore {
  rules: DiscountRule[];
  addRule: (rule: Omit<DiscountRule, 'id' | 'createdAt'>) => void;
  updateRule: (id: string, updates: Partial<DiscountRule>) => void;
  deleteRule: (id: string) => void;
  toggleRule: (id: string) => void;
  reorderRules: (rules: DiscountRule[]) => void;
}

export const useDiscountStore = create<DiscountStore>((set) => ({
  rules: mockDiscountRules,
  addRule: (rule) =>
    set((state) => ({
      rules: [
        ...state.rules,
        {
          ...rule,
          id: generateId(),
          createdAt: new Date().toISOString().split('T')[0],
        },
      ],
    })),
  updateRule: (id, updates) =>
    set((state) => ({
      rules: state.rules.map((r) =>
        r.id === id ? { ...r, ...updates } : r
      ),
    })),
  deleteRule: (id) =>
    set((state) => ({
      rules: state.rules.filter((r) => r.id !== id),
    })),
  toggleRule: (id) =>
    set((state) => ({
      rules: state.rules.map((r) =>
        r.id === id ? { ...r, enabled: !r.enabled } : r
      ),
    })),
  reorderRules: (rules) =>
    set(() => ({
      rules: rules.map((r, index) => ({ ...r, order: index + 1 })),
    })),
}));
