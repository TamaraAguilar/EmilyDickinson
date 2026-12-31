import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Workspace from '@/components/workspace';
import './journal.css';

export const metadata: Metadata = {
  title: { default: 'Dickinson Journal', template: '%s · Dickinson Journal' },
  description: 'Read and listen to the poems of Emily Dickinson.',
};

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><Workspace>{children}</Workspace></body></html>;
}
