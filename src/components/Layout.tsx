import React from 'react';
import { Toaster } from '@/components/ui/sonner';
import Navbar from './Navbar';

export default function Layout({ 
  children, 
  currentView, 
  onViewChange 
}: { 
  children: React.ReactNode;
  currentView?: 'workspace' | 'account';
  onViewChange?: (view: 'workspace' | 'account') => void;
}) {
  return (
    <div className="min-h-screen bg-background font-sans antialiased">
      <Navbar currentView={currentView} onViewChange={onViewChange} />
      <main>{children}</main>
      <Toaster position="top-right" />
    </div>
  );
}
