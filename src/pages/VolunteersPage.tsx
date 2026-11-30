import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/Badges';
import { StatCard } from '../components/StatCard';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import {
  Plus, HandHeart, Clock, Users, Calendar, Star, Search,
  Pencil, Trash2, Eye, Award, TrendingUp, ChevronRight,
} from 'lucide-react';
import type { Volunteer, VolunteerAssignment, VolunteerAttendance, VolunteerEvaluation, Profile, Program } from '../types';

type TabKey = 'volunteers' | 'assignments' | 'attendance' | 'evaluations' | 'skills';

export function VolunteersPage() {
  const { profile } = useAuth();
  const [volunteers, setVolunteers] = useState<Volunteer[]>([]);
  const [assignments, setAssignments] = useState<VolunteerAssignment[]>([]);
  const [attendance, setAttendance] = useState<VolunteerAttendance[]>([]);
  const [evaluations, setEvaluations] = useState<VolunteerEvaluation[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('volunteers');
  const [showVolForm, setShowVolForm] = useState(false);
  const [showAssignForm, setShowAssignForm] = useState(false);
  const [showAttForm, setShowAttForm] = useState(false);
  const [showEvalForm, setShowEvalForm] = useState(false);
  const [editingVol, setEditingVol] = useState<Volunteer | null>(null);
  const [viewVol, setViewVol] = useState<Volunteer | null>(null);
  const [skillFilter, setSkillFilter] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const results = await Promise.allSettled([
      supabase.from('volunteers').select('*, profile:profiles(*)').order('created_at', { ascending: false }),
      supabase.from('volunteer_assignments').select('*, volunteer:volunteers(*, profile:profiles(*)), program:programs(*)').order('created_at', { ascending: false }),
      supabase.from('volunteer_attendance').select('*, volunteer:volunteers(*, profile:profiles(*)), assignment:volunteer_assignments(*)').order('attendance_date', { ascending: false }),
      supabase.from('volunteer_evaluations').select('*, volunteer:volunteers(*, profile:profiles(*)), evaluator:profiles(*)').order('evaluation_date', { ascending: false }),
      supabase.from('profiles').select('*').order('full_name'),
      supabase.from('programs').select('*').order('name'),
    ]);
    const [vRes, aRes, attRes, evalRes, pRes, progRes] = results;
    setVolunteers((vRes.status === 'fulfilled' ? vRes.value.data : []) as Volunteer[]);
    setAssignments((aRes.status === 'fulfilled' ? aRes.value.data : []) as VolunteerAssignment[]);
    setAttendance((attRes.status === 'fulfilled' ? attRes.value.data : []) as VolunteerAttendance[]);
    setEvaluations((evalRes.status === 'fulfilled' ? evalRes.value.data : []) as VolunteerEvaluation[]);
    setProfiles((pRes.status === 'fulfilled' ? pRes.value.data : []) as Profile[]);
    setPrograms((progRes.status === 'fulfilled' ? progRes.value.data : []) as Program[]);
    if (results.some(r => r.status === 'rejected')) setError('Failed to load some volunteer data');
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleDeleteVol = async (id: string) => {
    if (!confirm('Delete this volunteer and all related records?')) return;
    await supabase.from('volunteer_evaluations').delete().eq('volunteer_id', id);
    await supabase.from('volunteer_attendance').delete().eq('volunteer_id', id);
    await supabase.from('volunteer_assignments').delete().eq('volunteer_id', id);
    await supabase.from('volunteers').delete().eq('id', id);
    loadData();
  };

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  const isStaff = profile && profile.role !== 'donor' && profile.role !== 'beneficiary';
  const totalHours = volunteers.reduce((s, v) => s + (v.total_hours || 0), 0);
  const activeCount = volunteers.filter(v => v.status === 'active').length;
  const avgRating = evaluations.length > 0 ? (evaluations.reduce((s, e) => s + e.rating, 0) / evaluations.length).toFixed(1) : '—';

  // Skills inventory aggregation
  const allSkills = new Map<string, number>();
  volunteers.forEach((v) => v.skills?.forEach((s) => allSkills.set(s, (allSkills.get(s) || 0) + 1)));
  const skillsList = Array.from(allSkills.entries()).sort((a, b) => b[1] - a[1]);
  const filteredSkills = skillFilter ? skillsList.filter(([s]) => s.toLowerCase().includes(skillFilter.toLowerCase())) : skillsList;

  const tabs: { key: TabKey; label: string; icon: typeof Users }[] = [
    { key: 'volunteers', label: 'Volunteers', icon: Users },
    { key: 'assignments', label: 'Assignments', icon: Calendar },
    { key: 'attendance', label: 'Attendance', icon: Clock },
    { key: 'evaluations', label: 'Evaluations', icon: Star },
    { key: 'skills', label: 'Skills Inventory', icon: Award },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Volunteer Management</h1>
          <p className="text-earth-500 text-sm mt-0.5">{volunteers.length} volunteers, {totalHours} total hours, avg rating {avgRating}</p>
        </div>
        {isStaff && <button onClick={() => { setEditingVol(null); setShowVolForm(true); }} className="btn-primary"><Plus className="w-4 h-4" /> Add Volunteer</button>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active Volunteers" value={activeCount} icon={<Users className="w-6 h-6" />} color="brand" />
        <StatCard label="Total Hours" value={totalHours} icon={<Clock className="w-6 h-6" />} color="accent" />
        <StatCard label="Assignments" value={assignments.length} icon={<Calendar className="w-6 h-6" />} color="info" />
        <StatCard label="Avg Rating" value={avgRating} icon={<Star className="w-6 h-6" />} color="brand" />
      </div>

      <div className="flex gap-1 border-b border-earth-100 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button key={tab.key} onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${activeTab === tab.key ? 'text-brand-700 border-b-2 border-brand-600' : 'text-earth-500 hover:text-earth-700'}`}>
              <Icon className="w-4 h-4" /> {tab.label}
            </button>
          );
        })}
      </div>

      {/* Volunteers Tab */}
      {activeTab === 'volunteers' && (
        <>
          {volunteers.length === 0 ? (
            <div className="card"><EmptyState icon={<HandHeart className="w-8 h-8" />} title="No volunteers registered" message="Add your first volunteer to start coordinating activities." /></div>
          ) : (
            <DataTable
              data={volunteers}
              columns={[
                { key: 'name', label: 'Volunteer', sortable: true, sortValue: (v) => v.profile?.full_name || '', render: (v) => (
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-xs font-bold">{v.profile?.full_name?.charAt(0) || '?'}</div>
                    <span className="font-medium text-earth-800">{v.profile?.full_name || 'Unknown'}</span>
                  </div>
                )},
                { key: 'skills', label: 'Skills', render: (v) => v.skills && v.skills.length > 0 ? (
                  <div className="flex flex-wrap gap-1">{v.skills.slice(0, 3).map((s) => <span key={s} className="badge bg-brand-50 text-brand-700 border-brand-200 text-xs">{s}</span>)}{v.skills.length > 3 && <span className="text-xs text-earth-400">+{v.skills.length - 3}</span>}</div>
                ) : '—' },
                { key: 'hours', label: 'Hours', sortable: true, sortValue: (v) => v.total_hours || 0, render: (v) => <span className="font-medium">{v.total_hours || 0}</span> },
                { key: 'availability', label: 'Availability', render: (v) => v.availability || '—' },
                { key: 'status', label: 'Status', render: (v) => <StatusBadge status={v.status} /> },
                { key: 'actions', label: '', render: (v) => (
                  <div className="flex items-center gap-1">
                    <button onClick={(e) => { e.stopPropagation(); setViewVol(v); }} className="p-1.5 text-earth-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"><Eye className="w-4 h-4" /></button>
                    {isStaff && <button onClick={(e) => { e.stopPropagation(); setEditingVol(v); setShowVolForm(true); }} className="p-1.5 text-earth-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"><Pencil className="w-4 h-4" /></button>}
                    {isStaff && <button onClick={(e) => { e.stopPropagation(); handleDeleteVol(v.id); }} className="p-1.5 text-earth-400 hover:text-error-600 hover:bg-error-50 rounded-lg transition-colors"><Trash2 className="w-4 h-4" /></button>}
                  </div>
                )},
              ]}
              onRowClick={(v) => setViewVol(v)}
              emptyMessage="No volunteers registered"
            />
          )}
        </>
      )}

      {/* Assignments Tab */}
      {activeTab === 'assignments' && (
        <>
          {isStaff && <button onClick={() => setShowAssignForm(true)} className="btn-secondary"><Plus className="w-4 h-4" /> New Assignment</button>}
          <DataTable
            data={assignments}
            columns={[
              { key: 'volunteer', label: 'Volunteer', render: (a) => a.volunteer?.profile?.full_name || '—' },
              { key: 'program', label: 'Program', render: (a) => a.program?.name || '—' },
              { key: 'role', label: 'Role', render: (a) => a.role || '—' },
              { key: 'start', label: 'Start', render: (a) => a.start_date || '—' },
              { key: 'end', label: 'End', render: (a) => a.end_date || '—' },
              { key: 'hours', label: 'Hours', render: (a) => (a as any).hours_logged || '—' },
              { key: 'status', label: 'Status', render: (a) => <StatusBadge status={a.status} /> },
            ]}
            emptyMessage="No assignments"
          />
        </>
      )}

      {/* Attendance Tab */}
      {activeTab === 'attendance' && (
        <>
          {isStaff && <button onClick={() => setShowAttForm(true)} className="btn-secondary"><Plus className="w-4 h-4" /> Log Attendance</button>}
          <DataTable
            data={attendance}
            columns={[
              { key: 'volunteer', label: 'Volunteer', render: (a) => a.volunteer?.profile?.full_name || '—' },
              { key: 'date', label: 'Date', sortable: true, sortValue: (a) => a.attendance_date || '', render: (a) => a.attendance_date ? new Date(a.attendance_date).toLocaleDateString() : '—' },
              { key: 'status', label: 'Status', render: (a) => {
                const colors: Record<string, string> = { present: 'bg-success-50 text-success-700 border-success-200', absent: 'bg-error-50 text-error-700 border-error-200', late: 'bg-warning-50 text-warning-700 border-warning-200', excused: 'bg-info-50 text-info-700 border-info-200' };
                return <span className={`badge ${colors[a.status] || 'bg-earth-100 text-earth-700 border-earth-200'} capitalize`}>{a.status}</span>;
              }},
              { key: 'hours', label: 'Hours', render: (a) => a.hours_logged || '—' },
              { key: 'notes', label: 'Notes', render: (a) => a.notes ? <span className="text-sm text-earth-500 truncate max-w-32 block">{a.notes}</span> : '—' },
              { key: 'actions', label: '', render: (a) => isStaff ? (
                <button onClick={(e) => { e.stopPropagation(); supabase.from('volunteer_attendance').delete().eq('id', a.id).then(() => loadData()); }} className="p-1.5 text-earth-400 hover:text-error-600 hover:bg-error-50 rounded-lg transition-colors"><Trash2 className="w-4 h-4" /></button>
              ) : null },
            ]}
            emptyMessage="No attendance records"
          />
        </>
      )}

      {/* Evaluations Tab */}
      {activeTab === 'evaluations' && (
        <>
          {isStaff && <button onClick={() => setShowEvalForm(true)} className="btn-secondary"><Plus className="w-4 h-4" /> New Evaluation</button>}
          {evaluations.length === 0 ? (
            <div className="card"><EmptyState icon={<Star className="w-8 h-8" />} title="No evaluations yet" message="Evaluate volunteer performance to track strengths and areas for improvement." /></div>
          ) : (
            <div className="space-y-3">
              {evaluations.map((ev) => (
                <div key={ev.id} className="card p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-bold text-earth-800">{ev.volunteer?.profile?.full_name || 'Unknown'}</h3>
                      <p className="text-xs text-earth-500 mt-0.5">
                        Evaluated on {ev.evaluation_date ? new Date(ev.evaluation_date).toLocaleDateString() : '—'}
                        {ev.evaluator && ` by ${ev.evaluator.full_name}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star key={n} className={`w-4 h-4 ${n <= ev.rating ? 'text-amber-400 fill-amber-400' : 'text-earth-200'}`} />
                        ))}
                      </div>
                      {isStaff && <button onClick={() => supabase.from('volunteer_evaluations').delete().eq('id', ev.id).then(() => loadData())} className="p-1.5 text-earth-400 hover:text-error-600 hover:bg-error-50 rounded-lg transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm mb-3">
                    <div className="bg-earth-50 rounded-lg p-2"><p className="text-xs text-earth-500">Punctuality</p><p className="font-bold text-earth-800">{ev.punctuality}/5</p></div>
                    <div className="bg-earth-50 rounded-lg p-2"><p className="text-xs text-earth-500">Reliability</p><p className="font-bold text-earth-800">{ev.reliability}/5</p></div>
                    <div className="bg-earth-50 rounded-lg p-2"><p className="text-xs text-earth-500">Teamwork</p><p className="font-bold text-earth-800">{ev.teamwork}/5</p></div>
                    <div className="bg-earth-50 rounded-lg p-2"><p className="text-xs text-earth-500">Initiative</p><p className="font-bold text-earth-800">{ev.initiative}/5</p></div>
                  </div>
                  {ev.strengths && <div className="mb-2"><p className="text-xs font-semibold text-success-600">Strengths</p><p className="text-sm text-earth-600">{ev.strengths}</p></div>}
                  {ev.areas_for_improvement && <div className="mb-2"><p className="text-xs font-semibold text-warning-600">Areas for Improvement</p><p className="text-sm text-earth-600">{ev.areas_for_improvement}</p></div>}
                  {ev.overall_feedback && <div><p className="text-xs font-semibold text-earth-600">Overall Feedback</p><p className="text-sm text-earth-600">{ev.overall_feedback}</p></div>}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Skills Inventory Tab */}
      {activeTab === 'skills' && (
        <div className="space-y-4">
          <div className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-earth-800">Skills Inventory</h3>
              <div className="relative">
                <Search className="w-4 h-4 text-earth-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input type="text" value={skillFilter} onChange={(e) => setSkillFilter(e.target.value)} placeholder="Filter skills..." className="input pl-9 w-48" />
              </div>
            </div>
            {filteredSkills.length === 0 ? (
              <p className="text-sm text-earth-400">No skills found</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {filteredSkills.map(([skill, count]) => (
                  <div key={skill} className="flex items-center gap-2 px-3 py-2 bg-brand-50 rounded-lg border border-brand-100">
                    <span className="text-sm font-medium text-brand-700">{skill}</span>
                    <span className="text-xs text-earth-500 bg-white px-1.5 py-0.5 rounded-full">{count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="card p-5">
            <h3 className="font-bold text-earth-800 mb-3">Volunteers by Skill</h3>
            <div className="space-y-2">
              {filteredSkills.slice(0, 10).map(([skill, count]) => {
                const max = Math.max(...filteredSkills.map((s) => s[1]), 1);
                return (
                  <div key={skill} className="flex items-center gap-3">
                    <span className="text-sm text-earth-700 w-32 truncate">{skill}</span>
                    <div className="flex-1 h-2 bg-earth-100 rounded-full overflow-hidden">
                      <div className="h-full bg-brand-500 rounded-full transition-all duration-500" style={{ width: `${(count / max) * 100}%` }} />
                    </div>
                    <span className="text-xs font-medium text-earth-600 w-8">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {showVolForm && <VolFormModal vol={editingVol} profiles={profiles} onClose={() => { setShowVolForm(false); setEditingVol(null); }} onSaved={() => { setShowVolForm(false); setEditingVol(null); loadData(); }} />}
      {showAssignForm && <AssignFormModal volunteers={volunteers} programs={programs} onClose={() => setShowAssignForm(false)} onSaved={() => { setShowAssignForm(false); loadData(); }} />}
      {showAttForm && <AttFormModal volunteers={volunteers} assignments={assignments} recordedBy={profile?.id} onClose={() => setShowAttForm(false)} onSaved={() => { setShowAttForm(false); loadData(); }} />}
      {showEvalForm && <EvalFormModal volunteers={volunteers} evaluatorId={profile?.id} onClose={() => setShowEvalForm(false)} onSaved={() => { setShowEvalForm(false); loadData(); }} />}
      {viewVol && <VolDetailModal vol={viewVol} assignments={assignments.filter((a) => a.volunteer_id === viewVol.id)} attendance={attendance.filter((a) => a.volunteer_id === viewVol.id)} evaluations={evaluations.filter((e) => e.volunteer_id === viewVol.id)} onClose={() => setViewVol(null)} />}
    </div>
  );
}

function VolFormModal({ vol, profiles, onClose, onSaved }: {
  vol: Volunteer | null; profiles: Profile[]; onClose: () => void; onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    profile_id: vol?.profile_id || '', skills: (vol?.skills || []).join(', '),
    availability: vol?.availability || '', notes: vol?.notes || '', status: vol?.status || 'active',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    const payload = {
      profile_id: form.profile_id, skills: form.skills ? form.skills.split(',').map(s => s.trim()).filter(Boolean) : [],
      availability: form.availability || null, notes: form.notes || null, status: form.status,
    };
    const { error: upsertError } = vol
      ? await supabase.from('volunteers').update(payload).eq('id', vol.id)
      : await supabase.from('volunteers').insert(payload);
    if (upsertError) { setError(upsertError.message); setSaving(false); } else onSaved();
  };

  return (
    <Modal open onClose={onClose} title={vol ? 'Edit Volunteer' : 'Add Volunteer'}>
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label className="label">Select User *</label><select required value={form.profile_id} onChange={(e) => setForm({ ...form, profile_id: e.target.value })} className="input"><option value="">Select user</option>{profiles.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}</select></div>
        <div><label className="label">Skills (comma-separated)</label><input value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} className="input" placeholder="e.g. Teaching, Mentoring, IT" /></div>
        <div><label className="label">Availability</label><input value={form.availability} onChange={(e) => setForm({ ...form, availability: e.target.value })} className="input" placeholder="e.g. Weekends, Full-time" /></div>
        <div><label className="label">Status</label><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input"><option value="active">Active</option><option value="inactive">Inactive</option><option value="on_leave">On Leave</option></select></div>
        <div><label className="label">Notes</label><textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input" rows={2} /></div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : vol ? 'Save Changes' : 'Add Volunteer'}</button></div>
      </form>
    </Modal>
  );
}

function AssignFormModal({ volunteers, programs, onClose, onSaved }: {
  volunteers: Volunteer[]; programs: Program[]; onClose: () => void; onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ volunteer_id: '', program_id: '', role: '', start_date: '', end_date: '' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    const { error: insertError } = await supabase.from('volunteer_assignments').insert({
      volunteer_id: form.volunteer_id, program_id: form.program_id || null, role: form.role || null,
      start_date: form.start_date || null, end_date: form.end_date || null,
    });
    if (insertError) { setError(insertError.message); setSaving(false); } else onSaved();
  };

  return (
    <Modal open onClose={onClose} title="New Volunteer Assignment">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label className="label">Volunteer *</label><select required value={form.volunteer_id} onChange={(e) => setForm({ ...form, volunteer_id: e.target.value })} className="input"><option value="">Select</option>{volunteers.map((v) => <option key={v.id} value={v.id}>{v.profile?.full_name}</option>)}</select></div>
        <div><label className="label">Program</label><select value={form.program_id} onChange={(e) => setForm({ ...form, program_id: e.target.value })} className="input"><option value="">Select</option>{programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
        <div><label className="label">Role</label><input value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="input" /></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Start Date</label><input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="input" /></div>
          <div><label className="label">End Date</label><input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} className="input" /></div>
        </div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Creating...' : 'Create Assignment'}</button></div>
      </form>
    </Modal>
  );
}

function AttFormModal({ volunteers, assignments, recordedBy, onClose, onSaved }: {
  volunteers: Volunteer[]; assignments: VolunteerAssignment[]; recordedBy?: string; onClose: () => void; onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ volunteer_id: '', assignment_id: '', attendance_date: new Date().toISOString().slice(0, 10), status: 'present', hours_logged: '', notes: '' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    const { error: insertError } = await supabase.from('volunteer_attendance').insert({
      volunteer_id: form.volunteer_id, assignment_id: form.assignment_id || null,
      attendance_date: form.attendance_date, status: form.status,
      hours_logged: parseFloat(form.hours_logged) || 0, notes: form.notes || null, recorded_by: recordedBy || null,
    });
    if (insertError) { setError(insertError.message); setSaving(false); } else onSaved();
  };

  const volAssignments = assignments.filter((a) => a.volunteer_id === form.volunteer_id);

  return (
    <Modal open onClose={onClose} title="Log Attendance">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label className="label">Volunteer *</label><select required value={form.volunteer_id} onChange={(e) => setForm({ ...form, volunteer_id: e.target.value, assignment_id: '' })} className="input"><option value="">Select</option>{volunteers.map((v) => <option key={v.id} value={v.id}>{v.profile?.full_name}</option>)}</select></div>
        <div><label className="label">Assignment</label><select value={form.assignment_id} onChange={(e) => setForm({ ...form, assignment_id: e.target.value })} className="input"><option value="">None</option>{volAssignments.map((a) => <option key={a.id} value={a.id}>{a.role || 'Assignment'} {a.program?.name ? `· ${a.program.name}` : ''}</option>)}</select></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Date *</label><input type="date" required value={form.attendance_date} onChange={(e) => setForm({ ...form, attendance_date: e.target.value })} className="input" /></div>
          <div><label className="label">Status</label><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input"><option value="present">Present</option><option value="absent">Absent</option><option value="late">Late</option><option value="excused">Excused</option></select></div>
        </div>
        <div><label className="label">Hours Logged</label><input type="number" value={form.hours_logged} onChange={(e) => setForm({ ...form, hours_logged: e.target.value })} className="input" /></div>
        <div><label className="label">Notes</label><textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input" rows={2} /></div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Log Attendance'}</button></div>
      </form>
    </Modal>
  );
}

function EvalFormModal({ volunteers, evaluatorId, onClose, onSaved }: {
  volunteers: Volunteer[]; evaluatorId?: string; onClose: () => void; onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    volunteer_id: '', evaluation_date: new Date().toISOString().slice(0, 10),
    rating: '3', punctuality: '3', reliability: '3', teamwork: '3', initiative: '3',
    strengths: '', areas_for_improvement: '', overall_feedback: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    const { error: insertError } = await supabase.from('volunteer_evaluations').insert({
      volunteer_id: form.volunteer_id, evaluation_date: form.evaluation_date,
      evaluator_id: evaluatorId || null,
      rating: parseInt(form.rating), punctuality: parseInt(form.punctuality),
      reliability: parseInt(form.reliability), teamwork: parseInt(form.teamwork), initiative: parseInt(form.initiative),
      strengths: form.strengths || null, areas_for_improvement: form.areas_for_improvement || null,
      overall_feedback: form.overall_feedback || null,
    });
    if (insertError) { setError(insertError.message); setSaving(false); } else onSaved();
  };

  return (
    <Modal open onClose={onClose} title="New Volunteer Evaluation">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label className="label">Volunteer *</label><select required value={form.volunteer_id} onChange={(e) => setForm({ ...form, volunteer_id: e.target.value })} className="input"><option value="">Select</option>{volunteers.map((v) => <option key={v.id} value={v.id}>{v.profile?.full_name}</option>)}</select></div>
        <div><label className="label">Evaluation Date *</label><input type="date" required value={form.evaluation_date} onChange={(e) => setForm({ ...form, evaluation_date: e.target.value })} className="input" /></div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[['rating', 'Overall'], ['punctuality', 'Punctuality'], ['reliability', 'Reliability'], ['teamwork', 'Teamwork'], ['initiative', 'Initiative']].map(([key, label]) => (
            <div key={key}><label className="label">{label}</label><select value={(form as any)[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className="input"><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5</option></select></div>
          ))}
        </div>
        <div><label className="label">Strengths</label><textarea value={form.strengths} onChange={(e) => setForm({ ...form, strengths: e.target.value })} className="input" rows={2} /></div>
        <div><label className="label">Areas for Improvement</label><textarea value={form.areas_for_improvement} onChange={(e) => setForm({ ...form, areas_for_improvement: e.target.value })} className="input" rows={2} /></div>
        <div><label className="label">Overall Feedback</label><textarea value={form.overall_feedback} onChange={(e) => setForm({ ...form, overall_feedback: e.target.value })} className="input" rows={2} /></div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save Evaluation'}</button></div>
      </form>
    </Modal>
  );
}

function VolDetailModal({ vol, assignments, attendance, evaluations, onClose }: {
  vol: Volunteer; assignments: VolunteerAssignment[]; attendance: VolunteerAttendance[]; evaluations: VolunteerEvaluation[]; onClose: () => void;
}) {
  const attStats = {
    present: attendance.filter((a) => a.status === 'present').length,
    absent: attendance.filter((a) => a.status === 'absent').length,
    late: attendance.filter((a) => a.status === 'late').length,
    excused: attendance.filter((a) => a.status === 'excused').length,
  };
  const avgRating = evaluations.length > 0 ? (evaluations.reduce((s, e) => s + e.rating, 0) / evaluations.length).toFixed(1) : '—';

  return (
    <Modal open onClose={onClose} title={vol.profile?.full_name || 'Volunteer'}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div><span className="text-earth-500">Status:</span> <StatusBadge status={vol.status} /></div>
          <div><span className="text-earth-500">Total Hours:</span> <span className="font-bold text-earth-800">{vol.total_hours || 0}</span></div>
          <div><span className="text-earth-500">Joined:</span> <span className="font-medium text-earth-800">{vol.joined_date ? new Date(vol.joined_date).toLocaleDateString() : '—'}</span></div>
          <div><span className="text-earth-500">Avg Rating:</span> <span className="font-bold text-earth-800">{avgRating}/5</span></div>
        </div>
        {vol.skills && vol.skills.length > 0 && (
          <div><p className="text-xs font-semibold text-earth-600 mb-1">Skills</p><div className="flex flex-wrap gap-1">{vol.skills.map((s) => <span key={s} className="badge bg-brand-50 text-brand-700 border-brand-200 text-xs">{s}</span>)}</div></div>
        )}
        <div>
          <p className="text-xs font-semibold text-earth-600 mb-2">Attendance Summary</p>
          <div className="grid grid-cols-4 gap-2 text-center text-sm">
            <div className="bg-success-50 rounded-lg p-2"><p className="font-bold text-success-700">{attStats.present}</p><p className="text-xs text-earth-500">Present</p></div>
            <div className="bg-error-50 rounded-lg p-2"><p className="font-bold text-error-700">{attStats.absent}</p><p className="text-xs text-earth-500">Absent</p></div>
            <div className="bg-warning-50 rounded-lg p-2"><p className="font-bold text-warning-700">{attStats.late}</p><p className="text-xs text-earth-500">Late</p></div>
            <div className="bg-info-50 rounded-lg p-2"><p className="font-bold text-info-700">{attStats.excused}</p><p className="text-xs text-earth-500">Excused</p></div>
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold text-earth-600 mb-2">Assignments ({assignments.length})</p>
          {assignments.length === 0 ? <p className="text-sm text-earth-400">No assignments</p> : (
            <div className="space-y-1">{assignments.map((a) => (
              <div key={a.id} className="flex items-center justify-between text-sm py-1.5 border-b border-earth-50 last:border-0">
                <span className="text-earth-600">{a.role || 'Assignment'} {a.program?.name ? `· ${a.program.name}` : ''}</span>
                <StatusBadge status={a.status} />
              </div>
            ))}</div>
          )}
        </div>
        <div>
          <p className="text-xs font-semibold text-earth-600 mb-2">Recent Evaluations ({evaluations.length})</p>
          {evaluations.length === 0 ? <p className="text-sm text-earth-400">No evaluations</p> : (
            <div className="space-y-1">{evaluations.slice(0, 3).map((ev) => (
              <div key={ev.id} className="flex items-center justify-between text-sm py-1.5 border-b border-earth-50 last:border-0">
                <span className="text-earth-600">{ev.evaluation_date ? new Date(ev.evaluation_date).toLocaleDateString() : '—'}</span>
                <div className="flex items-center gap-1">{[1,2,3,4,5].map((n) => <Star key={n} className={`w-3 h-3 ${n <= ev.rating ? 'text-amber-400 fill-amber-400' : 'text-earth-200'}`} />)}</div>
              </div>
            ))}</div>
          )}
        </div>
      </div>
    </Modal>
  );
}
