import { useState, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from '../components/Loading';
import { ROLE_LABELS, DEPARTMENT_LABELS } from '../types';
import {
  User, Mail, Phone, MapPin, Calendar, Lock, Camera, Save,
  CheckCircle, AlertCircle, Loader2, Shield, Heart
} from 'lucide-react';

export function ProfileSettingsPage() {
  const { profile, user, refreshProfile, updatePassword, signOut } = useAuth();
  const [activeTab, setActiveTab] = useState<'profile' | 'security'>('profile');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [form, setForm] = useState({
    full_name: profile?.full_name || '',
    phone: profile?.phone || '',
    date_of_birth: profile?.date_of_birth || '',
    gender: profile?.gender || '',
    location: profile?.location || '',
    avatar_url: profile?.avatar_url || '',
  });

  const [pwForm, setPwForm] = useState({ newPassword: '', confirmPassword: '' });
  const [savingPw, setSavingPw] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!profile) return <PageLoader />;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);

    const { error } = await supabase.from('profiles').update({
      full_name: form.full_name,
      phone: form.phone || null,
      date_of_birth: form.date_of_birth || null,
      gender: form.gender || null,
      location: form.location || null,
      avatar_url: form.avatar_url || null,
    }).eq('id', profile.id);

    if (error) {
      setProfileMsg({ type: 'error', text: error.message });
    } else {
      setProfileMsg({ type: 'success', text: 'Profile updated successfully.' });
      await refreshProfile();
    }
    setSavingProfile(false);
  };

  const handleAvatarUpload = async (file: File) => {
    if (!user) return;
    setProfileMsg(null);

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `avatar-${user.id}-${Date.now()}.${fileExt}`;
      const filePath = `avatars/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('profile-avatars')
        .upload(filePath, file);

      if (uploadError) {
        // If bucket doesn't exist, fall back to reading the file as a data URL
        if (uploadError.message.includes('Bucket not found') || uploadError.message.includes('not found')) {
          const reader = new FileReader();
          reader.onloadend = async () => {
            const dataUrl = reader.result as string;
            setForm((prev) => ({ ...prev, avatar_url: dataUrl }));
            const { error } = await supabase.from('profiles').update({ avatar_url: dataUrl }).eq('id', profile.id);
            if (error) {
              setProfileMsg({ type: 'error', text: error.message });
            } else {
              setProfileMsg({ type: 'success', text: 'Avatar updated.' });
              await refreshProfile();
            }
          };
          reader.readAsDataURL(file);
          return;
        }
        throw uploadError;
      }

      const { data: urlData } = supabase.storage.from('profile-avatars').getPublicUrl(filePath);
      const publicUrl = urlData.publicUrl;

      setForm((prev) => ({ ...prev, avatar_url: publicUrl }));
      const { error } = await supabase.from('profiles').update({ avatar_url: publicUrl }).eq('id', profile.id);
      if (error) throw error;

      setProfileMsg({ type: 'success', text: 'Avatar updated successfully.' });
      await refreshProfile();
    } catch (err) {
      setProfileMsg({ type: 'error', text: err instanceof Error ? err.message : 'Failed to upload avatar.' });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);

    if (pwForm.newPassword.length < 6) {
      setPwMsg({ type: 'error', text: 'Password must be at least 6 characters.' });
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwMsg({ type: 'error', text: 'Passwords do not match.' });
      return;
    }

    setSavingPw(true);
    const { error } = await updatePassword(pwForm.newPassword);
    if (error) {
      setPwMsg({ type: 'error', text: error });
    } else {
      setPwMsg({ type: 'success', text: 'Password updated successfully.' });
      setPwForm({ newPassword: '', confirmPassword: '' });
    }
    setSavingPw(false);
  };

  const avatar = form.avatar_url || profile.avatar_url;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-earth-800">Profile Settings</h1>
        <p className="text-earth-500 text-sm mt-0.5">Manage your account, personal information, and security settings</p>
      </div>

      {/* Profile header card */}
      <div className="card p-6">
        <div className="flex items-center gap-5">
          <div className="relative group">
            <div className="w-20 h-20 rounded-full overflow-hidden bg-brand-100 flex items-center justify-center">
              {avatar ? (
                <img src={avatar} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <span className="text-2xl font-bold text-brand-600">{profile.full_name.charAt(0).toUpperCase()}</span>
              )}
            </div>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="absolute -bottom-1 -right-1 w-8 h-8 bg-brand-600 text-white rounded-full flex items-center justify-center shadow-md hover:bg-brand-700 transition-colors"
              title="Change avatar"
            >
              <Camera className="w-4 h-4" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleAvatarUpload(file);
              }}
            />
          </div>
          <div>
            <h2 className="text-xl font-bold text-earth-800">{profile.full_name}</h2>
            <p className="text-sm text-earth-500">{profile.email}</p>
            <div className="flex items-center gap-2 mt-2">
              <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 bg-brand-50 px-2.5 py-1 rounded-full">
                <Shield className="w-3 h-3" />
                {ROLE_LABELS[profile.role]}
              </span>
              {profile.department && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-accent-700 bg-accent-50 px-2.5 py-1 rounded-full">
                  {DEPARTMENT_LABELS[profile.department as keyof typeof DEPARTMENT_LABELS]}
                </span>
              )}
              <span className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full ${profile.is_active ? 'text-success-700 bg-success-50' : 'text-error-700 bg-error-50'}`}>
                <Heart className="w-3 h-3" />
                {profile.is_active ? 'Active' : 'Inactive'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-earth-100">
        {([
          { key: 'profile' as const, label: 'Personal Info', icon: <User className="w-4 h-4" /> },
          { key: 'security' as const, label: 'Security', icon: <Lock className="w-4 h-4" /> },
        ]).map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              activeTab === tab.key
                ? 'text-brand-700 border-b-2 border-brand-600'
                : 'text-earth-500 hover:text-earth-700'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Profile tab */}
      {activeTab === 'profile' && (
        <div className="card p-6">
          {profileMsg && (
            <div className={`mb-4 p-3 rounded-lg text-sm flex items-start gap-2 ${
              profileMsg.type === 'success'
                ? 'bg-success-50 border border-success-200 text-success-700'
                : 'bg-error-50 border border-error-200 text-error-700'
            }`}>
              {profileMsg.type === 'success' ? <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />}
              <span>{profileMsg.text}</span>
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-5">
            <div>
              <label className="label">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
                <input
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="input pl-10"
                  placeholder="Your full name"
                />
              </div>
            </div>

            <div>
              <label className="label">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
                <input
                  value={profile.email}
                  disabled
                  className="input pl-10 bg-earth-50 text-earth-500 cursor-not-allowed"
                />
              </div>
              <p className="text-xs text-earth-400 mt-1">Email cannot be changed. Contact an administrator if needed.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="label">Phone</label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="input pl-10"
                    placeholder="+254..."
                  />
                </div>
              </div>

              <div>
                <label className="label">Date of Birth</label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
                  <input
                    type="date"
                    value={form.date_of_birth}
                    onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                    className="input pl-10"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="label">Gender</label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="input"
                >
                  <option value="">Prefer not to say</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <label className="label">Location</label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
                  <input
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    className="input pl-10"
                    placeholder="City, County"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="label">Role</label>
              <input
                value={ROLE_LABELS[profile.role]}
                disabled
                className="input bg-earth-50 text-earth-500 cursor-not-allowed"
              />
              <p className="text-xs text-earth-400 mt-1">Role is managed by administrators.</p>
            </div>

            <div className="flex justify-end pt-2">
              <button type="submit" disabled={savingProfile} className="btn-primary">
                {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Security tab */}
      {activeTab === 'security' && (
        <div className="space-y-5">
          {/* Change password */}
          <div className="card p-6">
            <div className="flex items-center gap-2 mb-4">
              <Lock className="w-5 h-5 text-brand-600" />
              <h3 className="font-bold text-earth-800">Change Password</h3>
            </div>

            {pwMsg && (
              <div className={`mb-4 p-3 rounded-lg text-sm flex items-start gap-2 ${
                pwMsg.type === 'success'
                  ? 'bg-success-50 border border-success-200 text-success-700'
                  : 'bg-error-50 border border-error-200 text-error-700'
              }`}>
                {pwMsg.type === 'success' ? <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />}
                <span>{pwMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="label">New Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
                  <input
                    type="password"
                    required
                    value={pwForm.newPassword}
                    onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                    className="input pl-10"
                    placeholder="••••••••"
                  />
                </div>
              </div>
              <div>
                <label className="label">Confirm New Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
                  <input
                    type="password"
                    required
                    value={pwForm.confirmPassword}
                    onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                    className="input pl-10"
                    placeholder="••••••••"
                  />
                </div>
              </div>
              <div className="flex justify-end pt-1">
                <button type="submit" disabled={savingPw} className="btn-primary">
                  {savingPw ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                  Update Password
                </button>
              </div>
            </form>
          </div>

          {/* Account info */}
          <div className="card p-6">
            <div className="flex items-center gap-2 mb-4">
              <Shield className="w-5 h-5 text-brand-600" />
              <h3 className="font-bold text-earth-800">Account Information</h3>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between py-2 border-b border-earth-100">
                <span className="text-earth-500">Account ID</span>
                <span className="font-mono text-xs text-earth-700">{profile.id.slice(0, 8)}...</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-earth-100">
                <span className="text-earth-500">Member Since</span>
                <span className="text-earth-700">{new Date(profile.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-earth-100">
                <span className="text-earth-500">Last Updated</span>
                <span className="text-earth-700">{new Date(profile.updated_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              </div>
              {profile.last_login_at && (
                <div className="flex items-center justify-between py-2 border-b border-earth-100">
                  <span className="text-earth-500">Last Login</span>
                  <span className="text-earth-700">{new Date(profile.last_login_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                </div>
              )}
              <div className="flex items-center justify-between py-2">
                <span className="text-earth-500">Account Status</span>
                <span className={`badge ${profile.is_active ? 'bg-success-100 text-success-700 border-success-200' : 'bg-error-100 text-error-700 border-error-200'}`}>
                  {profile.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>
            </div>
          </div>

          {/* Danger zone */}
          <div className="card p-6 border-error-200">
            <div className="flex items-center gap-2 mb-3">
              <AlertCircle className="w-5 h-5 text-error-600" />
              <h3 className="font-bold text-earth-800">Sign Out</h3>
            </div>
            <p className="text-sm text-earth-500 mb-4">Sign out of your account on this device.</p>
            <button onClick={signOut} className="btn-danger">
              Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
