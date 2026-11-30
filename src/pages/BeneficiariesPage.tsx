import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { StatusBadge, PriorityBadge } from '../components/Badges';
import { ErrorState, EmptyState } from '../components/Loading';
import {
  Plus, Search, Users, MapPin, Phone, Calendar, FileText, ChevronRight,
  Home, ClipboardList, Upload, Edit3, Save, Activity, GraduationCap,
  AlertCircle, X, Paperclip, Trash2,
} from 'lucide-react';
import { FileAttachments } from '../components/FileAttachments';
import type {
  Beneficiary, Household, Assessment, DocumentRecord, Enrollment,
  Program, PriorityLevel, BeneficiaryStatus,
} from '../types';
import { canRecruitStudents, canVetAndEvaluate, isAdmin, canDelete, canUpdate } from '../lib/permissions';
import { logAction } from '../lib/audit';

const KENYAN_COUNTIES = [
  'Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Eldoret', 'Kiambu', 'Machakos', 'Kakamega',
  'Bungoma', 'Meru', 'Nyeri', 'Kilifi', 'Other',
];

const ASSESSMENT_TYPES = [
  'Vulnerability Assessment', 'Needs Assessment', 'Social Assessment',
  'Health Assessment', 'Education Assessment', 'Economic Assessment',
];

const DOCUMENT_TYPES = [
  'National ID', 'Birth Certificate', 'School Certificate', 'Medical Record',
  'Consent Form', 'Income Proof', 'Photo', 'Other',
];

type DetailTab = 'overview' | 'household' | 'assessments' | 'documents' | 'enrollments' | 'case' | 'files';

export function BeneficiariesPage() {
  const { profile } = useAuth();
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [countyFilter, setCountyFilter] = useState<string>('all');
  const [showForm, setShowForm] = useState(false);
  const [selectedBeneficiary, setSelectedBeneficiary] = useState<Beneficiary | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Beneficiary | null>(null);
  const canDeleteBeneficiary = canDelete(profile, 'beneficiaries');

  const loadBeneficiaries = useCallback(async () => {
    setLoading(true);
    setError(null);
    let query = supabase.from('beneficiaries').select('*').order('created_at', { ascending: false });

    if (statusFilter !== 'all') query = query.eq('status', statusFilter);
    if (countyFilter !== 'all') query = query.eq('county', countyFilter);
    if (search.trim()) {
      query = query.or(`first_name.ilike.%${search}%,last_name.ilike.%${search}%,phone.ilike.%${search}%`);
    }

    const { data, error } = await query;
    if (error) {
      setError(error.message);
    } else {
      setBeneficiaries((data || []) as Beneficiary[]);
    }
    setLoading(false);
  }, [search, statusFilter, countyFilter]);

  useEffect(() => {
    loadBeneficiaries();
  }, [loadBeneficiaries]);

  const handleRowClick = (b: Beneficiary) => {
    setSelectedBeneficiary(b);
    setShowDetail(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget || !profile) return;
    const { error: delErr } = await supabase.from('beneficiaries').delete().eq('id', deleteTarget.id);
    if (delErr) {
      setError(delErr.message);
    } else {
      await logAction({ userId: profile.id, action: 'delete', entityType: 'beneficiaries', entityId: deleteTarget.id, details: { name: `${deleteTarget.first_name} ${deleteTarget.last_name}` } });
      loadBeneficiaries();
    }
    setDeleteTarget(null);
  };

  const columns = [
    {
      key: 'name',
      label: 'Name',
      sortable: true,
      sortValue: (b: Beneficiary) => `${b.first_name} ${b.last_name}`,
      render: (b: Beneficiary) => (
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-sm font-bold">
            {b.first_name.charAt(0)}{b.last_name.charAt(0)}
          </div>
          <div>
            <p className="font-medium text-earth-800">{b.first_name} {b.last_name}</p>
            <p className="text-xs text-earth-500">{b.phone || 'No phone'}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'county',
      label: 'Location',
      sortable: true,
      sortValue: (b: Beneficiary) => b.county || '',
      render: (b: Beneficiary) => (
        <div className="flex items-center gap-1.5 text-earth-600">
          <MapPin className="w-3.5 h-3.5 text-earth-400" />
          {b.county || '—'}
        </div>
      ),
    },
    {
      key: 'vulnerability',
      label: 'Vulnerability',
      render: (b: Beneficiary) => <PriorityBadge level={b.vulnerability_level} />,
    },
    {
      key: 'status',
      label: 'Status',
      render: (b: Beneficiary) => <StatusBadge status={b.status} />,
    },
    {
      key: 'action',
      label: '',
      render: () => <ChevronRight className="w-4 h-4 text-earth-400" />,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Beneficiaries</h1>
          <p className="text-earth-500 text-sm mt-0.5">{beneficiaries.length} registered beneficiaries</p>
        </div>
        {canRecruitStudents(profile) && (
          <button onClick={() => setShowForm(true)} className="btn-primary">
            <Plus className="w-4 h-4" /> Add Beneficiary
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
          <input
            type="text"
            placeholder="Search by name or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-10"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input md:w-40">
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="graduated">Graduated</option>
          <option value="withdrawn">Withdrawn</option>
        </select>
        <select value={countyFilter} onChange={(e) => setCountyFilter(e.target.value)} className="input md:w-40">
          <option value="all">All Counties</option>
          {KENYAN_COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadBeneficiaries} />
      ) : beneficiaries.length === 0 && !loading ? (
        <div className="card">
          <EmptyState
            icon={<Users className="w-8 h-8" />}
            title="No beneficiaries found"
            message="Try adjusting your filters or add a new beneficiary to get started."
          />
        </div>
      ) : (
        <DataTable
          data={beneficiaries}
          columns={columns}
          onRowClick={handleRowClick}
          loading={loading}
          emptyMessage="No beneficiaries match your filters"
        />
      )}

      {showForm && (
        <BeneficiaryFormModal
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); loadBeneficiaries(); }}
          registeredBy={profile?.id}
        />
      )}

      {showDetail && selectedBeneficiary && (
        <BeneficiaryDetailModal
          beneficiary={selectedBeneficiary}
          onClose={() => { setShowDetail(false); setSelectedBeneficiary(null); }}
          onChanged={() => loadBeneficiaries()}
          canEdit={canRecruitStudents(profile) || canVetAndEvaluate(profile) || isAdmin(profile)}
          canDelete={canDeleteBeneficiary}
          onDelete={(b) => { setShowDetail(false); setSelectedBeneficiary(null); setDeleteTarget(b); }}
        />
      )}

      {deleteTarget && (
        <Modal open onClose={() => setDeleteTarget(null)} title="Confirm Delete" size="sm">
          <p className="text-earth-600">Are you sure you want to delete <span className="font-semibold text-earth-800">{deleteTarget.first_name} {deleteTarget.last_name}</span>? This action cannot be undone.</p>
          <div className="flex justify-end gap-3 mt-6">
            <button onClick={() => setDeleteTarget(null)} className="btn-secondary">Cancel</button>
            <button onClick={handleDelete} className="btn-danger">Delete</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Registration form
// ---------------------------------------------------------------------------

function BeneficiaryFormModal({ onClose, onSaved, registeredBy }: { onClose: () => void; onSaved: () => void; registeredBy?: string }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    first_name: '', last_name: '', date_of_birth: '', gender: '', national_id: '',
    phone: '', email: '', location: '', county: '', sub_county: '', ward: '',
    vulnerability_level: 'medium' as PriorityLevel, education_level: '', occupation: '', notes: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const { error } = await supabase.from('beneficiaries').insert({
      ...form,
      date_of_birth: form.date_of_birth || null,
      gender: form.gender || null,
      national_id: form.national_id || null,
      phone: form.phone || null,
      email: form.email || null,
      location: form.location || null,
      county: form.county || null,
      sub_county: form.sub_county || null,
      ward: form.ward || null,
      education_level: form.education_level || null,
      occupation: form.occupation || null,
      notes: form.notes || null,
      registered_by: registeredBy || null,
    });

    if (error) {
      setError(error.message);
      setSaving(false);
    } else {
      onSaved();
    }
  };

  return (
    <Modal open onClose={onClose} title="Register New Beneficiary" size="lg">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">First Name *</label>
            <input required value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Last Name *</label>
            <input required value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} className="input" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Date of Birth</label>
            <input type="date" value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Gender</label>
            <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="input">
              <option value="">Select</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">National ID</label>
            <input value={form.national_id} onChange={(e) => setForm({ ...form, national_id: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Phone</label>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input" placeholder="+254..." />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Email</label>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Vulnerability Level</label>
            <select value={form.vulnerability_level} onChange={(e) => setForm({ ...form, vulnerability_level: e.target.value as PriorityLevel })} className="input">
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">County</label>
            <select value={form.county} onChange={(e) => setForm({ ...form, county: e.target.value })} className="input">
              <option value="">Select</option>
              {KENYAN_COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Sub-County</label>
            <input value={form.sub_county} onChange={(e) => setForm({ ...form, sub_county: e.target.value })} className="input" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Ward</label>
            <input value={form.ward} onChange={(e) => setForm({ ...form, ward: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Location</label>
            <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="input" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Education Level</label>
            <input value={form.education_level} onChange={(e) => setForm({ ...form, education_level: e.target.value })} className="input" placeholder="e.g. Secondary" />
          </div>
          <div>
            <label className="label">Occupation</label>
            <input value={form.occupation} onChange={(e) => setForm({ ...form, occupation: e.target.value })} className="input" />
          </div>
        </div>
        <div>
          <label className="label">Notes</label>
          <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input" rows={2} />
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Register Beneficiary'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Detail modal with tabs
// ---------------------------------------------------------------------------

function BeneficiaryDetailModal({
  beneficiary, onClose, onChanged, canEdit, canDelete, onDelete,
}: {
  beneficiary: Beneficiary;
  onClose: () => void;
  onChanged: () => void;
  canEdit: boolean;
  canDelete: boolean;
  onDelete: (b: Beneficiary) => void;
}) {
  const [tab, setTab] = useState<DetailTab>('overview');
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [household, setHousehold] = useState<Household | null>(null);
  const [enrollments, setEnrollments] = useState<(Enrollment & { program?: Program })[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDetail = useCallback(async () => {
    const [assessRes, docRes, householdRes, enrollRes] = await Promise.all([
      supabase.from('assessments').select('*').eq('beneficiary_id', beneficiary.id).order('assessment_date', { ascending: false }),
      supabase.from('documents').select('*').eq('beneficiary_id', beneficiary.id).order('created_at', { ascending: false }),
      beneficiary.household_id
        ? supabase.from('households').select('*').eq('id', beneficiary.household_id).maybeSingle()
        : Promise.resolve({ data: null }),
      supabase.from('enrollments').select('*, program:programs(*)').eq('beneficiary_id', beneficiary.id).order('enrollment_date', { ascending: false }),
    ]);
    setAssessments((assessRes.data || []) as Assessment[]);
    setDocuments((docRes.data || []) as DocumentRecord[]);
    setHousehold(householdRes.data as Household | null);
    setEnrollments((enrollRes.data || []) as (Enrollment & { program?: Program })[]);
    setLoading(false);
  }, [beneficiary.id, beneficiary.household_id]);

  useEffect(() => { loadDetail(); }, [loadDetail]);

  const tabs: { key: DetailTab; label: string; icon: typeof Users }[] = [
    { key: 'overview', label: 'Overview', icon: Users },
    { key: 'household', label: 'Household', icon: Home },
    { key: 'assessments', label: 'Assessments', icon: ClipboardList },
    { key: 'documents', label: 'Documents', icon: FileText },
    { key: 'enrollments', label: 'Enrollments', icon: GraduationCap },
    { key: 'case', label: 'Case Notes', icon: Activity },
    { key: 'files', label: 'Files', icon: Paperclip },
  ];

  return (
    <Modal open onClose={onClose} title="Beneficiary Details" size="xl">
      {loading ? (
        <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600" /></div>
      ) : (
        <div className="space-y-5">
          {/* Header */}
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-xl font-bold">
              {beneficiary.first_name.charAt(0)}{beneficiary.last_name.charAt(0)}
            </div>
            <div className="flex-1">
              <h3 className="text-xl font-bold text-earth-800">{beneficiary.first_name} {beneficiary.last_name}</h3>
              <div className="flex items-center gap-2 mt-1">
                <StatusBadge status={beneficiary.status} />
                <PriorityBadge level={beneficiary.vulnerability_level} />
              </div>
            </div>
            <div className="flex items-center gap-2">
              {canEdit && <StatusChangeControl beneficiary={beneficiary} onChanged={onChanged} />}
              {canDelete && (
                <button onClick={() => onDelete(beneficiary)} className="p-2 rounded-lg hover:bg-error-50 transition-colors" title="Delete beneficiary">
                  <Trash2 className="w-4 h-4 text-error-500" />
                </button>
              )}
            </div>
          </div>

          {/* Tabs */}
          <div className="flex flex-wrap gap-1 border-b border-earth-200">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium border-b-2 transition-colors ${
                    active ? 'border-brand-500 text-brand-700' : 'border-transparent text-earth-500 hover:text-earth-700'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Tab content */}
          {tab === 'overview' && (
            <OverviewTab beneficiary={beneficiary} enrollments={enrollments} assessments={assessments} documents={documents} />
          )}
          {tab === 'household' && (
            <HouseholdTab beneficiary={beneficiary} household={household} canEdit={canEdit} onChanged={onChanged} />
          )}
          {tab === 'assessments' && (
            <AssessmentsTab beneficiaryId={beneficiary.id} assessments={assessments} onChanged={loadDetail} canEdit={canEdit} />
          )}
          {tab === 'documents' && (
            <DocumentsTab beneficiaryId={beneficiary.id} documents={documents} onChanged={loadDetail} canEdit={canEdit} />
          )}
          {tab === 'enrollments' && (
            <EnrollmentsTab enrollments={enrollments} />
          )}
          {tab === 'case' && (
            <CaseNotesTab beneficiary={beneficiary} canEdit={canEdit} onChanged={onChanged} />
          )}
          {tab === 'files' && (
            <FileAttachments entityType="beneficiary" entityId={beneficiary.id} />
          )}
        </div>
      )}
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Status change control (case management)
// ---------------------------------------------------------------------------

function StatusChangeControl({ beneficiary, onChanged }: { beneficiary: Beneficiary; onChanged: () => void }) {
  const [status, setStatus] = useState<BeneficiaryStatus>(beneficiary.status);
  const [saving, setSaving] = useState(false);

  const handleChange = async (newStatus: BeneficiaryStatus) => {
    if (newStatus === status) return;
    setSaving(true);
    const { error } = await supabase.from('beneficiaries').update({ status: newStatus }).eq('id', beneficiary.id);
    if (!error) {
      setStatus(newStatus);
      onChanged();
    }
    setSaving(false);
  };

  return (
    <div className="flex items-center gap-2">
      <select
        value={status}
        disabled={saving}
        onChange={(e) => handleChange(e.target.value as BeneficiaryStatus)}
        className="input w-auto py-1.5 text-sm"
      >
        <option value="active">Active</option>
        <option value="inactive">Inactive</option>
        <option value="graduated">Graduated</option>
        <option value="withdrawn">Withdrawn</option>
      </select>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Overview tab
// ---------------------------------------------------------------------------

function OverviewTab({
  beneficiary, enrollments, assessments, documents,
}: {
  beneficiary: Beneficiary;
  enrollments: (Enrollment & { program?: Program })[];
  assessments: Assessment[];
  documents: DocumentRecord[];
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <InfoItem icon={<Calendar className="w-4 h-4" />} label="Date of Birth" value={beneficiary.date_of_birth || '—'} />
        <InfoItem icon={<Users className="w-4 h-4" />} label="Gender" value={beneficiary.gender ? beneficiary.gender.charAt(0).toUpperCase() + beneficiary.gender.slice(1) : '—'} />
        <InfoItem icon={<Phone className="w-4 h-4" />} label="Phone" value={beneficiary.phone || '—'} />
        <InfoItem icon={<MapPin className="w-4 h-4" />} label="Location" value={`${beneficiary.county || '—'}${beneficiary.sub_county ? ', ' + beneficiary.sub_county : ''}`} />
        <InfoItem icon={<FileText className="w-4 h-4" />} label="National ID" value={beneficiary.national_id || '—'} />
        <InfoItem icon={<Users className="w-4 h-4" />} label="Education" value={beneficiary.education_level || '—'} />
        <InfoItem icon={<Activity className="w-4 h-4" />} label="Occupation" value={beneficiary.occupation || '—'} />
        <InfoItem icon={<MapPin className="w-4 h-4" />} label="Ward" value={beneficiary.ward || '—'} />
        <InfoItem icon={<Calendar className="w-4 h-4" />} label="Registered" value={beneficiary.created_at?.slice(0, 10) || '—'} />
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="p-3 bg-brand-50 rounded-lg text-center">
          <p className="text-2xl font-bold text-brand-700">{enrollments.length}</p>
          <p className="text-xs text-earth-500">Program Enrollments</p>
        </div>
        <div className="p-3 bg-info-50 rounded-lg text-center">
          <p className="text-2xl font-bold text-info-700">{assessments.length}</p>
          <p className="text-xs text-earth-500">Assessments</p>
        </div>
        <div className="p-3 bg-accent-50 rounded-lg text-center">
          <p className="text-2xl font-bold text-accent-700">{documents.length}</p>
          <p className="text-xs text-earth-500">Documents</p>
        </div>
      </div>

      {beneficiary.notes && (
        <div className="p-4 bg-earth-50 rounded-lg">
          <p className="text-xs font-semibold text-earth-500 mb-1">Registration Notes</p>
          <p className="text-sm text-earth-700">{beneficiary.notes}</p>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Household tab
// ---------------------------------------------------------------------------

function HouseholdTab({
  beneficiary, household, canEdit, onChanged,
}: {
  beneficiary: Beneficiary;
  household: Household | null;
  canEdit: boolean;
  onChanged: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    household_name: household?.household_name || `${beneficiary.last_name} Household`,
    address: household?.address || '',
    county: household?.county || beneficiary.county || '',
    sub_county: household?.sub_county || beneficiary.sub_county || '',
    ward: household?.ward || beneficiary.ward || '',
    income_level: household?.income_level || '',
    family_size: household?.family_size || 1,
    notes: household?.notes || '',
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      if (household) {
        const { error } = await supabase.from('households').update(form).eq('id', household.id);
        if (error) throw error;
      } else {
        const { data: newHousehold, error } = await supabase.from('households').insert({
          ...form,
          head_of_household_id: beneficiary.profile_id || null,
        }).select().single();
        if (error) throw error;
        await supabase.from('beneficiaries').update({ household_id: newHousehold.id }).eq('id', beneficiary.id);
      }
      setEditing(false);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save household');
    } finally {
      setSaving(false);
    }
  };

  if (!household && !editing) {
    return (
      <div className="text-center py-8">
        <Home className="w-10 h-10 text-earth-300 mx-auto mb-3" />
        <p className="text-earth-500 mb-4">No household profile created yet.</p>
        {canEdit && (
          <button onClick={() => setEditing(true)} className="btn-primary">
            <Plus className="w-4 h-4" /> Create Household Profile
          </button>
        )}
      </div>
    );
  }

  if (editing) {
    return (
    <form onSubmit={handleSave} className="space-y-4">
      {error && <div className="p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Household Name *</label>
          <input required value={form.household_name} onChange={(e) => setForm({ ...form, household_name: e.target.value })} className="input" />
        </div>
        <div>
          <label className="label">Family Size</label>
          <input type="number" min={1} value={form.family_size} onChange={(e) => setForm({ ...form, family_size: parseInt(e.target.value) || 1 })} className="input" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">County</label>
          <select value={form.county} onChange={(e) => setForm({ ...form, county: e.target.value })} className="input">
            <option value="">Select</option>
            {KENYAN_COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Sub-County</label>
          <input value={form.sub_county} onChange={(e) => setForm({ ...form, sub_county: e.target.value })} className="input" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Ward</label>
          <input value={form.ward} onChange={(e) => setForm({ ...form, ward: e.target.value })} className="input" />
        </div>
        <div>
          <label className="label">Income Level</label>
          <select value={form.income_level} onChange={(e) => setForm({ ...form, income_level: e.target.value })} className="input">
            <option value="">Select</option>
            <option value="very_low">Very Low</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </div>
      </div>
      <div>
        <label className="label">Address</label>
        <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="input" />
      </div>
      <div>
        <label className="label">Notes</label>
        <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input" rows={2} />
      </div>
      <div className="flex justify-end gap-3">
        <button type="button" onClick={() => setEditing(false)} className="btn-secondary">Cancel</button>
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? 'Saving...' : 'Save Household'}
        </button>
      </div>
    </form>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="font-semibold text-earth-800">Household Profile</h4>
        {canEdit && (
          <button onClick={() => setEditing(true)} className="btn-secondary text-sm py-1.5 px-3">
            <Edit3 className="w-3.5 h-3.5" /> Edit
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <InfoItem icon={<Home className="w-4 h-4" />} label="Household Name" value={household?.household_name || '—'} />
        <InfoItem icon={<Users className="w-4 h-4" />} label="Family Size" value={String(household?.family_size || '—')} />
        <InfoItem icon={<Activity className="w-4 h-4" />} label="Income Level" value={household?.income_level ? household.income_level.replace(/_/g, ' ') : '—'} />
        <InfoItem icon={<MapPin className="w-4 h-4" />} label="County" value={household?.county || '—'} />
        <InfoItem icon={<MapPin className="w-4 h-4" />} label="Sub-County" value={household?.sub_county || '—'} />
        <InfoItem icon={<MapPin className="w-4 h-4" />} label="Ward" value={household?.ward || '—'} />
        <InfoItem icon={<FileText className="w-4 h-4" />} label="Address" value={household?.address || '—'} />
      </div>
      {household?.notes && (
        <div className="p-4 bg-earth-50 rounded-lg">
          <p className="text-xs font-semibold text-earth-500 mb-1">Household Notes</p>
          <p className="text-sm text-earth-700">{household.notes}</p>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Assessments tab
// ---------------------------------------------------------------------------

function AssessmentsTab({
  beneficiaryId, assessments, onChanged, canEdit,
}: {
  beneficiaryId: string;
  assessments: Assessment[];
  onChanged: () => void;
  canEdit: boolean;
}) {
  const [showForm, setShowForm] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="font-semibold text-earth-800">Vulnerability Assessments ({assessments.length})</h4>
        {canEdit && (
          <button onClick={() => setShowForm(true)} className="btn-primary text-sm py-1.5 px-3">
            <Plus className="w-3.5 h-3.5" /> Add Assessment
          </button>
        )}
      </div>

      {assessments.length === 0 ? (
        <div className="text-center py-6">
          <ClipboardList className="w-10 h-10 text-earth-300 mx-auto mb-2" />
          <p className="text-earth-500 text-sm">No assessments recorded yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {assessments.map((a) => (
            <div key={a.id} className="card p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-earth-800">{a.assessment_type}</span>
                  {a.vulnerability_level && <PriorityBadge level={a.vulnerability_level} />}
                </div>
                <span className="text-xs text-earth-500">{a.assessment_date}</span>
              </div>
              {a.score !== null && (
                <p className="text-sm text-earth-600 mt-1">Score: <span className="font-medium">{a.score}</span></p>
              )}
              {a.findings && <p className="text-sm text-earth-500 mt-1">{a.findings}</p>}
              {a.recommendations && (
                <p className="text-sm text-earth-600 mt-1"><span className="text-earth-400">Recommendations:</span> {a.recommendations}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <AssessmentFormModal
          beneficiaryId={beneficiaryId}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); onChanged(); }}
        />
      )}
    </div>
  );
}

function AssessmentFormModal({ beneficiaryId, onClose, onSaved }: { beneficiaryId: string; onClose: () => void; onSaved: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    assessment_type: ASSESSMENT_TYPES[0],
    assessment_date: new Date().toISOString().slice(0, 10),
    score: '',
    vulnerability_level: 'medium' as PriorityLevel | '',
    findings: '',
    recommendations: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const { error } = await supabase.from('assessments').insert({
      beneficiary_id: beneficiaryId,
      assessment_type: form.assessment_type,
      assessment_date: form.assessment_date,
      score: form.score ? parseFloat(form.score) : null,
      vulnerability_level: form.vulnerability_level || null,
      findings: form.findings || null,
      recommendations: form.recommendations || null,
    });

    if (error) {
      setError(error.message);
      setSaving(false);
    } else {
      onSaved();
    }
  };

  return (
    <Modal open onClose={onClose} title="New Assessment" size="md">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Assessment Type *</label>
          <select required value={form.assessment_type} onChange={(e) => setForm({ ...form, assessment_type: e.target.value })} className="input">
            {ASSESSMENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Date *</label>
            <input type="date" required value={form.assessment_date} onChange={(e) => setForm({ ...form, assessment_date: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Score</label>
            <input type="number" step="0.1" value={form.score} onChange={(e) => setForm({ ...form, score: e.target.value })} className="input" placeholder="e.g. 75" />
          </div>
        </div>
        <div>
          <label className="label">Vulnerability Level</label>
          <select value={form.vulnerability_level} onChange={(e) => setForm({ ...form, vulnerability_level: e.target.value as PriorityLevel | '' })} className="input">
            <option value="">Select</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
        </div>
        <div>
          <label className="label">Findings</label>
          <textarea value={form.findings} onChange={(e) => setForm({ ...form, findings: e.target.value })} className="input" rows={2} />
        </div>
        <div>
          <label className="label">Recommendations</label>
          <textarea value={form.recommendations} onChange={(e) => setForm({ ...form, recommendations: e.target.value })} className="input" rows={2} />
        </div>
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save Assessment'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Documents tab
// ---------------------------------------------------------------------------

function DocumentsTab({
  beneficiaryId, documents, onChanged, canEdit,
}: {
  beneficiaryId: string;
  documents: DocumentRecord[];
  onChanged: () => void;
  canEdit: boolean;
}) {
  const [showForm, setShowForm] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="font-semibold text-earth-800">Supporting Documents ({documents.length})</h4>
        {canEdit && (
          <button onClick={() => setShowForm(true)} className="btn-primary text-sm py-1.5 px-3">
            <Upload className="w-3.5 h-3.5" /> Upload Document
          </button>
        )}
      </div>

      {documents.length === 0 ? (
        <div className="text-center py-6">
          <FileText className="w-10 h-10 text-earth-300 mx-auto mb-2" />
          <p className="text-earth-500 text-sm">No documents uploaded yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {documents.map((d) => (
            <div key={d.id} className="flex items-center gap-3 card p-3">
              <div className="p-2 bg-earth-100 rounded-lg">
                <FileText className="w-4 h-4 text-earth-500" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-earth-800">{d.file_name}</p>
                <p className="text-xs text-earth-500">{d.document_type} {d.file_size ? `· ${(d.file_size / 1024).toFixed(0)} KB` : ''}</p>
              </div>
              <span className="text-xs text-earth-400">{d.created_at?.slice(0, 10)}</span>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <DocumentUploadModal
          beneficiaryId={beneficiaryId}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); onChanged(); }}
        />
      )}
    </div>
  );
}

function DocumentUploadModal({ beneficiaryId, onClose, onSaved }: { beneficiaryId: string; onClose: () => void; onSaved: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    document_type: DOCUMENT_TYPES[0],
    file_name: '',
  });
  const [file, setFile] = useState<File | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a file');
      return;
    }
    setSaving(true);
    setError(null);

    try {
      const fileName = `${beneficiaryId}/${Date.now()}-${file.name}`;
      const { error: uploadError } = await supabase.storage
        .from('beneficiary-documents')
        .upload(fileName, file);

      let fileUrl: string | null = null;
      if (!uploadError) {
        const { data: urlData } = supabase.storage
          .from('beneficiary-documents')
          .getPublicUrl(fileName);
        fileUrl = urlData.publicUrl;
      }

      const { error: dbError } = await supabase.from('documents').insert({
        beneficiary_id: beneficiaryId,
        document_type: form.document_type,
        file_name: form.file_name || file.name,
        file_url: fileUrl,
        file_size: file.size,
      });

      if (dbError) throw dbError;
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload document');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title="Upload Document" size="md">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Document Type *</label>
          <select required value={form.document_type} onChange={(e) => setForm({ ...form, document_type: e.target.value })} className="input">
            {DOCUMENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Display Name</label>
          <input value={form.file_name} onChange={(e) => setForm({ ...form, file_name: e.target.value })} className="input" placeholder="Leave blank to use file name" />
        </div>
        <div>
          <label className="label">File *</label>
          <input
            type="file"
            required
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="input"
          />
        </div>
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Uploading...' : 'Upload Document'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Enrollments tab (program history)
// ---------------------------------------------------------------------------

function EnrollmentsTab({ enrollments }: { enrollments: (Enrollment & { program?: Program })[] }) {
  const statusColors: Record<string, string> = {
    enrolled: 'bg-success-100 text-success-700 border-success-200',
    completed: 'bg-info-100 text-info-700 border-info-200',
    dropped: 'bg-error-100 text-error-700 border-error-200',
    pending: 'bg-warning-100 text-warning-700 border-warning-200',
  };

  return (
    <div className="space-y-4">
      <h4 className="font-semibold text-earth-800">Enrollment Tracking & Program History ({enrollments.length})</h4>

      {enrollments.length === 0 ? (
        <div className="text-center py-6">
          <GraduationCap className="w-10 h-10 text-earth-300 mx-auto mb-2" />
          <p className="text-earth-500 text-sm">No program enrollments yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {enrollments.map((en) => (
            <div key={en.id} className="card p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-earth-800">{en.program?.name || 'Unknown Program'}</p>
                  <p className="text-xs text-earth-500 mt-0.5">
                    Enrolled: {en.enrollment_date?.slice(0, 10) || '—'}
                    {en.completion_date ? ` · Completed: ${en.completion_date.slice(0, 10)}` : ''}
                  </p>
                </div>
                <span className={`badge ${statusColors[en.status] || 'bg-earth-100 text-earth-700 border-earth-200'}`}>
                  {en.status.charAt(0).toUpperCase() + en.status.slice(1)}
                </span>
              </div>
              {en.notes && <p className="text-xs text-earth-500 mt-2">{en.notes}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Case notes tab (case management)
// ---------------------------------------------------------------------------

function CaseNotesTab({
  beneficiary, canEdit, onChanged,
}: {
  beneficiary: Beneficiary;
  canEdit: boolean;
  onChanged: () => void;
}) {
  const [notes, setNotes] = useState(beneficiary.notes || '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    const { error } = await supabase.from('beneficiaries').update({ notes }).eq('id', beneficiary.id);
    if (!error) {
      setSaved(true);
      onChanged();
      setTimeout(() => setSaved(false), 2000);
    }
    setSaving(false);
  };

  return (
    <div className="space-y-4">
      <h4 className="font-semibold text-earth-800">Case Management Notes</h4>
      <p className="text-sm text-earth-500">
        Use this space to track case management decisions, interventions, follow-ups, and other case-related notes for this beneficiary.
      </p>

      <div>
        <textarea
          value={notes}
          disabled={!canEdit}
          onChange={(e) => setNotes(e.target.value)}
          className="input"
          rows={8}
          placeholder="Enter case notes, interventions, follow-up actions..."
        />
      </div>

      {canEdit && (
        <div className="flex items-center justify-end gap-3">
          {saved && <span className="text-sm text-success-600">Saved!</span>}
          <button onClick={handleSave} disabled={saving} className="btn-primary">
            <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Notes'}
          </button>
        </div>
      )}

      {/* Quick status reference */}
      <div className="p-4 bg-earth-50 rounded-lg">
        <div className="flex items-center gap-2 mb-2">
          <AlertCircle className="w-4 h-4 text-earth-500" />
          <p className="text-xs font-semibold text-earth-600">Current Case Status</p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={beneficiary.status} />
          <PriorityBadge level={beneficiary.vulnerability_level} />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared InfoItem
// ---------------------------------------------------------------------------

function InfoItem({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2">
      <div className="text-earth-400 mt-0.5">{icon}</div>
      <div>
        <p className="text-xs text-earth-500">{label}</p>
        <p className="text-sm font-medium text-earth-700">{value}</p>
      </div>
    </div>
  );
}
