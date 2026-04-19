import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';

export interface SavedComparison {
  id: string;
  user_id: string;
  name: string;
  vendor_ids: string[];
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export function useSavedComparisons() {
  const { user } = useAuth();
  const [items, setItems] = useState<SavedComparison[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchAll = useCallback(async () => {
    if (!user) {
      setItems([]);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from('saved_comparisons')
      .select('*')
      .order('updated_at', { ascending: false });
    if (error) {
      console.error(error);
      toast.error('Failed to load saved comparisons');
    } else {
      setItems((data || []) as SavedComparison[]);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const save = async (name: string, vendorIds: string[], notes?: string) => {
    if (!user) {
      toast.error('Please sign in to save comparisons');
      return null;
    }
    if (vendorIds.length < 2) {
      toast.error('Add at least 2 vendors before saving');
      return null;
    }
    const { data, error } = await supabase
      .from('saved_comparisons')
      .insert({ user_id: user.id, name: name.trim(), vendor_ids: vendorIds, notes: notes?.trim() || null })
      .select()
      .single();
    if (error) {
      toast.error(error.message);
      return null;
    }
    toast.success(`"${name}" saved to your dashboard`);
    await fetchAll();
    return data as SavedComparison;
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from('saved_comparisons').delete().eq('id', id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Comparison deleted');
    setItems(prev => prev.filter(c => c.id !== id));
  };

  const rename = async (id: string, name: string) => {
    const { error } = await supabase
      .from('saved_comparisons')
      .update({ name: name.trim() })
      .eq('id', id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Renamed');
    await fetchAll();
  };

  return { items, loading, save, remove, rename, refresh: fetchAll };
}
