import { useState } from 'react';
import toast from 'react-hot-toast';
import api, { errorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { checkName, checkUsername, compact } from '../../utils/validation';
import AvatarPicker from '../common/AvatarPicker';
import Field from '../common/Field';

export default function ProfileForm() {
  const { user, setUser } = useAuth();
  const [values, setValues] = useState({ name: user.name, username: user.username, bio: user.bio });
  // undefined: keep the current photo, null: remove it, object: upload a new one.
  const [photo, setPhoto] = useState(undefined);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const field = (name) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (e) => setValues((v) => ({ ...v, [name]: e.target.value })),
  });

  const submit = async (e) => {
    e.preventDefault();
    const found = compact({ name: checkName(values.name), username: checkUsername(values.username) });
    setErrors(found);
    if (Object.keys(found).length) return;
    const form = new FormData();
    Object.entries(values).forEach(([key, value]) => form.set(key, value));
    if (photo) form.set('avatar', photo.blob, 'avatar.jpg');
    if (photo === null) form.set('removeAvatar', 'true');
    setSaving(true);
    try {
      const { data } = await api.put('/users/profile', form);
      const saved = data.data.user;
      setUser(saved);
      setValues({ name: saved.name, username: saved.username, bio: saved.bio });
      setPhoto(undefined);
      toast.success('Profile updated');
    } catch (error) {
      setErrors(error.response?.data?.errors || {});
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card space-y-4" onSubmit={submit} noValidate>
      <div>
        <h2 className="font-bold">Profile</h2>
        <p className="text-xs break-all text-muted">{user.email} (only you can see this)</p>
      </div>
      <AvatarPicker
        user={photo === null ? { ...user, avatar: '' } : user}
        preview={photo?.preview}
        onPick={setPhoto}
        onRemove={() => setPhoto(user.avatar ? null : undefined)}
      />
      <Field label="Full name" maxLength={50} autoComplete="name" {...field('name')} />
      <Field label="Username" maxLength={20} autoComplete="username" {...field('username')} />
      <Field label={`Bio (${values.bio.length}/160)`} multiline rows={3} maxLength={160} {...field('bio')} />
      <button className="btn-primary" disabled={saving}>
        {saving ? 'Saving…' : 'Save changes'}
      </button>
    </form>
  );
}
