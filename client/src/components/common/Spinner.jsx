import { LoaderCircle } from 'lucide-react';

export default function Spinner({ label = 'Loading', className = 'size-6' }) {
  return (
    <span role="status" className="inline-flex items-center justify-center text-brand">
      <LoaderCircle className={`animate-spin ${className}`} />
      <span className="sr-only">{label}</span>
    </span>
  );
}
