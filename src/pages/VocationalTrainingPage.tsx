import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { StatCard } from '../components/StatCard';
import { StatusBadge } from '../components/Badges';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import { Plus, Search, GraduationCap, BookOpen, Users, Calendar, Award, Building2, ChevronRight } from 'lucide-react';
import type { VocationalCourse, CourseCategory, Cohort, Partner } from '../types';
import { COURSE_CATEGORY_LABELS, DEFAULT_COURSES, PARTNER_TYPE_LABELS } from '../types';
import { canVetAndEvaluate } from '../lib/permissions';

export function VocationalTrainingPage() {
  const { profile } = useAuth();
  const [courses, setCourses] = useState<VocationalCourse[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [showForm, setShowForm] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<VocationalCourse | null>(null);
  const [showDetail, setShowDetail] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [courseRes, partnerRes] = await Promise.all([
        supabase.from('vocational_courses').select('*, partner:partners(*)').order('name'),
        supabase.from('partners').select('*').order('name'),
      ]);
      if (courseRes.error) throw courseRes.error;
      if (partnerRes.error) throw partnerRes.error;
      setCourses((courseRes.data || []) as VocationalCourse[]);
      setPartners((partnerRes.data || []) as Partner[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load vocational courses');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleRowClick = (c: VocationalCourse) => {
    setSelectedCourse(c);
    setShowDetail(true);
  };

  const canManageTraining = canVetAndEvaluate(profile);

  const filteredCourses = courses.filter((c) => {
    if (categoryFilter !== 'all' && c.category !== categoryFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        (c.course_code || '').toLowerCase().includes(q) ||
        (c.qualification_awarded || '').toLowerCase().includes(q) ||
        (c.partner?.name || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const activeCourses = filteredCourses.filter((c) => c.status === 'active').length;
  const totalCapacity = filteredCourses.reduce((s, c) => s + (c.max_students || 0), 0);

  if (loading && courses.length === 0) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Vocational Training</h1>
          <p className="text-earth-500 text-sm mt-0.5">{filteredCourses.length} courses, {totalCapacity} total capacity</p>
        </div>
        {canManageTraining && (
          <button onClick={() => setShowForm(true)} className="btn-primary">
            <Plus className="w-4 h-4" /> Add Course
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Total Courses" value={filteredCourses.length} icon={<GraduationCap className="w-5 h-5" />} color="brand" />
        <StatCard label="Active Courses" value={activeCourses} icon={<BookOpen className="w-5 h-5" />} color="accent" />
        <StatCard label="Total Capacity" value={totalCapacity} icon={<Users className="w-5 h-5" />} color="info" />
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
          <input
            type="text"
            placeholder="Search by name, code, qualification, or partner..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-10"
          />
        </div>
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input md:w-48">
          <option value="all">All Categories</option>
          {Object.entries(COURSE_CATEGORY_LABELS).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>
      </div>

      {filteredCourses.length === 0 && !loading ? (
        <div className="card">
          <EmptyState
            icon={<GraduationCap className="w-8 h-8" />}
            title="No courses found"
            message="Try adjusting your filters or add a new course to get started."
          />
        </div>
      ) : (
        <DataTable
          data={filteredCourses}
          columns={[
            { key: 'name', label: 'Course', sortable: true, sortValue: (c) => c.name, render: (c) => (
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-medium text-earth-800">{c.name}</p>
                  {c.course_code && <p className="text-xs text-earth-500">{c.course_code}</p>}
                </div>
              </div>
            )},
            { key: 'category', label: 'Category', render: (c) => (
              <span className="badge bg-accent-50 text-accent-700 border-accent-200">
                {c.category ? COURSE_CATEGORY_LABELS[c.category] : '—'}
              </span>
            )},
            { key: 'duration', label: 'Duration', sortable: true, sortValue: (c) => c.duration_weeks || 0, render: (c) => c.duration_weeks ? `${c.duration_weeks} weeks` : '—' },
            { key: 'qualification', label: 'Qualification', render: (c) => c.qualification_awarded || '—' },
            { key: 'max_students', label: 'Max Students', sortable: true, sortValue: (c) => c.max_students || 0, render: (c) => c.max_students || '—' },
            { key: 'partner', label: 'Partner', render: (c) => (
              <div className="flex items-center gap-1.5 text-earth-600">
                {c.partner ? (
                  <>
                    <Building2 className="w-3.5 h-3.5 text-earth-400" />
                    <span>{c.partner.name}</span>
                  </>
                ) : '—'}
              </div>
            )},
            { key: 'status', label: 'Status', render: (c) => <StatusBadge status={c.status} /> },
            { key: 'action', label: '', render: () => <ChevronRight className="w-4 h-4 text-earth-400" /> },
          ]}
          onRowClick={handleRowClick}
          loading={loading}
          emptyMessage="No courses match your filters"
        />
      )}

      {showForm && (
        <CourseFormModal
          partners={partners}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); loadData(); }}
        />
      )}

      {showDetail && selectedCourse && (
        <CourseDetailModal
          course={selectedCourse}
          onClose={() => { setShowDetail(false); setSelectedCourse(null); }}
        />
      )}
    </div>
  );
}

function CourseFormModal({ partners, onClose, onSaved }: { partners: Partner[]; onClose: () => void; onSaved: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '', course_code: '', description: '', category: 'technology' as CourseCategory,
    duration_weeks: '', qualification_awarded: '', accreditation_body: '',
    max_students: '30', partner_id: '', status: 'active',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const { error: insertError } = await supabase.from('vocational_courses').insert({
      name: form.name,
      course_code: form.course_code || null,
      description: form.description || null,
      category: form.category,
      duration_weeks: form.duration_weeks ? parseInt(form.duration_weeks) : null,
      qualification_awarded: form.qualification_awarded || null,
      accreditation_body: form.accreditation_body || null,
      max_students: parseInt(form.max_students) || 0,
      partner_id: form.partner_id || null,
      status: form.status,
    });

    if (insertError) {
      setError(insertError.message);
      setSaving(false);
    } else {
      onSaved();
    }
  };

  return (
    <Modal open onClose={onClose} title="Add Vocational Course" size="lg">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Course Name *</label>
          <input list="default-courses-list" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" placeholder="Select or type a course name" />
          <datalist id="default-courses-list">
            {DEFAULT_COURSES.map((c) => <option key={c} value={c} />)}
          </datalist>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Course Code</label>
            <input value={form.course_code} onChange={(e) => setForm({ ...form, course_code: e.target.value })} className="input" placeholder="e.g. VOC-001" />
          </div>
          <div>
            <label className="label">Category</label>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as CourseCategory })} className="input">
              {Object.entries(COURSE_CATEGORY_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="label">Description</label>
          <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={2} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Duration (weeks)</label>
            <input type="number" value={form.duration_weeks} onChange={(e) => setForm({ ...form, duration_weeks: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Max Students</label>
            <input type="number" value={form.max_students} onChange={(e) => setForm({ ...form, max_students: e.target.value })} className="input" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Qualification Awarded</label>
            <input value={form.qualification_awarded} onChange={(e) => setForm({ ...form, qualification_awarded: e.target.value })} className="input" placeholder="e.g. Certificate, Diploma" />
          </div>
          <div>
            <label className="label">Accreditation Body</label>
            <input value={form.accreditation_body} onChange={(e) => setForm({ ...form, accreditation_body: e.target.value })} className="input" placeholder="e.g. NITA, TVET" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Partner</label>
            <select value={form.partner_id} onChange={(e) => setForm({ ...form, partner_id: e.target.value })} className="input">
              <option value="">None</option>
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({PARTNER_TYPE_LABELS[p.partner_type] || p.partner_type})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Status</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input">
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Add Course'}</button>
        </div>
      </form>
    </Modal>
  );
}

function CourseDetailModal({ course, onClose }: { course: VocationalCourse; onClose: () => void }) {
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDetail() {
      const { data } = await supabase
        .from('cohorts')
        .select('*')
        .eq('course_id', course.id)
        .order('created_at', { ascending: false });
      setCohorts((data || []) as Cohort[]);
      setLoading(false);
    }
    loadDetail();
  }, [course.id]);

  return (
    <Modal open onClose={onClose} title="Course Details" size="lg">
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center">
            <GraduationCap className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-earth-800">{course.name}</h3>
            <div className="flex items-center gap-2 mt-1">
              {course.category && (
                <span className="badge bg-accent-50 text-accent-700 border-accent-200">
                  {COURSE_CATEGORY_LABELS[course.category]}
                </span>
              )}
              <StatusBadge status={course.status} />
            </div>
          </div>
        </div>

        {course.description && (
          <div className="card p-4 bg-earth-50">
            <h4 className="text-sm font-semibold text-earth-700 mb-1">Description</h4>
            <p className="text-sm text-earth-600">{course.description}</p>
          </div>
        )}

        {/* Info grid */}
        <div className="grid grid-cols-2 gap-4">
          <InfoItem icon={<BookOpen className="w-4 h-4" />} label="Course Code" value={course.course_code || '—'} />
          <InfoItem icon={<Calendar className="w-4 h-4" />} label="Duration" value={course.duration_weeks ? `${course.duration_weeks} weeks` : '—'} />
          <InfoItem icon={<Award className="w-4 h-4" />} label="Qualification" value={course.qualification_awarded || '—'} />
          <InfoItem icon={<Award className="w-4 h-4" />} label="Accreditation Body" value={course.accreditation_body || '—'} />
          <InfoItem icon={<Users className="w-4 h-4" />} label="Max Students" value={String(course.max_students)} />
          <InfoItem icon={<Building2 className="w-4 h-4" />} label="Partner" value={course.partner?.name || '—'} />
        </div>

        {/* Linked Cohorts */}
        <div>
          <h4 className="text-sm font-semibold text-earth-700 mb-2">Linked Cohorts ({cohorts.length})</h4>
          {loading ? (
            <div className="flex justify-center py-4"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-brand-600" /></div>
          ) : cohorts.length === 0 ? (
            <p className="text-sm text-earth-400">No cohorts created for this course yet.</p>
          ) : (
            <div className="space-y-2">
              {cohorts.map((co) => (
                <div key={co.id} className="card p-3 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-earth-700">{co.name}</p>
                    <p className="text-xs text-earth-500">
                      {co.start_date || 'TBD'}{co.end_date ? ` → ${co.end_date}` : ''} · {co.max_capacity} capacity
                    </p>
                  </div>
                  <StatusBadge status={co.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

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
