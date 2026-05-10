import React from 'react';
import Layout from './components/Layout';
import Hero from './components/Hero';
import Dashboard from './components/Dashboard';
import UserAccountDashboard from './components/UserAccountDashboard';
import { auth } from './lib/firebase';
import { useAuthState } from 'react-firebase-hooks/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './lib/firebase';

export default function App() {
  const [user, loading] = useAuthState(auth);
  const [currentView, setCurrentView] = React.useState<'workspace' | 'account'>('workspace');

  React.useEffect(() => {
    const syncUser = async () => {
      if (user) {
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);
        
        if (!userSnap.exists()) {
          // Initialize user with default credits and plan
          await setDoc(userRef, {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            photoURL: user.photoURL,
            plan: 'free',
            credits: 50,
            createdAt: serverTimestamp()
          });
        }
      }
    };
    syncUser();
  }, [user]);

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-background">
        <div className="animate-pulse flex flex-col items-center gap-4">
          <div className="h-12 w-12 rounded-xl bg-primary/20" />
          <div className="h-4 w-32 bg-muted rounded" />
        </div>
      </div>
    );
  }

  return (
    <Layout currentView={currentView} onViewChange={setCurrentView}>
      {user ? (
        currentView === 'workspace' ? <Dashboard /> : <UserAccountDashboard />
      ) : (
        <Hero />
      )}
    </Layout>
  );
}
