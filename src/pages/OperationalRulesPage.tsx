import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import { Modal } from '../components/Modal';
import { StatCard } from '../components/StatCard';
import {
  Plus,
  Settings2,
  Shield,
  Users,
  HeartHandshake,
  Gift,
  Layers,
  Pencil,
  X,
  AlertCircle,
} from 'lucide-react';
import {
  RULE_CATEGORY_LABELS,
  type OperationalRule,
  type RuleCategory,
} from '../types';

const STAFF_ROLES = [
  'super_admin',
  'executive',
  'program_manager',
  'community_manager',
  'admin_manager',
];

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  beneficiary: <Users className="w-5 h-5" />,
  permissions: <Shield className="w-5 h-5" />,
  mentorship: <HeartHandshake className="w-5 h-5" />,
  donor_impact: <Gift className="w-5 h-5" />,
  general: <Layers className="w-5 h-5" />,
};

const CATEGORY_ORDER: RuleCategory[] = [
  'beneficiary',
  'permissions',
  'mentorship',
  'donor_impact',
  'general',
];

const emptyForm = {
  rule_category: 'general' as RuleCategory,
  rule_name: '',
  rule_description: '',
  rule_value: '{}',
  is_active: true,
  priority: '5',
};

export function OperationalRulesPage() {
  const { profile } = useAuth();
  const [rules, setRules] = useState<OperationalRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingRule, setEditingRule] = useState<OperationalRule | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const isStaff = !!profile && STAFF_ROLES.includes(profile.role);

  const loadRules = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: queryError } = await supabase
        .from('operational_rules')
        .select('*')
        .order('priority', { ascending: false });
      if (queryError) throw queryError;
      setRules((data || []) as OperationalRule[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load rules');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const handleToggle = async (rule: OperationalRule) => {
    setTogglingId(rule.id);
    try {
      const { error: updateError } = await supabase
        .from('operational_rules')
        .update({ is_active: !rule.is_active })
        .eq('id', rule.id);
      if (updateError) throw updateError;
      setRules((prev) =>
        prev.map((r) =>
          r.id === rule.id ? { ...r, is_active: !r.is_active } : r,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update rule');
    } finally {
      setTogglingId(null);
    }
  };

  const handleAdd = () => {
    setEditingRule(null);
    setShowForm(true);
  };

  const handleEdit = (rule: OperationalRule) => {
    setEditingRule(rule);
    setShowForm(true);
  };

  const handleSaved = () => {
    setShowForm(false);
    setEditingRule(null);
    loadRules();
  };

  // Group rules by category
  const rulesByCategory = CATEGORY_ORDER.reduce(
    (acc, cat) => {
      acc[cat] = rules.filter((r) => r.rule_category === cat);
      return acc;
    },
    {} as Record<RuleCategory, OperationalRule[]>,
  );

  const activeCount = rules.filter((r) => r.is_active).length;

  if (loading && rules.length === 0) return <PageLoader />;
  if (error && rules.length === 0)
    return <ErrorState message={error} onRetry={loadRules} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800 flex items-center gap-2">
            <Settings2 className="w-6 h-6 text-brand-600" /> Operational Rules
          </h1>
          <p className="text-earth-500 text-sm mt-0.5">
            Configure business rules that govern platform operations
          </p>
        </div>
        {isStaff && (
          <button onClick={handleAdd} className="btn-primary">
            <Plus className="w-4 h-4" /> Add Rule
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Total Rules"
          value={rules.length}
          icon={<Settings2 className="w-5 h-5" />}
          color="brand"
        />
        <StatCard
          label="Active Rules"
          value={activeCount}
          icon={<Layers className="w-5 h-5" />}
          color="accent"
        />
        <StatCard
          label="Categories"
          value={CATEGORY_ORDER.filter((c) => rulesByCategory[c].length > 0).length}
          icon={<Shield className="w-5 h-5" />}
          color="info"
        />
      </div>

      {error && (
        <div className="p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" /> {error}
        </div>
      )}

      {rules.length === 0 && !loading ? (
        <div className="card">
          <EmptyState
            icon={<Settings2 className="w-8 h-8" />}
            title="No operational rules configured"
            message="Add rules to define beneficiary eligibility, permissions, mentorship limits, and more."
          />
        </div>
      ) : (
        <div className="space-y-6">
          {CATEGORY_ORDER.map((category) => {
            const catRules = rulesByCategory[category];
            if (catRules.length === 0) return null;
            return (
              <div key={category}>
                <div className="flex items-center gap-2 mb-3">
                  <div className="p-2 rounded-lg bg-brand-50 text-brand-600">
                    {CATEGORY_ICONS[category]}
                  </div>
                  <h2 className="text-lg font-semibold text-earth-800">
                    {RULE_CATEGORY_LABELS[category]}
                  </h2>
                  <span className="text-sm text-earth-400">
                    ({catRules.length})
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {catRules
                    .sort((a, b) => b.priority - a.priority)
                    .map((rule) => (
                      <RuleCard
                        key={rule.id}
                        rule={rule}
                        isStaff={isStaff}
                        toggling={togglingId === rule.id}
                        onToggle={() => handleToggle(rule)}
                        onEdit={() => handleEdit(rule)}
                      />
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showForm && (
        <RuleFormModal
          rule={editingRule}
          onClose={() => {
            setShowForm(false);
            setEditingRule(null);
          }}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}

function RuleCard({
  rule,
  isStaff,
  toggling,
  onToggle,
  onEdit,
}: {
  rule: OperationalRule;
  isStaff: boolean;
  toggling: boolean;
  onToggle: () => void;
  onEdit: () => void;
}) {
  const valueString = (() => {
    try {
      return JSON.stringify(rule.rule_value, null, 2);
    } catch {
      return String(rule.rule_value);
    }
  })();

  return (
    <div
      className={`card p-4 flex flex-col gap-3 ${
        !rule.is_active ? 'opacity-60' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-earth-800 truncate">
            {rule.rule_name}
          </h3>
          {rule.rule_description && (
            <p className="text-xs text-earth-500 mt-1 line-clamp-2">
              {rule.rule_description}
            </p>
          )}
        </div>
        {isStaff && (
          <button
            onClick={onEdit}
            className="p-1.5 rounded-lg hover:bg-earth-100 text-earth-400 hover:text-brand-600 transition-colors flex-shrink-0"
          >
            <Pencil className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="bg-earth-50 rounded-lg p-2.5">
        <p className="text-xs font-mono text-earth-600 break-all line-clamp-3">
          {valueString}
        </p>
      </div>

      <div className="flex items-center justify-between">
        <span className="badge bg-brand-50 text-brand-700 border-brand-200">
          Priority: {rule.priority}
        </span>
        {isStaff ? (
          <label className="flex items-center gap-2 cursor-pointer">
            <span className="text-xs text-earth-500">
              {toggling ? '...' : rule.is_active ? 'Active' : 'Inactive'}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={rule.is_active}
              disabled={toggling}
              onClick={onToggle}
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors disabled:opacity-50 ${
                rule.is_active ? 'bg-brand-600' : 'bg-earth-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  rule.is_active ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </button>
          </label>
        ) : (
          <span
            className={`badge ${
              rule.is_active
                ? 'bg-success-50 text-success-700 border-success-200'
                : 'bg-gray-100 text-gray-600 border-gray-200'
            }`}
          >
            {rule.is_active ? 'Active' : 'Inactive'}
          </span>
        )}
      </div>
    </div>
  );
}

function RuleFormModal({
  rule,
  onClose,
  onSaved,
}: {
  rule: OperationalRule | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jsonError, setJsonError] = useState<string | null>(null);

  const [form, setForm] = useState(() => {
    if (rule) {
      let valueStr = '{}';
      try {
        valueStr = JSON.stringify(rule.rule_value, null, 2);
      } catch {
        valueStr = '{}';
      }
      return {
        rule_category: rule.rule_category,
        rule_name: rule.rule_name,
        rule_description: rule.rule_description || '',
        rule_value: valueStr,
        is_active: rule.is_active,
        priority: String(rule.priority),
      };
    }
    return { ...emptyForm };
  });

  const validateJson = (value: string): boolean => {
    try {
      JSON.parse(value);
      setJsonError(null);
      return true;
    } catch {
      setJsonError('Invalid JSON format');
      return false;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    let parsedValue: Record<string, unknown>;
    try {
      parsedValue = JSON.parse(form.rule_value);
    } catch {
      setJsonError('Invalid JSON format');
      setSaving(false);
      return;
    }

    const payload = {
      rule_category: form.rule_category,
      rule_name: form.rule_name,
      rule_description: form.rule_description || null,
      rule_value: parsedValue,
      is_active: form.is_active,
      priority: parseInt(form.priority, 10) || 0,
    };

    try {
      if (rule) {
        const { error: updateError } = await supabase
          .from('operational_rules')
          .update(payload)
          .eq('id', rule.id);
        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from('operational_rules')
          .insert(payload);
        if (insertError) throw insertError;
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save rule');
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={rule ? 'Edit Rule' : 'Add Operational Rule'}
      size="lg"
    >
      {error && (
        <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Category *</label>
          <select
            value={form.rule_category}
            onChange={(e) =>
              setForm({ ...form, rule_category: e.target.value as RuleCategory })
            }
            className="input"
          >
            {Object.entries(RULE_CATEGORY_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label">Rule Name *</label>
          <input
            required
            value={form.rule_name}
            onChange={(e) => setForm({ ...form, rule_name: e.target.value })}
            className="input"
            placeholder="e.g. Minimum beneficiary age"
          />
        </div>

        <div>
          <label className="label">Description</label>
          <textarea
            value={form.rule_description}
            onChange={(e) =>
              setForm({ ...form, rule_description: e.target.value })
            }
            className="input"
            rows={2}
            placeholder="Explain what this rule controls"
          />
        </div>

        <div>
          <label className="label">Rule Value (JSON) *</label>
          <textarea
            value={form.rule_value}
            onChange={(e) => {
              setForm({ ...form, rule_value: e.target.value });
              validateJson(e.target.value);
            }}
            className={`input font-mono text-sm ${
              jsonError ? 'border-red-400' : ''
            }`}
            rows={5}
            placeholder='{"min_age": 18, "max_age": 65}'
          />
          {jsonError && (
            <p className="text-xs text-error-600 mt-1 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" /> {jsonError}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Priority</label>
            <input
              type="number"
              min="0"
              max="100"
              value={form.priority}
              onChange={(e) =>
                setForm({ ...form, priority: e.target.value })
              }
              className="input"
            />
          </div>
          <label className="flex items-end gap-2 cursor-pointer pb-2">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) =>
                setForm({ ...form, is_active: e.target.checked })
              }
              className="w-4 h-4 rounded border-earth-300 text-brand-600 focus:ring-brand-500"
            />
            <span className="text-sm text-earth-700">Active</span>
          </label>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            <X className="w-4 h-4" /> Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Saving...' : rule ? 'Update Rule' : 'Add Rule'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
