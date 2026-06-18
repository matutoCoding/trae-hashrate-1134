import { create } from 'zustand';
import { ConsumptionRecord } from '@/types';
import { mockConsumption } from '@/data/consumption';
import { generateId } from '@/utils/format';

interface ConsumptionStore {
  records: ConsumptionRecord[];
  addRecord: (
    record: Omit<ConsumptionRecord, 'id' | 'createdAt'>
  ) => void;
  addRecords: (
    records: Omit<ConsumptionRecord, 'id' | 'createdAt'>[]
  ) => void;
}

export const useConsumptionStore = create<ConsumptionStore>((set) => ({
  records: mockConsumption,
  addRecord: (record) =>
    set((state) => ({
      records: [
        {
          ...record,
          id: generateId(),
          createdAt: new Date().toISOString(),
        },
        ...state.records,
      ],
    })),
  addRecords: (records) =>
    set((state) => ({
      records: [
        ...records.map((r) => ({
          ...r,
          id: generateId(),
          createdAt: new Date().toISOString(),
        })),
        ...state.records,
      ],
    })),
}));
