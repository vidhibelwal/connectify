import { Check, Circle } from 'lucide-react';
import { passwordRules } from '../../utils/validation';

export default function PasswordStrength({ value }) {
  const passed = passwordRules.filter(([, test]) => test(value)).length;
  const color = passed === 4 ? 'bg-online' : passed >= 2 ? 'bg-amber-500' : 'bg-danger';
  return (
    <div>
      <div className="flex gap-1" role="meter" aria-label="Password strength" aria-valuemin={0} aria-valuemax={4} aria-valuenow={passed}>
        {passwordRules.map(([label], i) => (
          <span key={label} className={`h-1 flex-1 rounded-full ${i < passed ? color : 'bg-line'}`} />
        ))}
      </div>
      <ul className="mt-2 grid grid-cols-2 gap-1 text-xs">
        {passwordRules.map(([label, test]) => (
          <li key={label} className={`flex items-center gap-1.5 ${test(value) ? 'text-online' : 'text-muted'}`}>
            {test(value) ? <Check className="size-3.5" /> : <Circle className="size-3" />}
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}
