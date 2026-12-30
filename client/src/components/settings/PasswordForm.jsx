import { useState } from 'react';
import toast from 'react-hot-toast';
import api, { errorMessage } from '../../services/api';
import { checkPassword, compact } from '../../utils/validation';
import Field from '../common/Field';
import PasswordStrength from '../common/PasswordStrength';

const empty = { currentPassword: '', newPassword: '', confirmPassword: '' };

export default function PasswordForm() {
  const [values, setValues] = useState(empty);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const field = (name) => ({
    name,
    type: 'password',
    value: values[name],
    error: errors[name],
    onChange: (e) => setValues((v) => ({ ...v, [name]: e.target.value })),
  });

  const submit = async (e) => {
    e.preventDefault();
    const found = compact({
      currentPassword: values.currentPassword ? '' : 'Enter your current password.',
      newPassword: checkPassword(values.newPassword),
      confirmPassword: values.newPassword === values.confirmPassword ? '' : 'Passwords do not match.',
    });
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      const { data } = await api.put('/users/password', values);
      setValues(empty);
      toast.success(data.message);
    } catch (error) {
      setErrors(error.response?.data?.errors || {});
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card space-y-4" onSubmit={submit} noValidate>
      <h2 className="font-bold">Change password</h2>
      <Field label="Current password" autoComplete="current-password" {...field('currentPassword')} />
      <Field label="New password" autoComplete="new-password" {...field('newPassword')} />
      {values.newPassword && <PasswordStrength value={values.newPassword} />}
      <Field label="Confirm new password" autoComplete="new-password" {...field('confirmPassword')} />
      <button className="btn-primary" disabled={saving}>
        {saving ? 'Updating…' : 'Update password'}
      </button>
    </form>
  );
}
