import type { Metadata } from 'next';
import { AdminSeoClient } from './client';

export const metadata: Metadata = {
  title: 'سئو و اتوماسیون | پنل مدیریت',
  robots: { index: false, follow: false },
};

export default function AdminSeoPage() {
  return <AdminSeoClient />;
}
