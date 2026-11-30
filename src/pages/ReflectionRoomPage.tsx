import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/Badges';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import { StatCard } from '../components/StatCard';
import {
  Plus, Calendar, Video, MapPin, Users, Clock, Send,
  ChevronLeft, ChevronRight, MessageSquare, FileText,
  CheckCircle, AlertTriangle, Lightbulb, Gavel, ListChecks,
  Sparkles, Link2, Radio,
} from 'lucide-react';
import type {
  ReflectionMeeting, ReflectionMessage, ReflectionNote,
  ReflectionParticipant, MeetingType, MeetingStatus, RsvpStatus,
  Partner, Profile,
} from '../types';
import { MEETING_TYPE_LABELS, RSVP_LABELS } from '../types';

const MEETING_TYPES: MeetingType[] = ['online', 'physical', 'hybrid'];
const RSVP_STATUSES: RsvpStatus[] = ['pending', 'confirmed', 'declined', 'maybe'];

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatDate(dateStr: string) {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
function formatTime(timeStr: string) {
  const [h, m] = timeStr.split(':');
  const hour = parseInt(h, 10);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${m} ${ampm}`;
}
function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function ReflectionRoomPage() {
  const { profile } = useAuth();
  const [meetings, setMeetings] = useState<ReflectionMeeting[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'calendar' | 'list'>('calendar');
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [showForm, setShowForm] = useState(false);
  const [selectedMeeting, setSelectedMeeting] = useState<ReflectionMeeting | null>(null);
  const [showMeeting, setShowMeeting] = useState(false);

  const loadMeetings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: qError } = await supabase
        .from('reflection_meetings')
        .select('*, organizer:profiles!organizer_id(*), partner:partners(*), participants:reflection_participants(*, profile:profiles(*))')
        .order('scheduled_date', { ascending: true });
      if (qError) throw new Error(qError.message);
      setMeetings((data || []) as unknown as ReflectionMeeting[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load meetings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMeetings();
    supabase.from('partners').select('*').order('name').then(({ data }) => setPartners((data || []) as Partner[]));
    supabase.from('profiles').select('*').order('full_name').then(({ data }) => setProfiles((data || []) as Profile[]));
  }, [loadMeetings]);

  if (loading && meetings.length === 0) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={loadMeetings} />;

  const upcomingCount = meetings.filter((m) => m.status === 'scheduled' && new Date(m.scheduled_date) >= new Date(new Date().toDateString())).length;
  const completedCount = meetings.filter((m) => m.status === 'completed').length;
  const liveCount = meetings.filter((m) => m.status === 'in_progress').length;
  const totalParticipants = meetings.reduce((sum, m) => sum + (m.participants?.length || 0), 0);

  const handleRowClick = (m: ReflectionMeeting) => {
    setSelectedMeeting(m);
    setShowMeeting(true);
  };

  const handleDayClick = (dateStr: string) => {
    const dayMeetings = meetings.filter((m) => m.scheduled_date === dateStr);
    if (dayMeetings.length === 1) {
      setSelectedMeeting(dayMeetings[0]);
      setShowMeeting(true);
    }
  };

  const columns = [
    {
      key: 'title', label: 'Meeting', sortable: true, sortValue: (m: ReflectionMeeting) => m.title,
      render: (m: ReflectionMeeting) => (
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 p-2 bg-brand-50 rounded-lg text-brand-600">
            {m.meeting_type === 'online' ? <Video className="w-4 h-4" /> : m.meeting_type === 'physical' ? <MapPin className="w-4 h-4" /> : <Radio className="w-4 h-4" />}
          </div>
          <div>
            <p className="font-medium text-earth-800">{m.title}</p>
            <p className="text-xs text-earth-500">{MEETING_TYPE_LABELS[m.meeting_type]} · {formatDate(m.scheduled_date)}</p>
          </div>
        </div>
      ),
    },
    { key: 'time', label: 'Time', render: (m: ReflectionMeeting) => `${formatTime(m.start_time || "")} - ${formatTime(m.end_time || "")}` },
    { key: 'participants', label: 'Participants', render: (m: ReflectionMeeting) => `${m.participants?.length || 0} / ${m.max_participants}` },
    { key: 'status', label: 'Status', render: (m: ReflectionMeeting) => <StatusBadge status={m.status} /> },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Reflection Room</h1>
          <p className="text-earth-500 text-sm mt-0.5">Schedule reflection meetings, chat in real-time, and capture what worked, challenges, and improvements</p>
        </div>
        <button onClick={() => setShowForm(true)} className="btn-primary">
          <Plus className="w-4 h-4" /> Book Meeting
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Upcoming" value={upcomingCount} icon={<Calendar className="w-6 h-6" />} color="brand" />
        <StatCard label="Live Now" value={liveCount} icon={<Radio className="w-6 h-6" />} color="error" />
        <StatCard label="Completed" value={completedCount} icon={<CheckCircle className="w-6 h-6" />} color="info" />
        <StatCard label="Total RSVPs" value={totalParticipants} icon={<Users className="w-6 h-6" />} color="accent" />
      </div>

      <div className="flex gap-1 border-b border-earth-100">
        {(['calendar', 'list'] as const).map((tab) => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-4 py-2.5 text-sm font-medium capitalize transition-colors ${activeTab === tab ? 'text-brand-700 border-b-2 border-brand-600' : 'text-earth-500 hover:text-earth-700'}`}>
            {tab === 'calendar' ? 'Calendar View' : 'List View'}
          </button>
        ))}
      </div>

      {activeTab === 'calendar' ? (
        <CalendarView
          meetings={meetings}
          currentMonth={currentMonth}
          currentYear={currentYear}
          onPrevMonth={() => {
            if (currentMonth === 0) { setCurrentMonth(11); setCurrentYear(currentYear - 1); }
            else setCurrentMonth(currentMonth - 1);
          }}
          onNextMonth={() => {
            if (currentMonth === 11) { setCurrentMonth(0); setCurrentYear(currentYear + 1); }
            else setCurrentMonth(currentMonth + 1);
          }}
          onDayClick={handleDayClick}
          onMeetingClick={handleRowClick}
        />
      ) : (
        meetings.length === 0 ? (
          <div className="card"><EmptyState icon={<Calendar className="w-8 h-8" />} title="No meetings scheduled" message="Book a reflection meeting to get started." /></div>
        ) : (
          <DataTable data={meetings} columns={columns} onRowClick={handleRowClick} emptyMessage="No meetings found" />
        )
      )}

      {showForm && (
        <MeetingFormModal
          profileId={profile?.id}
          partners={partners}
          profiles={profiles}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); loadMeetings(); }}
        />
      )}

      {showMeeting && selectedMeeting && (
        <MeetingDetailModal
          meeting={selectedMeeting}
          currentUserId={profile?.id}
          onClose={() => { setShowMeeting(false); setSelectedMeeting(null); }}
          onUpdated={() => { loadMeetings(); }}
        />
      )}
    </div>
  );
}

function CalendarView({ meetings, currentMonth, currentYear, onPrevMonth, onNextMonth, onDayClick, onMeetingClick }: {
  meetings: ReflectionMeeting[];
  currentMonth: number;
  currentYear: number;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onDayClick: (dateStr: string) => void;
  onMeetingClick: (m: ReflectionMeeting) => void;
}) {
  const firstDay = new Date(currentYear, currentMonth, 1).getDay();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const getMeetingsForDay = (day: number) => {
    const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return meetings.filter((m) => m.scheduled_date === dateStr);
  };

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-earth-800">{MONTH_NAMES[currentMonth]} {currentYear}</h2>
        <div className="flex gap-2">
          <button onClick={onPrevMonth} className="p-2 rounded-lg hover:bg-earth-100 text-earth-600 transition-colors"><ChevronLeft className="w-5 h-5" /></button>
          <button onClick={onNextMonth} className="p-2 rounded-lg hover:bg-earth-100 text-earth-600 transition-colors"><ChevronRight className="w-5 h-5" /></button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 mb-2">
        {DAY_NAMES.map((day) => (
          <div key={day} className="text-center text-xs font-semibold text-earth-500 py-2">{day}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, i) => {
          if (day === null) return <div key={i} className="aspect-square" />;
          const dayMeetings = getMeetingsForDay(day);
          const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const isToday = dateStr === todayStr;
          const hasMeetings = dayMeetings.length > 0;

          return (
            <div
              key={i}
              onClick={() => hasMeetings ? onDayClick(dateStr) : undefined}
              className={`aspect-square p-1.5 rounded-lg border transition-all ${isToday ? 'border-brand-400 bg-brand-50' : 'border-earth-100 hover:border-earth-300 hover:bg-earth-50'} ${hasMeetings ? 'cursor-pointer' : ''}`}
            >
              <div className={`text-xs font-medium ${isToday ? 'text-brand-700' : 'text-earth-600'}`}>{day}</div>
              {hasMeetings && (
                <div className="mt-1 space-y-0.5">
                  {dayMeetings.slice(0, 2).map((m) => (
                    <div key={m.id} onClick={(e) => { e.stopPropagation(); onMeetingClick(m); }}
                      className={`text-[10px] truncate px-1 py-0.5 rounded ${m.status === 'in_progress' ? 'bg-error-100 text-error-700' : m.status === 'completed' ? 'bg-success-100 text-success-700' : 'bg-brand-100 text-brand-700'}`}>
                      {m.title}
                    </div>
                  ))}
                  {dayMeetings.length > 2 && <div className="text-[10px] text-earth-400 px-1">+{dayMeetings.length - 2} more</div>}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-4 mt-4 pt-3 border-t border-earth-100 text-xs text-earth-500">
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-brand-100" /> Scheduled</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-error-100" /> In Progress</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-success-100" /> Completed</span>
      </div>
    </div>
  );
}

function MeetingFormModal({ profileId, partners, profiles, onClose, onSaved }: {
  profileId?: string; partners: Partner[]; profiles: Profile[]; onClose: () => void; onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: '', description: '', meeting_type: 'online' as MeetingType,
    location: '', meeting_link: '', scheduled_date: '', start_time: '09:00',
    end_time: '10:30', partner_id: '', agenda: '', max_participants: 30,
    selectedParticipants: [] as string[],
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const { data, error: insertError } = await supabase.from('reflection_meetings').insert({
      title: form.title, description: form.description || null, meeting_type: form.meeting_type,
      location: form.location || null, meeting_link: form.meeting_link || null,
      scheduled_date: form.scheduled_date, start_time: form.start_time, end_time: form.end_time,
      organizer_id: profileId, partner_id: form.partner_id || null, agenda: form.agenda || null,
      max_participants: form.max_participants, status: 'scheduled',
    }).select('id').single();

    if (insertError) { setError(insertError.message); setSaving(false); return; }

    if (form.selectedParticipants.length > 0 && data) {
      const participantInserts = form.selectedParticipants.map((pid) => ({
        meeting_id: data.id, profile_id: pid, rsvp_status: 'pending',
      }));
      await supabase.from('reflection_participants').insert(participantInserts);
    }

    onSaved();
  };

  const toggleParticipant = (pid: string) => {
    setForm((prev) => ({
      ...prev,
      selectedParticipants: prev.selectedParticipants.includes(pid)
        ? prev.selectedParticipants.filter((id) => id !== pid)
        : [...prev.selectedParticipants, pid],
    }));
  };

  return (
    <Modal open onClose={onClose} title="Book Reflection Meeting" size="lg">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Meeting Title *</label>
          <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input" placeholder="e.g. Q3 Program Reflection with Kuja Kenya" />
        </div>
        <div>
          <label className="label">Description</label>
          <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={2} placeholder="What will be reflected on?" />
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="label">Meeting Type</label>
            <select value={form.meeting_type} onChange={(e) => setForm({ ...form, meeting_type: e.target.value as MeetingType })} className="input">
              {MEETING_TYPES.map((t) => <option key={t} value={t}>{MEETING_TYPE_LABELS[t]}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Partner (Optional)</label>
            <select value={form.partner_id} onChange={(e) => setForm({ ...form, partner_id: e.target.value })} className="input">
              <option value="">No specific partner</option>
              {partners.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Max Participants</label>
            <input type="number" min={2} max={100} value={form.max_participants} onChange={(e) => setForm({ ...form, max_participants: parseInt(e.target.value) || 30 })} className="input" />
          </div>
        </div>
        {(form.meeting_type === 'physical' || form.meeting_type === 'hybrid') && (
          <div>
            <label className="label">Physical Location</label>
            <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="input" placeholder="e.g. Empower Hope HQ, Nairobi" />
          </div>
        )}
        {(form.meeting_type === 'online' || form.meeting_type === 'hybrid') && (
          <div>
            <label className="label">Meeting Link</label>
            <input value={form.meeting_link} onChange={(e) => setForm({ ...form, meeting_link: e.target.value })} className="input" placeholder="https://meet.google.com/..." />
          </div>
        )}
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="label">Date *</label>
            <input type="date" required value={form.scheduled_date} onChange={(e) => setForm({ ...form, scheduled_date: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Start Time *</label>
            <input type="time" required value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">End Time *</label>
            <input type="time" required value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} className="input" />
          </div>
        </div>
        <div>
          <label className="label">Agenda</label>
          <textarea value={form.agenda} onChange={(e) => setForm({ ...form, agenda: e.target.value })} className="input" rows={3} placeholder="Topics to discuss..." />
        </div>
        <div>
          <label className="label">Invite Participants</label>
          <div className="max-h-32 overflow-y-auto border border-earth-200 rounded-lg p-2 space-y-1">
            {profiles.filter((p) => p.id !== profileId).map((p) => (
              <label key={p.id} className="flex items-center gap-2 px-2 py-1.5 hover:bg-earth-50 rounded cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.selectedParticipants.includes(p.id)}
                  onChange={() => toggleParticipant(p.id)}
                  className="rounded border-earth-300 text-brand-600 focus:ring-brand-500"
                />
                <span className="text-sm text-earth-700">{p.full_name}</span>
                <span className="text-xs text-earth-400 ml-auto">{p.role}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Booking...' : 'Book Meeting'}</button>
        </div>
      </form>
    </Modal>
  );
}

function MeetingDetailModal({ meeting, currentUserId, onClose, onUpdated }: {
  meeting: ReflectionMeeting; currentUserId?: string; onClose: () => void; onUpdated: () => void;
}) {
  const [activeTab, setActiveTab] = useState<'details' | 'chat' | 'notes'>('details');
  const [messages, setMessages] = useState<ReflectionMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [notes, setNotes] = useState<ReflectionNote[]>([]);
  const [showNoteForm, setShowNoteForm] = useState(false);
  const [participants, setParticipants] = useState<ReflectionParticipant[]>([]);
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadMessages = useCallback(async () => {
    const { data } = await supabase
      .from('reflection_messages')
      .select('*, profile:profiles!profile_id(*)')
      .eq('meeting_id', meeting.id)
      .order('created_at', { ascending: true });
    setMessages((data || []) as unknown as ReflectionMessage[]);
  }, [meeting.id]);

  const loadNotes = useCallback(async () => {
    const { data } = await supabase
      .from('reflection_notes')
      .select('*, recorder:profiles!recorded_by(*)')
      .eq('meeting_id', meeting.id)
      .order('created_at', { ascending: false });
    setNotes((data || []) as unknown as ReflectionNote[]);
  }, [meeting.id]);

  const loadParticipants = useCallback(async () => {
    const { data } = await supabase
      .from('reflection_participants')
      .select('*, profile:profiles!profile_id(*)')
      .eq('meeting_id', meeting.id);
    setParticipants((data || []) as unknown as ReflectionParticipant[]);
  }, [meeting.id]);

  useEffect(() => {
    loadMessages();
    loadNotes();
    loadParticipants();
  }, [loadMessages, loadNotes, loadParticipants]);

  // Real-time subscription for messages
  useEffect(() => {
    const channel = supabase
      .channel(`reflection_messages:meeting_id=eq.${meeting.id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'reflection_messages',
        filter: `meeting_id=eq.${meeting.id}`,
      }, async (payload) => {
        const newMsg = payload.new as Record<string, unknown>;
        const { data: profile } = await supabase.from('profiles').select('*').eq('id', newMsg.profile_id as string).single();
        setMessages((prev) => [...prev, { ...(newMsg as unknown as ReflectionMessage), profile: profile as Profile }]);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [meeting.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !currentUserId) return;
    setSending(true);
    const { data, error: sendError } = await supabase.from('reflection_messages').insert({
      meeting_id: meeting.id, profile_id: currentUserId, content: newMessage.trim(),
    }).select('*, profile:profiles!profile_id(*)').single();
    if (!sendError && data) {
      setMessages((prev) => [...prev, data as unknown as ReflectionMessage]);
      setNewMessage('');
    }
    setSending(false);
  };

  const handleRsvp = async (status: RsvpStatus) => {
    if (!currentUserId) return;
    const existing = participants.find((p) => p.profile_id === currentUserId);
    if (existing) {
      await supabase.from('reflection_participants').update({ rsvp_status: status }).eq('id', existing.id);
    } else {
      await supabase.from('reflection_participants').insert({
        meeting_id: meeting.id, profile_id: currentUserId, rsvp_status: status,
      });
    }
    loadParticipants();
  };

  const handleJoinLive = async () => {
    if (!currentUserId) return;
    const existing = participants.find((p) => p.profile_id === currentUserId);
    if (existing) {
      await supabase.from('reflection_participants').update({ joined_at: new Date().toISOString(), rsvp_status: 'confirmed' }).eq('id', existing.id);
    } else {
      await supabase.from('reflection_participants').insert({
        meeting_id: meeting.id, profile_id: currentUserId, rsvp_status: 'confirmed', joined_at: new Date().toISOString(),
      });
    }
    loadParticipants();
    setActiveTab('chat');
  };

  const handleUpdateStatus = async (status: MeetingStatus) => {
    await supabase.from('reflection_meetings').update({ status }).eq('id', meeting.id);
    onUpdated();
    onClose();
  };

  const myRsvp = participants.find((p) => p.profile_id === currentUserId);
  const isLive = meeting.status === 'in_progress';
  const canManage = currentUserId === meeting.organizer_id;

  return (
    <Modal open onClose={onClose} title={meeting.title} size="xl">
      {/* Meeting header */}
      <div className="flex flex-wrap items-center gap-3 mb-4 pb-4 border-b border-earth-100">
        <StatusBadge status={meeting.status} />
        <span className="badge bg-brand-50 text-brand-700 border-brand-200">{MEETING_TYPE_LABELS[meeting.meeting_type]}</span>
        <span className="text-sm text-earth-500 flex items-center gap-1.5"><Calendar className="w-4 h-4" /> {formatDate(meeting.scheduled_date)}</span>
        <span className="text-sm text-earth-500 flex items-center gap-1.5"><Clock className="w-4 h-4" /> {formatTime((meeting.start_time || ''))} - {formatTime(((meeting.end_time || "") || ''))}</span>
        {meeting.partner && <span className="badge bg-accent-50 text-accent-700 border-accent-200">{meeting.partner.name}</span>}
      </div>

      {/* Action bar */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {isLive && (
          <button onClick={handleJoinLive} className="btn-primary bg-error-600 hover:bg-error-700">
            <Radio className="w-4 h-4 animate-pulse" /> Join Live Session
          </button>
        )}
        {meeting.meeting_link && (meeting.meeting_type === 'online' || meeting.meeting_type === 'hybrid') && (
          <a href={meeting.meeting_link} target="_blank" rel="noopener noreferrer" className="btn-secondary">
            <Link2 className="w-4 h-4" /> Open Link
          </a>
        )}
        {canManage && meeting.status === 'scheduled' && (
          <button onClick={() => handleUpdateStatus('in_progress')} className="btn-secondary">
            <Radio className="w-4 h-4" /> Start Session
          </button>
        )}
        {canManage && meeting.status === 'in_progress' && (
          <button onClick={() => handleUpdateStatus('completed')} className="btn-secondary">
            <CheckCircle className="w-4 h-4" /> End Session
          </button>
        )}
      </div>

      {/* RSVP bar */}
      {!isLive && meeting.status === 'scheduled' && (
        <div className="card p-3 mb-4 flex items-center gap-3 flex-wrap">
          <span className="text-sm font-medium text-earth-700">Your RSVP:</span>
          {RSVP_STATUSES.map((status) => (
            <button key={status} onClick={() => handleRsvp(status)}
              className={`badge cursor-pointer transition-all ${myRsvp?.rsvp_status === status ? 'bg-brand-600 text-white border-brand-600' : 'bg-earth-50 text-earth-600 border-earth-200 hover:bg-earth-100'}`}>
              {RSVP_LABELS[status]}
            </button>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 mb-4 border-b border-earth-100">
        {(['details', 'chat', 'notes'] as const).map((tab) => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium transition-colors ${activeTab === tab ? 'text-brand-700 border-b-2 border-brand-600' : 'text-earth-500 hover:text-earth-700'}`}>
            {tab === 'details' && <span className="flex items-center gap-1.5"><FileText className="w-4 h-4" /> Details</span>}
            {tab === 'chat' && <span className="flex items-center gap-1.5"><MessageSquare className="w-4 h-4" /> Chat {messages.length > 0 && <span className="ml-1 text-xs bg-brand-100 text-brand-700 px-1.5 py-0.5 rounded-full">{messages.length}</span>}</span>}
            {tab === 'notes' && <span className="flex items-center gap-1.5"><FileText className="w-4 h-4" /> Reflection Notes {notes.length > 0 && <span className="ml-1 text-xs bg-accent-100 text-accent-700 px-1.5 py-0.5 rounded-full">{notes.length}</span>}</span>}
          </button>
        ))}
      </div>

      {activeTab === 'details' && (
        <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-2">
          {meeting.description && (
            <div><p className="text-sm font-semibold text-earth-700 mb-1">Description</p><p className="text-sm text-earth-600">{meeting.description}</p></div>
          )}
          {meeting.agenda && (
            <div><p className="text-sm font-semibold text-earth-700 mb-1">Agenda</p><p className="text-sm text-earth-600 whitespace-pre-wrap">{meeting.agenda}</p></div>
          )}
          {meeting.location && (
            <div className="flex items-center gap-2 text-sm text-earth-600"><MapPin className="w-4 h-4 text-earth-400" /> {meeting.location}</div>
          )}
          <div>
            <p className="text-sm font-semibold text-earth-700 mb-2">Participants ({participants.length} / {meeting.max_participants})</p>
            <div className="space-y-1.5">
              {participants.length === 0 ? <p className="text-sm text-earth-400">No participants yet</p> : participants.map((p) => (
                <div key={p.id} className="flex items-center gap-2 text-sm">
                  <div className="w-7 h-7 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-xs font-bold">{p.profile?.full_name?.charAt(0) || '?'}</div>
                  <span className="text-earth-700">{p.profile?.full_name}</span>
                  {p.role === 'organizer' && <span className="badge bg-brand-50 text-brand-700 border-brand-200 text-[10px]">Organizer</span>}
                  <span className={`badge text-[10px] ${p.rsvp_status === 'confirmed' ? 'bg-success-50 text-success-700 border-success-200' : p.rsvp_status === 'declined' ? 'bg-error-50 text-error-700 border-error-200' : 'bg-earth-50 text-earth-600 border-earth-200'}`}>{RSVP_LABELS[p.rsvp_status]}</span>
                  {p.joined_at && <span className="text-xs text-success-600 flex items-center gap-0.5"><Radio className="w-3 h-3" /> Joined</span>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'chat' && (
        <div className="flex flex-col h-[50vh]">
          <div className="flex-1 overflow-y-auto space-y-3 pr-2">
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-earth-400">
                <MessageSquare className="w-8 h-8 mb-2" />
                <p className="text-sm">No messages yet. Start the conversation!</p>
              </div>
            ) : messages.map((msg) => {
              const isMe = msg.profile_id === currentUserId;
              return (
                <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[75%] ${isMe ? 'order-2' : ''}`}>
                    {!isMe && <p className="text-xs text-earth-500 mb-0.5">{msg.profile?.full_name}</p>}
                    <div className={`px-3 py-2 rounded-lg text-sm ${isMe ? 'bg-brand-600 text-white' : 'bg-earth-100 text-earth-800'}`}>
                      {msg.content}
                    </div>
                    <p className={`text-[10px] text-earth-400 mt-0.5 ${isMe ? 'text-right' : ''}`}>{formatDateTime(msg.created_at)}</p>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
          <form onSubmit={handleSendMessage} className="flex gap-2 pt-3 border-t border-earth-100 mt-2">
            <input
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              className="input flex-1"
              placeholder="Type your message..."
              disabled={sending}
            />
            <button type="submit" disabled={sending || !newMessage.trim()} className="btn-primary">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {activeTab === 'notes' && (
        <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-2">
          {notes.length === 0 && !showNoteForm && (
            <div className="flex flex-col items-center justify-center py-8 text-earth-400">
              <Sparkles className="w-8 h-8 mb-2" />
              <p className="text-sm mb-3">No reflection notes yet. Capture what was discussed.</p>
              <button onClick={() => setShowNoteForm(true)} className="btn-primary">
                <Plus className="w-4 h-4" /> Add Reflection Notes
              </button>
            </div>
          )}
          {showNoteForm && (
            <NoteFormModal
              meetingId={meeting.id}
              userId={currentUserId}
              onClose={() => setShowNoteForm(false)}
              onSaved={() => { setShowNoteForm(false); loadNotes(); onUpdated(); }}
            />
          )}
          {notes.map((note) => (
            <div key={note.id} className="card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-earth-500">By {note.recorder?.full_name} · {formatDateTime(note.created_at)}</span>
                <StatusBadge status={note.status} />
              </div>
              {note.what_worked_well && (
                <div className="flex gap-2">
                  <CheckCircle className="w-4 h-4 text-success-600 flex-shrink-0 mt-0.5" />
                  <div><p className="text-xs font-semibold text-success-700 mb-0.5">What Worked Well</p><p className="text-sm text-earth-600 whitespace-pre-wrap">{note.what_worked_well}</p></div>
                </div>
              )}
              {note.challenges && (
                <div className="flex gap-2">
                  <AlertTriangle className="w-4 h-4 text-warning-600 flex-shrink-0 mt-0.5" />
                  <div><p className="text-xs font-semibold text-warning-700 mb-0.5">Challenges</p><p className="text-sm text-earth-600 whitespace-pre-wrap">{note.challenges}</p></div>
                </div>
              )}
              {note.what_can_be_done_better && (
                <div className="flex gap-2">
                  <Lightbulb className="w-4 h-4 text-info-600 flex-shrink-0 mt-0.5" />
                  <div><p className="text-xs font-semibold text-info-700 mb-0.5">What Can Be Done Better</p><p className="text-sm text-earth-600 whitespace-pre-wrap">{note.what_can_be_done_better}</p></div>
                </div>
              )}
              {note.key_decisions && (
                <div className="flex gap-2">
                  <Gavel className="w-4 h-4 text-brand-600 flex-shrink-0 mt-0.5" />
                  <div><p className="text-xs font-semibold text-brand-700 mb-0.5">Key Decisions</p><p className="text-sm text-earth-600 whitespace-pre-wrap">{note.key_decisions}</p></div>
                </div>
              )}
              {note.action_items && (
                <div className="flex gap-2">
                  <ListChecks className="w-4 h-4 text-accent-600 flex-shrink-0 mt-0.5" />
                  <div><p className="text-xs font-semibold text-accent-700 mb-0.5">Action Items</p><p className="text-sm text-earth-600 whitespace-pre-wrap">{note.action_items}</p></div>
                </div>
              )}
              {note.participants_summary && (
                <div><p className="text-xs font-semibold text-earth-500 mb-0.5">Participants Summary</p><p className="text-sm text-earth-600">{note.participants_summary}</p></div>
              )}
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

function NoteFormModal({ meetingId, userId, onClose, onSaved }: {
  meetingId: string; userId?: string; onClose: () => void; onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    what_worked_well: '', challenges: '', what_can_be_done_better: '',
    key_decisions: '', action_items: '', participants_summary: '', status: 'draft' as 'draft' | 'published',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const { error: insertError } = await supabase.from('reflection_notes').insert({
      meeting_id: meetingId, recorded_by: userId,
      what_worked_well: form.what_worked_well || null,
      challenges: form.challenges || null,
      what_can_be_done_better: form.what_can_be_done_better || null,
      key_decisions: form.key_decisions || null,
      action_items: form.action_items || null,
      participants_summary: form.participants_summary || null,
      status: form.status,
    });

    if (insertError) { setError(insertError.message); setSaving(false); return; }
    onSaved();
  };

  return (
    <div className="card p-4 space-y-4">
      <h4 className="font-bold text-earth-800">New Reflection Note</h4>
      {error && <div className="p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="label flex items-center gap-1.5"><CheckCircle className="w-4 h-4 text-success-600" /> What Worked Well</label>
          <textarea value={form.what_worked_well} onChange={(e) => setForm({ ...form, what_worked_well: e.target.value })} className="input" rows={2} placeholder="Successes and positive outcomes..." />
        </div>
        <div>
          <label className="label flex items-center gap-1.5"><AlertTriangle className="w-4 h-4 text-warning-600" /> Challenges</label>
          <textarea value={form.challenges} onChange={(e) => setForm({ ...form, challenges: e.target.value })} className="input" rows={2} placeholder="Difficulties encountered..." />
        </div>
        <div>
          <label className="label flex items-center gap-1.5"><Lightbulb className="w-4 h-4 text-info-600" /> What Can Be Done Better</label>
          <textarea value={form.what_can_be_done_better} onChange={(e) => setForm({ ...form, what_can_be_done_better: e.target.value })} className="input" rows={2} placeholder="Improvements and recommendations..." />
        </div>
        <div>
          <label className="label flex items-center gap-1.5"><Gavel className="w-4 h-4 text-brand-600" /> Key Decisions</label>
          <textarea value={form.key_decisions} onChange={(e) => setForm({ ...form, key_decisions: e.target.value })} className="input" rows={2} placeholder="Decisions made during the meeting..." />
        </div>
        <div>
          <label className="label flex items-center gap-1.5"><ListChecks className="w-4 h-4 text-accent-600" /> Action Items</label>
          <textarea value={form.action_items} onChange={(e) => setForm({ ...form, action_items: e.target.value })} className="input" rows={2} placeholder="Tasks to follow up on..." />
        </div>
        <div>
          <label className="label">Participants Summary</label>
          <input value={form.participants_summary} onChange={(e) => setForm({ ...form, participants_summary: e.target.value })} className="input" placeholder="e.g. 8 staff, 3 partners attended" />
        </div>
        <div>
          <label className="label">Status</label>
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as 'draft' | 'published' })} className="input">
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save Notes'}</button>
        </div>
      </form>
    </div>
  );
}
