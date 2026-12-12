import { redirect } from 'next/navigation';

// Redirect root to dashboard (or login if not authed — handled by middleware)
export default function Home() {
  redirect('/dashboard');
}
