import React from 'react';
import { Button } from '@/components/ui/button';
import { auth, googleProvider, signInWithPopup } from '@/src/lib/firebase';
import { GoogleAuthProvider } from 'firebase/auth';
import { useAuthState } from 'react-firebase-hooks/auth';
import { Youtube, LogOut, User as UserIcon, LayoutDashboard } from 'lucide-react';
import { motion } from 'motion/react';

export default function Navbar({ 
  currentView, 
  onViewChange 
}: { 
  currentView?: 'workspace' | 'account';
  onViewChange?: (view: 'workspace' | 'account') => void;
}) {
  const [user] = useAuthState(auth);

  const login = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        sessionStorage.setItem('youtube_access_token', credential.accessToken);
      }
    } catch (error) {
      console.error('Login failed', error);
    }
  };
  const logout = () => auth.signOut();

  return (
    <nav className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="flex items-center gap-2 cursor-pointer"
          onClick={() => onViewChange?.('workspace')}
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-none bg-primary text-primary-foreground">
            <Youtube className="h-6 w-6" />
          </div>
          <span className="logo-text text-xl">YT.AUTOMATION.AI</span>
        </motion.div>

        <div className="flex items-center gap-4">
          {user ? (
            <>
              <div className="hidden md:flex items-center gap-2 mr-2">
                <Button 
                  variant={currentView === 'workspace' ? 'secondary' : 'ghost'} 
                  size="sm" 
                  className="gap-2 uppercase tracking-wider text-[10px] font-bold rounded-none"
                  onClick={() => onViewChange?.('workspace')}
                >
                  <LayoutDashboard className="h-3 w-3" />
                  Workspace
                </Button>
                <Button 
                  variant={currentView === 'account' ? 'secondary' : 'ghost'} 
                  size="sm" 
                  className="gap-2 uppercase tracking-wider text-[10px] font-bold rounded-none"
                  onClick={() => onViewChange?.('account')}
                >
                  <UserIcon className="h-3 w-3" />
                  Account
                </Button>
              </div>
              <div className="flex items-center gap-3 pl-4 border-l border-muted">
                <div className="flex flex-col items-end">
                  <span className="text-[11px] font-bold uppercase tracking-tight">{user.displayName}</span>
                  <span className="status-label">Pro_Access</span>
                </div>
                {user.photoURL ? (
                  <img src={user.photoURL} alt="Avatar" className="h-8 w-8 rounded-none border border-muted" referrerPolicy="no-referrer" />
                ) : (
                  <div className="h-8 w-8 rounded-none bg-muted flex items-center justify-center">
                    <UserIcon className="h-4 w-4" />
                  </div>
                )}
                <Button variant="ghost" size="icon" onClick={logout} title="Logout" className="hover:text-primary">
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            </>
          ) : (
            <Button onClick={login} className="cta-button h-10 px-6 py-0">
              Access System
            </Button>
          )}
        </div>
      </div>
    </nav>
  );
}
