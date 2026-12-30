import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Field from '../components/common/Field';
import { useAuth } from '../context/AuthContext';
import AuthLayout from '../layouts/AuthLayout';
import { errorMessage } from '../services/api';

export default function LoginPage() {
  const { login } = useAuth();
  const location = useLocation();
  const [values, setValues] = useState({ identifier: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const change = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!values.identifier.trim() || !values.password) return setError('Enter your email or username and password.');
    setError('');
    setBusy(true);
    try {
      await login(values);
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to continue your conversations.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && (
          <p role="alert" className="rounded-xl bg-danger/10 px-3.5 py-2.5 text-sm font-medium text-danger">
            {error}
          </p>
        )}
        <Field label="Email or username" name="identifier" autoComplete="username" autoCapitalize="none" value={values.identifier} onChange={change} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" value={values.password} onChange={change} />
        <button className="btn-primary w-full" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      {/* Present only in the development build. */}
      {import.meta.env.DEV && (
        <div className="mt-4 rounded-xl border border-dashed border-line p-3 text-xs text-muted">
          <p className="mb-2">Demo accounts (after seeding):</p>
          <div className="flex gap-2">
            {['aarav', 'priya'].map((name) => (
              <button
                key={name}
                type="button"
                className="btn-secondary flex-1"
                onClick={() => setValues({ identifier: name, password: 'Demo@12345' })}
              >
                Use {name}
              </button>
            ))}
          </div>
        </div>
      )}
      <p className="mt-5 text-center text-sm text-muted">
        New to Connectify?{' '}
        <Link to="/register" state={location.state} className="font-bold text-brand-ink hover:underline">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
