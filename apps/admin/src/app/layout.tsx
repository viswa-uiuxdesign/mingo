import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { AdminProvider } from '@/lib/admin-context';

import './globals.css';

export const metadata: Metadata = {
  title: 'MinGo Admin — Moderation & Operations',
  description: 'Internal moderation queue, user & plan operations, and product analytics for MinGo.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <AdminProvider>{children}</AdminProvider>
      </body>
    </html>
  );
}
