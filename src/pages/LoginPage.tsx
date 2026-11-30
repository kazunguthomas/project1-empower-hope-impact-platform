import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types';
import { Mail, Lock, User, Eye, EyeOff, Loader2, ArrowLeft, CheckCircle } from 'lucide-react';

const ROLES: { value: UserRole; label: string }[] = [
  { value: 'super_admin', label: 'Super Admin' },
  { value: 'executive', label: 'Executive Management' },
  { value: 'program_manager', label: 'Program Manager' },
  { value: 'community_manager', label: 'Community Manager' },
  { value: 'finance_manager', label: 'Finance Manager' },
  { value: 'admin_manager', label: 'Admin Manager' },
  { value: 'operations_manager', label: 'Operations Manager' },
  { value: 'field_officer', label: 'Field Officer' },
  { value: 'mentor', label: 'Mentor' },
  { value: 'donor', label: 'Donor' },
  { value: 'beneficiary', label: 'Beneficiary' },
];

type Mode = 'login' | 'signup' | 'forgot' | 'reset';

function GoogleIcon() {
  return (
    <svg className="w-5 h-5" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

export function LoginPage() {
  const { signIn, signUp, signInWithGoogle, resetPassword, updatePassword, passwordRecovery, clearPasswordRecovery } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<UserRole>('beneficiary');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    if (window.location.hash.includes('reset') || passwordRecovery) {
      setMode('reset');
    }
  }, [passwordRecovery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    if (mode === 'login') {
      const { error } = await signIn(email, password);
      if (error) {
        setError(error);
        setLoading(false);
      }
    } else if (mode === 'signup') {
      if (password.length < 6) {
        setError('Password must be at least 6 characters');
        setLoading(false);
        return;
      }
      const { error } = await signUp(email, password, fullName, role);
      if (error) {
        setError(error);
        setLoading(false);
      }
    } else if (mode === 'forgot') {
      const { error } = await resetPassword(email);
      if (error) {
        setError(error);
      } else {
        setSuccess('Password reset link sent! Check your email inbox.');
      }
      setLoading(false);
    } else if (mode === 'reset') {
      if (password.length < 6) {
        setError('Password must be at least 6 characters');
        setLoading(false);
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match');
        setLoading(false);
        return;
      }
      const { error } = await updatePassword(password);
      if (error) {
        setError(error);
        setLoading(false);
      } else {
        setSuccess('Password updated successfully! Redirecting to sign in...');
        setLoading(false);
        setTimeout(() => switchMode('login'), 2000);
      }
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setGoogleLoading(true);
    const { error } = await signInWithGoogle();
    if (error) {
      if (error.includes('provider') || error.includes('not enabled') || error.includes('not found')) {
        setError('Google sign-in is not yet configured. Please use email and password, or contact your administrator to enable Google authentication.');
      } else {
        setError(error);
      }
      setGoogleLoading(false);
    }
  };

  const switchMode = (newMode: Mode) => {
    setMode(newMode);
    setError(null);
    setSuccess(null);
    if (newMode !== 'reset') {
      clearPasswordRecovery();
      if (window.location.hash.includes('reset')) {
        window.history.replaceState(null, '', window.location.pathname + '#/');
      }
    }
  };

  const heading = {
    login: 'Welcome back',
    signup: 'Create your account',
    forgot: 'Reset your password',
    reset: 'Set new password',
  }[mode];

  const subheading = {
    login: 'Sign in to access your dashboard',
    signup: 'Join the Empower Hope platform',
    forgot: 'Enter your email and we\'ll send you a reset link',
    reset: 'Enter your new password below',
  }[mode];

  return (
    <div className="min-h-screen flex">
      {/* Left panel - Brand */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-earth-900 via-accent-800 to-earth-800 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <svg className="w-full h-full" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="0.5" />
              </pattern>
            </defs>
            <rect width="200" height="200" fill="url(#grid)" />
          </svg>
        </div>
        <div className="relative z-10 flex flex-col justify-center px-12 xl:px-20 text-white">
          <div className="flex items-center gap-3 mb-8">
            <img src="/empower-hope-logo.svg" alt="Empower Hope" className="h-14 w-auto" />
          </div>
          <h2 className="text-4xl xl:text-5xl font-bold font-display leading-tight mb-4 text-brand-100">
            Impact Intelligence Platform
          </h2>
          <p className="text-lg text-earth-100 leading-relaxed mb-8 max-w-md">
            One intelligent ecosystem for managing beneficiaries, programs, donors, and measuring real impact.
          </p>
          <div className="space-y-3">
            {[
              'AI-powered decision support and predictive analytics',
              'Comprehensive beneficiary and program management',
              'Transparent donor reporting and impact measurement',
              'Mobile field data collection with offline support',
            ].map((item) => (
              <div key={item} className="flex items-center gap-3 text-earth-100">
                <div className="w-1.5 h-1.5 bg-brand-500 rounded-full" />
                <span className="text-sm">{item}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right panel - Form */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 bg-white">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex flex-col items-center gap-3 mb-8">
            <img src="/empower-hope-logo.svg" alt="Empower Hope" className="h-12 w-auto" />
            <p className="text-earth-500 text-xs text-center">Empower Hope Kenya — Impact Intelligence Platform</p>
          </div>

          {mode !== 'login' && mode !== 'signup' && (
            <button
              onClick={() => switchMode('login')}
              className="flex items-center gap-1.5 text-sm text-earth-500 hover:text-earth-700 mb-4 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> Back to sign in
            </button>
          )}

          <h2 className="text-2xl font-bold text-earth-800 mb-1">{heading}</h2>
          <p className="text-earth-500 text-sm mb-6">{subheading}</p>

          {error && (
            <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-4 p-3 bg-success-50 border border-success-200 rounded-lg text-sm text-success-700 flex items-start gap-2">
              <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <>
                <div>
                  <label className="label">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="input pl-10"
                      placeholder="Jane Doe"
                    />
                  </div>
                </div>
                <div>
                  <label className="label">Role</label>
                  <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className="input">
                    {ROLES.map((r) => (
                      <option key={r.value} value={r.value}>{r.label}</option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="label">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input pl-10"
                  placeholder="you@empowerhope.org"
                />
              </div>
            </div>

            {(mode === 'login' || mode === 'signup' || mode === 'reset') && (
              <div>
                <div className="flex items-center justify-between">
                  <label className="label">Password</label>
                  {(mode === 'login') && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs text-brand-600 font-medium hover:text-brand-700 mb-1.5"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input pl-10 pr-10"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-earth-400 hover:text-earth-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'reset' && (
              <div>
                <label className="label">Confirm New Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="input pl-10 pr-10"
                    placeholder="••••••••"
                  />
                </div>
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                mode === 'login' ? 'Sign In' :
                mode === 'signup' ? 'Create Account' :
                mode === 'forgot' ? 'Send Reset Link' : 'Reset Password'
              )}
            </button>
          </form>

          {/* Google Sign-In */}
          {(mode === 'login' || mode === 'signup') && (
            <>
              <div className="relative my-5">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-earth-200" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="bg-white px-3 text-earth-400">or continue with</span>
                </div>
              </div>

              <button
                onClick={handleGoogle}
                disabled={googleLoading}
                className="w-full flex items-center justify-center gap-3 px-4 py-2.5 bg-white text-earth-700 font-medium rounded-lg border border-earth-200 hover:bg-earth-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {googleLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <GoogleIcon />}
                {mode === 'login' ? 'Sign in with Google' : 'Sign up with Google'}
              </button>
            </>
          )}

          {mode === 'login' || mode === 'signup' ? (
            <p className="text-center text-sm text-earth-500 mt-6">
              {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
              <button
                onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}
                className="text-brand-600 font-semibold hover:text-brand-700"
              >
                {mode === 'login' ? 'Sign up' : 'Sign in'}
              </button>
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
