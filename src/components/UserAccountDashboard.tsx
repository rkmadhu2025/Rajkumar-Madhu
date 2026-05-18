import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Video, 
  CreditCard, 
  User, 
  Download, 
  Eye, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  Zap, 
  ArrowRight,
  Settings,
  History,
  Search
} from 'lucide-react';
import { motion } from 'motion/react';
import { auth, db } from '@/src/lib/firebase';
import { useAuthState } from 'react-firebase-hooks/auth';
import { collection, query, where, orderBy, doc, updateDoc } from 'firebase/firestore';
import { useCollectionData, useDocumentData } from 'react-firebase-hooks/firestore';
import { toast } from 'sonner';

export default function UserAccountDashboard() {
  const [user] = useAuthState(auth);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [displayName, setDisplayName] = useState(user?.displayName || '');

  const [searchTerm, setSearchTerm] = useState('');

  // Fetch Videos
  const videosQuery = query(
    collection(db, 'videos'),
    where('userId', '==', user?.uid),
    orderBy('createdAt', 'desc')
  );
  const [videos, loadingVideos] = useCollectionData(videosQuery);

  const filteredVideos = videos?.filter(video => 
    video.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    video.idea?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Fetch User Profile (credits/plan)
  const userDocRef = doc(db, 'users', user?.uid || 'anonymous');
  const [userData, loadingUserData] = useDocumentData(userDocRef);

  const handleUpdateProfile = async () => {
    if (!user) return;
    try {
      await updateDoc(userDocRef, { displayName });
      setIsEditingProfile(false);
      toast.success("Profile updated successfully");
    } catch (error) {
      toast.error("Failed to update profile");
      console.error(error);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-green-500/10 text-green-500 border-green-500/20 gap-1"><CheckCircle2 className="h-3 w-3" /> Completed</Badge>;
      case 'processing':
        return <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20 gap-1"><Clock className="h-3 w-3 animate-pulse" /> Processing</Badge>;
      case 'failed':
        return <Badge className="bg-red-500/10 text-red-500 border-red-500/20 gap-1"><AlertCircle className="h-3 w-3" /> Failed</Badge>;
      default:
        return <Badge variant="outline" className="gap-1"><History className="h-3 w-3" /> Draft</Badge>;
    }
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="text-3xl font-black uppercase tracking-tighter">Account Center</h1>
          <p className="status-label mt-1">Manage your generations and subscription</p>
        </motion.div>

        <div className="flex gap-4">
          <Card className="rounded-none border-muted bg-primary/5 px-6 py-2 flex items-center gap-4">
            <div className="text-right">
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground block leading-tight">Credits</span>
              <span className="text-xl font-black tracking-tighter">{userData?.credits ?? 0}</span>
            </div>
            <Zap className="h-6 w-6 text-primary fill-primary/20" />
          </Card>
          
          <Card className="rounded-none border-muted bg-muted/20 px-6 py-2 flex items-center gap-4">
             <div className="text-right">
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground block leading-tight">Current Plan</span>
              <span className="text-xl font-black tracking-tighter uppercase">{userData?.plan ?? 'Free'}</span>
            </div>
            <CreditCard className="h-6 w-6 text-muted-foreground" />
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Profile & Settings */}
        <div className="space-y-6">
          <Card className="status-card border-l-8 border-primary">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="uppercase font-black text-sm tracking-widest">Profile Details</CardTitle>
              <Settings className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div className="flex items-center gap-4 p-4 bg-muted/10 border border-muted/50 rounded-none">
                 {user?.photoURL ? (
                    <img src={user.photoURL} alt="Avatar" className="h-12 w-12 rounded-none border-2 border-primary" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="h-12 w-12 rounded-none bg-primary text-primary-foreground flex items-center justify-center font-black text-xl">
                      {user?.displayName?.charAt(0) || <User />}
                    </div>
                  )}
                  <div>
                    <p className="font-bold uppercase tracking-tight">{user?.displayName}</p>
                    <p className="text-xs text-muted-foreground">{user?.email}</p>
                  </div>
              </div>

              <div className="space-y-4 pt-2">
                <div className="space-y-2">
                  <Label className="status-label">Display Name</Label>
                  <Input 
                    value={displayName} 
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="rounded-none border-muted bg-muted/5"
                  />
                </div>
                <Button 
                   className="w-full h-10 bg-foreground text-background uppercase font-black text-[10px] tracking-widest rounded-none"
                   onClick={handleUpdateProfile}
                >
                  Update Information
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="status-card">
            <CardHeader>
              <CardTitle className="uppercase font-black text-sm tracking-widest">Billing & Payments</CardTitle>
              <CardDescription className="text-[10px] uppercase font-medium">Manage your subscription and invoices</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 bg-muted/5 border border-muted flex items-center justify-between">
                <div>
                   <p className="text-[10px] font-bold uppercase text-muted-foreground">Next Invoice</p>
                   <p className="font-bold">June 15, 2026</p>
                </div>
                <div className="text-right">
                   <p className="text-[10px] font-bold uppercase text-muted-foreground">Amount</p>
                   <p className="font-bold">$49.00</p>
                </div>
              </div>
              <Button 
                variant="outline" 
                className="w-full rounded-none h-10 border-muted uppercase font-black text-[10px] tracking-widest group"
                onClick={() => toast.info("Redirecting to secure payment portal...")}
              >
                Manage Billing Portal <ArrowRight className="h-3 w-3 ml-2 group-hover:translate-x-1 transition-transform" />
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Video History */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between px-1 gap-4">
             <h2 className="text-xl font-black uppercase tracking-tighter flex items-center gap-2">
               <History className="h-5 w-5 text-primary" />
               Video Generation History
             </h2>
             <div className="flex items-center gap-3 w-full sm:w-auto">
               <div className="relative flex-1 sm:w-64">
                 <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                 <Input 
                   placeholder="Search videos or ideas..." 
                   className="pl-9 h-9 rounded-none border-muted bg-muted/5 text-[10px] uppercase font-bold"
                   value={searchTerm}
                   onChange={(e) => setSearchTerm(e.target.value)}
                 />
               </div>
               <span className="status-label whitespace-nowrap">{filteredVideos?.length || 0} Total</span>
             </div>
          </div>

          <ScrollArea className="h-[600px] w-full pr-4">
            <div className="space-y-4">
              {loadingVideos ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-32 w-full bg-muted/20 animate-pulse border border-muted" />
                ))
              ) : filteredVideos?.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 bg-muted/5 border border-dashed border-muted">
                   <Video className="h-10 w-10 text-muted-foreground mb-4 opacity-20" />
                   <p className="text-xs font-bold uppercase text-muted-foreground tracking-widest">{searchTerm ? 'No matches found' : 'No generations found'}</p>
                   {!searchTerm && (
                     <Button variant="link" className="text-primary text-[10px] uppercase mt-2">Start your first project</Button>
                   )}
                   {searchTerm && (
                     <Button variant="link" className="text-primary text-[10px] uppercase mt-2" onClick={() => setSearchTerm('')}>Clear search</Button>
                   )}
                </div>
              ) : (
                filteredVideos?.map((video) => (
                  <motion.div
                    key={video.id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                  >
                    <Card className="rounded-none border-muted bg-background hover:border-primary/50 transition-colors group">
                      <div className="flex flex-col md:flex-row h-full">
                        <div className="w-full md:w-48 aspect-video bg-muted relative overflow-hidden flex-shrink-0">
                          {video.thumbnailUrl ? (
                            <img src={video.thumbnailUrl} alt={video.title} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-primary/10">
                              <Video className="h-8 w-8 text-primary/40" />
                            </div>
                          )}
                          <div className="absolute top-2 left-2">
                             {getStatusBadge(video.status)}
                          </div>
                        </div>
                        
                        <div className="flex-1 p-4 flex flex-col justify-between">
                          <div>
                            <div className="flex justify-between items-start mb-1">
                              <h3 className="font-black uppercase text-sm leading-tight group-hover:text-primary transition-colors">{video.title}</h3>
                              <span className="text-[9px] font-mono font-medium text-muted-foreground uppercase">
                                {video.createdAt?.toDate ? video.createdAt.toDate().toLocaleDateString() : 'Pending'}
                              </span>
                            </div>
                            <p className="text-[10px] text-muted-foreground line-clamp-2 uppercase tracking-tight">{video.idea}</p>
                          </div>
                          
                          <div className="flex items-center gap-3 mt-4">
                            <Button size="sm" variant="outline" className="h-8 rounded-none px-3 uppercase font-black text-[9px] tracking-wider gap-2">
                              <Eye className="h-3.5 w-3.5" /> View Results
                            </Button>
                            {video.status === 'completed' && (
                              <Button size="sm" className="h-8 rounded-none px-3 uppercase font-black text-[9px] tracking-wider gap-2 bg-primary text-primary-foreground">
                                <Download className="h-3.5 w-3.5" /> Download HD
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    </Card>
                  </motion.div>
                ))
              )}
            </div>
          </ScrollArea>
        </div>
      </div>
    </div>
  );
}
