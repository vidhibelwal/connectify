import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const KEY = 'connectify:settings';
const defaults = { theme: 'light', toasts: true, browser: false };
const SettingsContext = createContext(null);
export const useSettings = () => useContext(SettingsContext);

function load() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return defaults;
  }
}

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(load);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      // Storage can be unavailable in private windows; the settings then last for this visit.
    }
  }, [settings]);

  const value = useMemo(
    () => ({ settings, update: (patch) => setSettings((s) => ({ ...s, ...patch })) }),
    [settings],
  );
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}
