import { Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import EmptyState from '../components/common/EmptyState';

export default function NotFoundPage() {
  return (
    <div className="grid h-full place-items-center">
      <EmptyState icon={Compass} title="Page not found">
        <p>That link doesn’t lead anywhere.</p>
        <Link to="/" className="btn-primary mt-4">
          Go home
        </Link>
      </EmptyState>
    </div>
  );
}
