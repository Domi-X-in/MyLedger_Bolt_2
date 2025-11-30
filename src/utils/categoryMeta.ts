import { supabase } from '../lib/supabase';

export interface CategoryMeta {
  id: string;
  name: string;
  cost_type: 'fixed' | 'non_fixed';
}

export async function fetchCategoryMetadata(categoryIds: string[]) {
  if (!categoryIds.length) {
    return {};
  }

  const { data, error } = await supabase
    .from('transaction_categories')
    .select('id, name, cost_type')
    .in('id', categoryIds);

  if (error) throw error;

  const rows = (data || []) as any[];

  return rows.reduce<Record<string, CategoryMeta>>((acc, item) => {
    if (item?.id) {
      acc[item.id] = {
        id: item.id,
        name: item.name || 'Uncategorized',
        cost_type: (item.cost_type as 'fixed' | 'non_fixed') || 'non_fixed',
      };
    }
    return acc;
  }, {});
}
