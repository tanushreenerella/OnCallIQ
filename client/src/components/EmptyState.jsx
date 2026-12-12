import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ClipboardCheck } from 'lucide-react';

const SETUP_PAGES = {
  services: { to: '/setup', action: 'Add a service in Setup' },
  'a rotation': { to: '/setup', action: 'Create a rotation in Setup' },
  'escalation policies': { to: '/setup', action: 'Add a policy in Setup' },
  members: { to: '/members', action: 'Add members' },
};

// `needs` names the missing setup (a SETUP_PAGES key): admins get a link to the
// page that fixes it, engineers are told to ask their admin.
export default function EmptyState({ message = 'Nothing here yet.', needs }) {
  const { user } = useAuth();
  const page = SETUP_PAGES[needs];

  return (
    <div className="empty-state">
      <ClipboardCheck size={22} strokeWidth={1.7} aria-hidden="true" />
      <span>{message}</span>
      {page && (
        <>
          {' '}
          {user?.role === 'admin' ? <Link to={page.to}>{page.action}</Link> : <span>Ask your admin to set up {needs}.</span>}
        </>
      )}
    </div>
  );
}
