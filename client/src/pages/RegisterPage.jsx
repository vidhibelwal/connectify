import { useState } from 'react';
import { Link } from 'react-router-dom';
import AvatarPicker from '../components/common/AvatarPicker';
import Field from '../components/common/Field';
import PasswordStrength from '../components/common/PasswordStrength';
import { useAuth } from '../context/AuthContext';
import AuthLayout from '../layouts/AuthLayout';
import { errorMessage } from '../services/api';
import { checkEmail, checkName, checkPassword, checkUsername, compact } from '../utils/validation';

export default function RegisterPage() {
  const { register } = useAuth();
  const [values, setValues] = useState({ name: '', username: '', email: '', password: '', confirmPassword: '' });
  const [photo, setPhoto] = useState(null);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const field = (name) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (e) => setValues((v) => ({ ...v, [name]: e.target.value })),
  });

  const submit = async (e) => {
    e.preventDefault();
    const found = compact({
      name: checkName(values.name),
      username: checkUsername(values.username),
      email: checkEmail(values.email),
      password: checkPassword(values.password),
      confirmPassword: values.password === values.confirmPassword ? '' : 'Passwords do not match.',
    });
    setErrors(found);
    setError('');
    if (Object.keys(found).length) return;
    const form = new FormData();
    Object.entries(values).forEach(([key, value]) => form.set(key, value));
    if (photo) form.set('avatar', photo.blob, 'avatar.jpg');
    setBusy(true);
    try {
      await register(form);
    } catch (failure) {
      setErrors(failure.response?.data?.errors || {});
      setError(errorMessage(failure));
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Create your account" subtitle="It takes less than a minute.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && (
          <p role="alert" className="rounded-xl bg-danger/10 px-3.5 py-2.5 text-sm font-medium text-danger">
            {error}
          </p>
        )}
        <AvatarPicker user={{ name: values.name || 'You' }} preview={photo?.preview} onPick={setPhoto} onRemove={() => setPhoto(null)} />
        <Field label="Full name" maxLength={50} autoComplete="name" {...field('name')} />
        <Field label="Username" maxLength={20} autoComplete="username" autoCapitalize="none" {...field('username')} />
        <Field label="Email address" type="email" maxLength={254} autoComplete="email" {...field('email')} />
        <Field label="Password" type="password" autoComplete="new-password" {...field('password')} />
        {values.password && <PasswordStrength value={values.password} />}
        <Field label="Confirm password" type="password" autoComplete="new-password" {...field('confirmPassword')} />
        <button className="btn-primary w-full" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="mt-5 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-bold text-brand-ink hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
