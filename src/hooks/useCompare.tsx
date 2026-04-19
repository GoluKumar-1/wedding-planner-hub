import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { toast } from 'sonner';

export interface CompareVendor {
  id: string;
  business_name: string;
  slug: string;
  cover_image_url: string | null;
  logo_url: string | null;
  rating: number;
  review_count: number;
  min_price: number | null;
  max_price: number | null;
  is_verified: boolean;
  category?: { name: string } | null;
  city?: { name: string } | null;
}

interface CompareContextType {
  items: CompareVendor[];
  add: (vendor: CompareVendor) => void;
  remove: (id: string) => void;
  clear: () => void;
  has: (id: string) => boolean;
  max: number;
}

const MAX_COMPARE = 4;
const STORAGE_KEY = 'vendor-compare-list';

const CompareContext = createContext<CompareContextType | undefined>(undefined);

export function CompareProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CompareVendor[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setItems(JSON.parse(raw));
    } catch (e) {
      console.error('Failed to load compare list', e);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  const add = useCallback((vendor: CompareVendor) => {
    setItems(prev => {
      if (prev.some(v => v.id === vendor.id)) return prev;
      if (prev.length >= MAX_COMPARE) {
        toast.error(`You can compare up to ${MAX_COMPARE} vendors at a time`);
        return prev;
      }
      toast.success(`${vendor.business_name} added to comparison`);
      return [...prev, vendor];
    });
  }, []);

  const remove = useCallback((id: string) => {
    setItems(prev => prev.filter(v => v.id !== id));
  }, []);

  const clear = useCallback(() => setItems([]), []);
  const has = useCallback((id: string) => items.some(v => v.id === id), [items]);

  return (
    <CompareContext.Provider value={{ items, add, remove, clear, has, max: MAX_COMPARE }}>
      {children}
    </CompareContext.Provider>
  );
}

export function useCompare() {
  const ctx = useContext(CompareContext);
  if (!ctx) throw new Error('useCompare must be used inside CompareProvider');
  return ctx;
}
