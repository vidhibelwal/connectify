import { Check, CheckCheck, CircleAlert, Clock } from 'lucide-react';

const icons = {
  sending: [Clock, 'Sending', ''],
  sent: [Check, 'Sent', ''],
  delivered: [CheckCheck, 'Delivered', ''],
  read: [CheckCheck, 'Read', 'text-read'],
  failed: [CircleAlert, 'Not sent', 'text-danger'],
};

export default function MessageStatus({ status }) {
  const [Icon, label, color] = icons[status] || icons.sent;
  return (
    <span className={`inline-flex shrink-0 ${color}`} title={label}>
      <Icon className="size-3.5" strokeWidth={2.5} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
