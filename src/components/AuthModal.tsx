import { AlertCircle, Loader2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ApiClientError, loginUser, signupUser } from '../lib/api.ts';
import type { User } from '../types.ts';

interface AuthModalProps {
  isOpen: boolean;
  initialTab?: 'login' | 'signup';
  onClose: () => void;
  onAuthenticated: (user: User, token: string) => void;
}

export function AuthModal({
  isOpen,
  initialTab = 'login',
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>(initialTab);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (mode === 'signup' && name.trim().length < 2) {
      setErrorMessage('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!email.trim()) {
      setErrorMessage('Please enter your email address.');
      return;
    }
    if (password.length < (mode === 'signup' ? 8 : 1)) {
      setErrorMessage(
        mode === 'signup'
          ? 'Password must be at least 8 characters long.'
          : 'Please enter your password.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const result =
        mode === 'signup'
          ? await signupUser({ name: name.trim(), email: email.trim(), password })
          : await loginUser({ email: email.trim(), password });

      onAuthenticated(result.user, result.token);
      setPassword('');
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Authentication failed. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#17251D]/60 p-4 backdrop-blur-xs"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-[#CFE3D6] bg-white p-6 shadow-xl dark:border-[#243D2E] dark:bg-[#122018]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close authentication dialog"
          className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-lg text-[#486053] hover:bg-[#EFF7F2] hover:text-[#17251D] dark:text-[#9CB5A6] dark:hover:bg-[#182A20] dark:hover:text-[#EDF6F0]"
        >
          <X className="h-4 w-4" />
        </button>

        <h2
          id="auth-modal-title"
          className="font-display text-xl font-extrabold text-[#17251D] dark:text-[#EDF6F0]"
        >
          {mode === 'login' ? 'Sign in to your account' : 'Create your account'}
        </h2>
        <p className="mt-1 text-sm text-[#486053] dark:text-[#9CB5A6]">
          {mode === 'login'
            ? 'Access your saved summaries across sessions.'
            : 'Save, search, and review your generated summaries securely.'}
        </p>

        <div className="mt-5 grid grid-cols-2 rounded-xl border border-[#CFE3D6] bg-[#EFF7F2] p-1 dark:border-[#243D2E] dark:bg-[#0C1510]">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMessage(null);
            }}
            className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
              mode === 'login'
                ? 'bg-[#269442] text-white shadow-xs'
                : 'text-[#486053] hover:text-[#17251D] dark:text-[#9CB5A6]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setErrorMessage(null);
            }}
            className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
              mode === 'signup'
                ? 'bg-[#269442] text-white shadow-xs'
                : 'text-[#486053] hover:text-[#17251D] dark:text-[#9CB5A6]'
            }`}
          >
            Sign Up
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {mode === 'signup' && (
            <div>
              <label
                htmlFor="auth-name"
                className="block text-xs font-semibold text-[#17251D] dark:text-[#EDF6F0]"
              >
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Sharma"
                className="mt-1 h-10 w-full rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/60 px-3 text-sm text-[#17251D] focus:border-[#269442] focus:bg-white focus:outline-none dark:border-[#243D2E] dark:bg-[#0C1510] dark:text-[#EDF6F0]"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-semibold text-[#17251D] dark:text-[#EDF6F0]"
            >
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@university.edu"
              className="mt-1 h-10 w-full rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/60 px-3 text-sm text-[#17251D] focus:border-[#269442] focus:bg-white focus:outline-none dark:border-[#243D2E] dark:bg-[#0C1510] dark:text-[#EDF6F0]"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-xs font-semibold text-[#17251D] dark:text-[#EDF6F0]"
            >
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              required
              minLength={mode === 'signup' ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'signup' ? 'Minimum 8 characters' : 'Enter your password'}
              className="mt-1 h-10 w-full rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/60 px-3 text-sm text-[#17251D] focus:border-[#269442] focus:bg-white focus:outline-none dark:border-[#243D2E] dark:bg-[#0C1510] dark:text-[#EDF6F0]"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#269442] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1E7A36] disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{mode === 'login' ? 'Signing in...' : 'Creating account...'}</span>
              </>
            ) : (
              <span>{mode === 'login' ? 'Sign In' : 'Create Account'}</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
