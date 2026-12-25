import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { APP_NAME } from '@ai-review/shared';
import { useAuth } from '../lib/auth';

function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F7F9FC] px-4 py-12 text-[#16213A]">
      <div className="mx-auto max-w-md">
        <Link to="/" className="text-base font-semibold tracking-tight text-[#16213A]">
          {APP_NAME}
        </Link>
        <div className="mt-6 rounded-[4px] border border-[#D9DEE8] bg-white p-6">
          <h1 className="text-xl font-semibold text-[#16213A]">{title}</h1>
          <div className="mt-5">{children}</div>
        </div>
      </div>
    </div>
  );
}

function PasswordInput({
  id,
  label,
  value,
  onChange,
  minLength,
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  minLength?: number;
  autoComplete?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-[#16213A]">
        {label}
      </label>
      <div className="relative mt-1">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required
          minLength={minLength}
          autoComplete={autoComplete}
          className="min-h-[44px] w-full rounded-[6px] border border-[#D9DEE8] bg-white px-3 pr-11 text-sm text-[#16213A]"
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? 'Hide password' : 'Show password'}
          className="absolute right-1 top-1/2 flex min-h-[36px] min-w-[36px] -translate-y-1/2 items-center justify-center rounded-[4px] text-[#5A6478] hover:text-[#16213A]"
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

export function SignupPage() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      const res = await signUp(name.trim(), email.trim(), password);
      if (res.needsEmailConfirmation) {
        setCheckEmail(true);
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account');
    } finally {
      setBusy(false);
    }
  };

  if (checkEmail) {
    return (
      <AuthShell title="Check your email">
        <p className="text-sm text-[#5A6478]">
          We sent a confirmation link to <strong>{email}</strong>. Open the link to activate your
          account, then log in.
        </p>
        <Link
          to="/login"
          className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center rounded-[6px] bg-[#3446C8] px-4 text-sm font-medium text-white"
        >
          Go to log in
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Create account">
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label htmlFor="signup-name" className="block text-sm font-medium text-[#16213A]">
            Name
          </label>
          <input
            id="signup-name"
            type="text"
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 min-h-[44px] w-full rounded-[6px] border border-[#D9DEE8] bg-white px-3 text-sm"
          />
        </div>
        <div>
          <label htmlFor="signup-email" className="block text-sm font-medium text-[#16213A]">
            Email
          </label>
          <input
            id="signup-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            className="mt-1 min-h-[44px] w-full rounded-[6px] border border-[#D9DEE8] bg-white px-3 text-sm"
          />
        </div>
        <PasswordInput
          id="signup-password"
          label="Password (min 8 characters)"
          value={password}
          onChange={setPassword}
          minLength={8}
          autoComplete="new-password"
        />
        {error && (
          <p role="alert" className="text-sm text-[#B3261E]">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="min-h-[44px] w-full rounded-[6px] bg-[#3446C8] px-4 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
        >
          {busy ? 'Creating account...' : 'Create free account'}
        </button>
      </form>
      <p className="mt-4 text-sm text-[#5A6478]">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-[#3446C8] hover:underline">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email.trim(), password);
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid email or password');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Log in">
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="block text-sm font-medium text-[#16213A]">
            Email
          </label>
          <input
            id="login-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            className="mt-1 min-h-[44px] w-full rounded-[6px] border border-[#D9DEE8] bg-white px-3 text-sm"
          />
        </div>
        <PasswordInput
          id="login-password"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
        />
        {error && (
          <p role="alert" className="text-sm text-[#B3261E]">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="min-h-[44px] w-full rounded-[6px] bg-[#3446C8] px-4 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
        >
          {busy ? 'Logging in...' : 'Log in'}
        </button>
      </form>
      <div className="mt-4 flex items-center justify-between text-sm text-[#5A6478]">
        <Link to="/forgot-password" className="text-[#3446C8] hover:underline">
          Forgot password?
        </Link>
        <Link to="/signup" className="text-[#3446C8] hover:underline">
          Create account
        </Link>
      </div>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await requestPasswordReset(email.trim());
    } finally {
      // Do not reveal whether an email is registered
      setSent(true);
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <AuthShell title="Check your email">
        <p className="text-sm text-[#5A6478]">
          If an account exists for <strong>{email}</strong>, we sent a password reset link.
        </p>
        <Link
          to="/login"
          className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center rounded-[6px] border border-[#D9DEE8] bg-white px-4 text-sm font-medium text-[#16213A]"
        >
          Back to log in
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Reset password">
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label htmlFor="forgot-email" className="block text-sm font-medium text-[#16213A]">
            Email
          </label>
          <input
            id="forgot-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 min-h-[44px] w-full rounded-[6px] border border-[#D9DEE8] bg-white px-3 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="min-h-[44px] w-full rounded-[6px] bg-[#3446C8] px-4 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
        >
          {busy ? 'Sending...' : 'Send reset link'}
        </button>
      </form>
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const { updatePassword } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      await updatePassword(password);
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Set new password">
      <form onSubmit={onSubmit} className="space-y-4">
        <PasswordInput
          id="reset-password"
          label="New password (min 8 characters)"
          value={password}
          onChange={setPassword}
          minLength={8}
          autoComplete="new-password"
        />
        {error && (
          <p role="alert" className="text-sm text-[#B3261E]">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="min-h-[44px] w-full rounded-[6px] bg-[#3446C8] px-4 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
        >
          {busy ? 'Saving...' : 'Update password'}
        </button>
      </form>
    </AuthShell>
  );
}
