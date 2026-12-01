'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { hasRole, useAuth } from '@/lib/AuthContext';
import Spinner from '@/components/ui/Spinner';
import EmptyState from '@/components/ui/EmptyState';
import Button from '@/components/ui/Button';

const LOCKED = {
  brother: {
    title: 'Brothers only',
    description: "This page opens up once you're initiated.",
  },
  admin: {
    title: 'Admins only',
    description: 'Ask an officer if you need access to this page.',
  },
  alumniEditor: {
    title: 'Alumni editors only',
    description: 'Ask an admin to give you alumni editing on the People page.',
  },
  pledgeEd: {
    title: 'Pledge eds only',
    description: 'Ask an admin to make you a pledge ed on the People page.',
  },
  pledgeOnly: {
    title: 'Pledges only',
    description: 'This page shows a pledge their own 1:1 progress.',
  },
  default: {
    title: 'No access yet',
    description: "Your account doesn't have a role yet. Ask an admin to set one on the People page.",
  },
};

const SPECIAL = {
  alumniEditor: (user) => Boolean(user.canEditAlumni),
  pledgeEd: (user) => Boolean(user.canPledgeEd ?? (user.role === 'admin' || user.pledgeEd)),
  pledgeOnly: (user) => user.role === 'pledge',
};

const allowed = (user, role) => (SPECIAL[role] ? SPECIAL[role](user) : hasRole(user, role));

export default function ProtectedRoute({ children, role = 'pledge' }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && !user) {
      router.push(`/auth/login?from=${encodeURIComponent(pathname)}`);
    }
  }, [user, isLoading, router, pathname]);

  if (isLoading || !user) {
    return <Spinner className="flex-1 items-center" />;
  }

  if (!allowed(user, role)) {
    return (
      <div className="mx-auto w-full max-w-2xl flex-1 px-5 py-16 sm:px-8">
        <EmptyState {...(LOCKED[role] || LOCKED.default)} action={<Button href="/brothers" variant="outline">Browse brothers</Button>} />
      </div>
    );
  }

  return children;
}
