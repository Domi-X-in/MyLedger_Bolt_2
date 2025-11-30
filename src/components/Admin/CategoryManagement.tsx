import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Database } from '../../lib/database.types';
import toast from 'react-hot-toast';
import {
  Edit2,
  Trash2,
  Plus,
  Eye,
  EyeOff,
  Utensils,
  Car,
  Home,
  Film,
  ShoppingBag,
  Heart,
  Briefcase,
  Plane,
  Gift,
  CreditCard,
  Smartphone,
  Book,
  Coffee,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Tag,
  Package,
  Zap,
  Music
} from 'lucide-react';

type Category = Database['public']['Tables']['transaction_categories']['Row'] & {
  created_by_user?: {
    email: string;
    full_name: string | null;
  } | null;
};

type CostType = 'fixed' | 'non_fixed';

const ICON_OPTIONS = [
  { name: 'Utensils', component: Utensils },
  { name: 'Car', component: Car },
  { name: 'Home', component: Home },
  { name: 'Film', component: Film },
  { name: 'ShoppingBag', component: ShoppingBag },
  { name: 'Heart', component: Heart },
  { name: 'Briefcase', component: Briefcase },
  { name: 'Plane', component: Plane },
  { name: 'Gift', component: Gift },
  { name: 'CreditCard', component: CreditCard },
  { name: 'Smartphone', component: Smartphone },
  { name: 'Book', component: Book },
  { name: 'Coffee', component: Coffee },
  { name: 'DollarSign', component: DollarSign },
  { name: 'TrendingUp', component: TrendingUp },
  { name: 'TrendingDown', component: TrendingDown },
  { name: 'Tag', component: Tag },
  { name: 'Package', component: Package },
  { name: 'Zap', component: Zap },
  { name: 'Music', component: Music }
];

const COLOR_PRESETS = [
  '#EF4444', // Red
  '#F97316', // Orange
  '#F59E0B', // Amber
  '#10B981', // Green
  '#14B8A6', // Teal
  '#3B82F6', // Blue
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#6B7280', // Gray
];

function getIconComponent(iconName: string | null) {
  const icon = ICON_OPTIONS.find(i => i.name.toLowerCase() === iconName?.toLowerCase());
  return icon?.component || Tag;
}

export default function CategoryManagement() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    color: '#3B82F6',
    icon: 'Tag',
    is_active: true,
    cost_type: 'non_fixed' as CostType,
  });

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('transaction_categories')
        .select(`
          *,
          created_by_user:created_by(email, full_name)
        `)
        .order('is_active', { ascending: false })
        .order('name', { ascending: true });

      if (error) throw error;
      setCategories(data || []);
    } catch (error: any) {
      toast.error('Failed to load categories: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingCategory(null);
    setFormData({
      name: '',
      description: '',
      color: '#3B82F6',
      icon: 'Tag',
      is_active: true,
      cost_type: 'non_fixed',
    });
    setShowModal(true);
  };

  const handleEdit = (category: Category) => {
    setEditingCategory(category);
    setFormData({
      name: category.name,
      description: category.description || '',
      color: category.color || '#3B82F6',
      icon: category.icon || 'Tag',
      is_active: category.is_active,
      cost_type: category.cost_type || 'non_fixed',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast.error('Category name is required');
      return;
    }

    if (!/^#[0-9A-F]{6}$/i.test(formData.color)) {
      toast.error('Invalid color format. Use hex color (e.g., #3B82F6)');
      return;
    }

    try {
      if (editingCategory) {
        const { error } = await supabase
          .from('transaction_categories')
          .update({
            name: formData.name.trim(),
            description: formData.description.trim() || null,
            color: formData.color,
            icon: formData.icon,
            is_active: formData.is_active,
            updated_at: new Date().toISOString(),
            cost_type: formData.cost_type,
          })
          .eq('id', editingCategory.id);

        if (error) throw error;
        toast.success('Category updated successfully');
      } else {
        const { error } = await supabase
          .from('transaction_categories')
          .insert({
            name: formData.name.trim(),
            description: formData.description.trim() || null,
            color: formData.color,
            icon: formData.icon,
            is_active: formData.is_active,
            cost_type: formData.cost_type,
          });

        if (error) throw error;
        toast.success('Category created successfully');
      }

      setShowModal(false);
      fetchCategories();
    } catch (error: any) {
      toast.error('Failed to save category: ' + error.message);
    }
  };

  const handleToggleActive = async (category: Category) => {
    try {
      const { error } = await supabase
        .from('transaction_categories')
        .update({
          is_active: !category.is_active,
          updated_at: new Date().toISOString()
        })
        .eq('id', category.id);

      if (error) throw error;
      toast.success(`Category ${!category.is_active ? 'activated' : 'deactivated'}`);
      fetchCategories();
    } catch (error: any) {
      toast.error('Failed to update category: ' + error.message);
    }
  };

  const handleDelete = async (category: Category) => {
    const { count } = await supabase
      .from('transactions')
      .select('id', { count: 'exact', head: true })
      .eq('category_id', category.id);

    if (count && count > 0) {
      if (!confirm(`This category is used by ${count} transaction(s). Delete anyway? This will set those transactions' category to null.`)) {
        return;
      }
    } else {
      if (!confirm(`Delete category "${category.name}"? This action cannot be undone.`)) {
        return;
      }
    }

    try {
      const { error } = await supabase
        .from('transaction_categories')
        .delete()
        .eq('id', category.id);

      if (error) throw error;
      toast.success('Category deleted successfully');
      fetchCategories();
    } catch (error: any) {
      toast.error('Failed to delete category: ' + error.message);
    }
  };

  const activeCategories = categories.filter((category) => category.is_active).length;

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-3xl border border-white/10 bg-white/80 px-6 py-12 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-ledger-slate/80">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-ledger-purple border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/70 px-5 py-4 text-sm text-slate-500 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-white/5 dark:text-white/60 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-ledger-purple">Categories</p>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            {activeCategories} active · {categories.length} total
          </p>
        </div>
        <button
          onClick={handleAdd}
          className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-ledger-accent to-ledger-purple px-4 py-2 text-sm font-semibold text-white shadow-glow transition hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          Add Category
        </button>
      </div>

      <div className="rounded-3xl border border-white/10 bg-white/95 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-ledger-slate/70">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4 dark:border-white/5">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">All Categories</h3>
          <p className="text-xs uppercase tracking-[0.3em] text-slate-400 dark:text-white/40">Sorted by status</p>
        </div>
        <div className="overflow-x-auto rounded-3xl">
          <table className="min-w-full text-left text-sm text-slate-600 dark:text-white/70">
            <thead className="bg-white/70 text-xs uppercase tracking-wide text-slate-500 dark:bg-white/5 dark:text-white/50">
              <tr>
                <th className="px-6 py-3 font-semibold">Category</th>
                <th className="px-6 py-3 font-semibold">Description</th>
                <th className="px-6 py-3 font-semibold">Color</th>
                <th className="px-6 py-3 font-semibold">Cost Type</th>
                <th className="px-6 py-3 font-semibold">Status</th>
                <th className="px-6 py-3 font-semibold">Created By</th>
                <th className="px-6 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/40 dark:divide-white/10">
              {categories.map((category) => {
                const IconComponent = getIconComponent(category.icon);
                return (
                  <tr key={category.id} className="transition hover:bg-ledger-purple/5 dark:hover:bg-white/5">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div
                          className="flex h-10 w-10 items-center justify-center rounded-2xl border border-black/5 shadow-inner shadow-black/5"
                          style={{ backgroundColor: `${category.color}20` }}
                        >
                          <IconComponent className="h-5 w-5" style={{ color: category.color }} />
                        </div>
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">{category.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-500 dark:text-white/60">
                      {category.description || '—'}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <div
                          className="h-6 w-6 rounded-full border border-black/5 shadow-inner shadow-black/5"
                          style={{ backgroundColor: category.color }}
                        />
                        <span className="text-xs font-mono text-slate-500 dark:text-white/60">{category.color}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                          category.cost_type === 'fixed'
                            ? 'bg-ledger-purple/20 text-ledger-purple'
                            : 'bg-amber-100/60 text-amber-600 dark:bg-amber-500/20 dark:text-amber-200'
                        }`}
                      >
                        {category.cost_type === 'fixed' ? 'Fixed' : 'Non-Fixed'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {category.is_active ? (
                        <span className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-200">
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold text-slate-400 dark:text-white/60">
                          Inactive
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-500 dark:text-white/60">
                      {category.created_by_user?.full_name || category.created_by_user?.email || 'System'}
                    </td>
                    <td className="px-6 py-4 text-right text-sm font-medium">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleEdit(category)}
                          className="rounded-full p-2 text-ledger-purple transition hover:bg-ledger-purple/10"
                          title="Edit"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleToggleActive(category)}
                          className="rounded-full p-2 text-slate-500 transition hover:bg-slate-200/60 dark:text-white/70 dark:hover:bg-white/10"
                          title={category.is_active ? 'Deactivate' : 'Activate'}
                        >
                          {category.is_active ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                        <button
                          onClick={() => handleDelete(category)}
                          className="rounded-full p-2 text-red-500 transition hover:bg-red-500/10"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {categories.length === 0 && (
          <div className="px-6 py-8 text-center text-sm text-slate-500 dark:text-white/60">
            No categories found. Create one to get started.
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-3xl border border-white/10 bg-white/95 shadow-2xl shadow-black/40 dark:border-white/5 dark:bg-ledger-slate/90">
            <form onSubmit={handleSubmit}>
              <div className="px-6 py-6">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  {editingCategory ? 'Edit Category' : 'Add New Category'}
                </h3>

                <div className="mt-4 space-y-4">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-600 dark:text-white/70">
                      Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full rounded-2xl border border-white/30 bg-white/70 px-4 py-2 text-sm text-slate-900 shadow-inner shadow-black/5 focus:border-ledger-purple focus:outline-none focus:ring-2 focus:ring-ledger-purple/40 dark:border-white/10 dark:bg-white/10 dark:text-white"
                      placeholder="e.g., Food & Dining"
                      maxLength={50}
                      required
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-600 dark:text-white/70">
                      Description
                    </label>
                    <textarea
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      className="w-full rounded-2xl border border-white/30 bg-white/70 px-4 py-2 text-sm text-slate-900 shadow-inner shadow-black/5 focus:border-ledger-purple focus:outline-none focus:ring-2 focus:ring-ledger-purple/40 dark:border-white/10 dark:bg-white/10 dark:text-white"
                      placeholder="e.g., Groceries, restaurants, cafes"
                      rows={2}
                      maxLength={200}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-sm font-medium text-slate-600 dark:text-white/70">
                        Icon
                      </label>
                      <select
                        value={formData.icon}
                        onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
                        className="w-full rounded-2xl border border-white/30 bg-white/70 px-4 py-2 text-sm text-slate-900 shadow-inner shadow-black/5 focus:border-ledger-purple focus:outline-none focus:ring-2 focus:ring-ledger-purple/40 dark:border-white/10 dark:bg-white/10 dark:text-white"
                      >
                        {ICON_OPTIONS.map((icon) => (
                          <option key={icon.name} value={icon.name}>
                            {icon.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-slate-500 dark:text-white/60">Preview:</span>
                      {(() => {
                        const PreviewIcon = getIconComponent(formData.icon);
                        return (
                          <div
                            className="flex h-12 w-12 items-center justify-center rounded-2xl border border-black/5 shadow-inner shadow-black/5"
                            style={{ backgroundColor: `${formData.color}20` }}
                          >
                            <PreviewIcon className="h-5 w-5" style={{ color: formData.color }} />
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-600 dark:text-white/70">
                      Color
                    </label>
                    <div className="mb-3 flex flex-wrap gap-2">
                      {COLOR_PRESETS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => setFormData({ ...formData, color })}
                          className={`h-9 w-9 rounded-2xl border-2 transition ${
                            formData.color === color ? 'border-ledger-purple' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                    <input
                      type="text"
                      value={formData.color}
                      onChange={(e) => setFormData({ ...formData, color: e.target.value.toUpperCase() })}
                      className="w-full rounded-2xl border border-white/30 bg-white/70 px-4 py-2 font-mono text-sm text-slate-900 shadow-inner shadow-black/5 focus:border-ledger-purple focus:outline-none focus:ring-2 focus:ring-ledger-purple/40 dark:border-white/10 dark:bg-white/10 dark:text-white"
                      placeholder="#3B82F6"
                      pattern="^#[0-9A-Fa-f]{6}$"
                    />
                  </div>

                  <div>
                    <span className="mb-2 block text-sm font-medium text-slate-600 dark:text-white/70">
                      Cost Type
                    </span>
                    <div className="flex flex-wrap gap-3">
                      {[
                        { label: 'Fixed', value: 'fixed' as CostType, helper: 'Recurring, predictable spend' },
                        { label: 'Non-Fixed', value: 'non_fixed' as CostType, helper: 'Variable or ad-hoc spend' },
                      ].map((option) => (
                        <label
                          key={option.value}
                          className={`flex flex-1 cursor-pointer flex-col rounded-2xl border px-4 py-3 text-sm shadow-inner shadow-black/5 transition ${
                            formData.cost_type === option.value
                              ? 'border-ledger-purple bg-ledger-purple/10 text-ledger-purple'
                              : 'border-white/30 bg-white/50 dark:border-white/10 dark:bg-white/5'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="radio"
                              name="cost_type"
                              value={option.value}
                              checked={formData.cost_type === option.value}
                              onChange={() => setFormData({ ...formData, cost_type: option.value })}
                              className="text-ledger-purple focus:ring-ledger-purple"
                            />
                            <span className="font-semibold text-slate-900 dark:text-white">{option.label}</span>
                          </span>
                          <span className="mt-1 text-xs text-slate-500 dark:text-white/60">{option.helper}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 rounded-2xl border border-white/20 bg-white/60 px-4 py-3 text-sm text-slate-600 shadow-inner shadow-black/5 dark:border-white/10 dark:bg-white/5 dark:text-white/70">
                    <input
                      type="checkbox"
                      id="is_active"
                      checked={formData.is_active}
                      onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                      className="h-4 w-4 rounded border-white/40 text-ledger-purple focus:ring-ledger-purple"
                    />
                    <label htmlFor="is_active" className="cursor-pointer">
                      Active
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-white/10 px-6 py-4 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-2xl px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-white dark:hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-2xl bg-gradient-to-r from-ledger-accent to-ledger-purple px-6 py-2 text-sm font-semibold text-white shadow-glow transition hover:opacity-90"
                >
                  {editingCategory ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
