import { Eye, EyeOff } from 'lucide-react';
import { useId, useState } from 'react';

export default function Field({ label, error, type = 'text', multiline = false, ...props }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';
  const Tag = multiline ? 'textarea' : 'input';

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <div className="relative">
        <Tag
          id={id}
          type={multiline ? undefined : isPassword && visible ? 'text' : type}
          className={`input ${isPassword ? 'pr-12' : ''} ${multiline ? 'resize-none py-2.5' : ''} ${error ? '!border-danger' : ''}`}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            className="icon-btn absolute top-0.5 right-0.5"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Hide password' : 'Show password'}
          >
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
