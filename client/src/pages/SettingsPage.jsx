import { ArrowLeft, LogOut, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import PasswordForm from '../components/settings/PasswordForm';
import ProfileForm from '../components/settings/ProfileForm';
import Toggle from '../components/settings/Toggle';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';

export default function SettingsPage() {
  const { logout } = useAuth();
  const { settings, update } = useSettings();
  const supported = 'Notification' in window;
  const [permission, setPermission] = useState(supported ? Notification.permission : 'unsupported');

  const toggleBrowser = async (on) => {
    if (!on) return update({ browser: false });
    const result = await Notification.requestPermission();
    setPermission(result);
    update({ browser: result === 'granted' });
    if (result === 'granted') toast.success('Browser notifications enabled');
    else toast.error('Notifications are blocked. Allow them in your browser’s site settings.');
  };

  return (
    <div className="scroll-area flex-1">
      <header className="sticky top-0 z-10 flex min-h-16 items-center gap-2 border-b border-line bg-surface px-2 sm:px-5">
        <Link to="/" className="icon-btn" aria-label="Back">
          <ArrowLeft className="size-5" />
        </Link>
        <h1 className="text-lg font-bold">Settings</h1>
      </header>
      <div className="mx-auto max-w-xl space-y-5 p-4 sm:p-6">
        <ProfileForm />
        <PasswordForm />

        <section className="card space-y-4">
          <h2 className="font-bold">Chat settings</h2>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Theme">
            {[
              ['light', 'Light', Sun],
              ['dark', 'Dark', Moon],
            ].map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                aria-pressed={settings.theme === value}
                onClick={() => update({ theme: value })}
                className={settings.theme === value ? 'btn-primary' : 'btn-secondary'}
              >
                <Icon className="size-4" /> {label}
              </button>
            ))}
          </div>
          <Toggle
            label="In-app notifications"
            description="Show a pop-up when a message arrives in another chat."
            checked={settings.toasts}
            onChange={(toasts) => update({ toasts })}
          />
          <Toggle
            label="Browser notifications"
            description={
              permission === 'unsupported'
                ? 'This browser does not support notifications.'
                : permission === 'denied'
                  ? 'Blocked in your browser’s site settings.'
                  : 'Notify me when Connectify is in the background.'
            }
            checked={settings.browser && permission === 'granted'}
            disabled={permission === 'unsupported'}
            onChange={toggleBrowser}
          />
        </section>

        <section className="card">
          <h2 className="mb-3 font-bold">Account</h2>
          <button type="button" className="btn-danger w-full" onClick={logout}>
            <LogOut className="size-4" /> Log out
          </button>
        </section>
      </div>
    </div>
  );
}
