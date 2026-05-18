import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import { Loader2, User, RefreshCw, TrendingUp, Users, Eye, Clock, AlertCircle, ShieldCheck } from 'lucide-react';
import { youtubeService, YouTubeStats, AnalyticsReport } from '@/src/services/youtubeService';
import { Button } from '@/components/ui/button';
import { auth, googleProvider, signInWithPopup } from '@/src/lib/firebase';
import { GoogleAuthProvider } from 'firebase/auth';
import { toast } from 'sonner';

export default function Analytics() {
    const [stats, setStats] = useState<YouTubeStats | null>(null);
    const [reports, setReports] = useState<AnalyticsReport[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fetchData = async (token: string) => {
        setLoading(true);
        setError(null);
        try {
            const [channelStats, analyticsData] = await Promise.all([
                youtubeService.getChannelStats(token),
                youtubeService.getAnalytics(token)
            ]);
            setStats(channelStats);
            setReports(analyticsData);
        } catch (err: any) {
            console.error('YouTube API Error:', err);
            if (err.response?.status === 401 || err.response?.status === 403) {
                setError('Authentication required. Your session may have expired or insufficient permissions.');
            } else {
                setError(err.message || 'Failed to fetch YouTube data');
            }
        } finally {
            setLoading(false);
        }
    };

    const handleConnect = async () => {
        try {
            const result = await signInWithPopup(auth, googleProvider);
            const credential = GoogleAuthProvider.credentialFromResult(result);
            if (credential?.accessToken) {
                sessionStorage.setItem('youtube_access_token', credential.accessToken);
                fetchData(credential.accessToken);
                toast.success('YouTube connected successfully!');
            }
        } catch (err) {
            toast.error('Failed to connect YouTube');
        }
    };

    useEffect(() => {
        const token = sessionStorage.getItem('youtube_access_token');
        if (token) {
            fetchData(token);
        }
    }, []);

    if (!stats && !loading && !error) {
        return (
            <div className="flex flex-col items-center justify-center p-12 border-2 border-dashed border-muted bg-muted/5 min-h-[400px]">
                <div className="h-16 w-16 bg-primary/10 flex items-center justify-center rounded-none mb-6">
                    <Eye className="h-8 w-8 text-primary" />
                </div>
                <h2 className="text-xl font-black uppercase mb-2">Connect YouTube Channel</h2>
                <p className="text-sm text-muted-foreground mb-8 text-center max-w-sm">
                    Connect your channel to see real-time performance metrics, audience growth, and watch time analytics.
                </p>
                <Button onClick={handleConnect} className="cta-button h-12 px-8">
                    Authorize Analytics Access
                </Button>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-end">
                <div>
                    <h2 className="text-2xl font-black uppercase tracking-tight">Channel Analytics</h2>
                    {stats && <p className="text-xs font-mono text-primary mt-1 uppercase tracking-widest">{stats.channelTitle} / LIVE_FEED</p>}
                </div>
                <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-8 gap-2 text-[10px] font-bold uppercase tracking-wider border border-muted hover:bg-muted"
                    onClick={() => {
                        const token = sessionStorage.getItem('youtube_access_token');
                        if (token) fetchData(token);
                    }}
                    disabled={loading}
                >
                    {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                    Refresh
                </Button>
            </div>
            
            {error && (
                <div className="bg-destructive/10 border border-destructive/50 p-4 flex items-center gap-4 text-destructive">
                    <AlertCircle className="h-5 w-5" />
                    <div className="flex-1 text-sm font-bold uppercase tracking-tight">{error}</div>
                    <Button variant="outline" size="sm" onClick={handleConnect} className="h-7 text-[10px] uppercase font-bold border-destructive/50 hover:bg-destructive/10">Re-Authenticate</Button>
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="rounded-none border-muted bg-muted/5">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-[10px] uppercase font-black text-muted-foreground flex items-center gap-2">
                            <Eye className="h-3 w-3" /> Total Views
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="text-3xl font-black tabular-nums">
                        {loading ? <Loader2 className="h-6 w-6 animate-spin" /> : (stats?.viewCount.toLocaleString() || '---')}
                    </CardContent>
                </Card>
                <Card className="rounded-none border-muted bg-muted/5">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-[10px] uppercase font-black text-muted-foreground flex items-center gap-2">
                            <Clock className="h-3 w-3" /> Watch Time (Hrs)
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="text-3xl font-black tabular-nums">
                        {loading ? <Loader2 className="h-6 w-6 animate-spin" /> : (reports.reduce((acc, r) => acc + r.watchTime, 0).toLocaleString() || '---')}
                    </CardContent>
                </Card>
                <Card className="rounded-none border-muted bg-muted/5">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-[10px] uppercase font-black text-muted-foreground flex items-center gap-2">
                            <Users className="h-3 w-3" /> Subscribers
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="text-3xl font-black tabular-nums">
                        {loading ? <Loader2 className="h-6 w-6 animate-spin" /> : (stats?.subscriberCount.toLocaleString() || '---')}
                    </CardContent>
                </Card>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="p-4 rounded-none border-muted bg-background">
                    <CardHeader className="px-2 pt-0">
                        <CardTitle className="text-[11px] uppercase font-black tracking-widest flex items-center justify-between">
                            Engagement Trend (30D)
                            <TrendingUp className="h-4 w-4 text-primary" />
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="h-64 pt-4 px-0">
                        {loading ? (
                            <div className="h-full flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-muted" /></div>
                        ) : reports.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={reports}>
                                    <defs>
                                        <linearGradient id="colorViews" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="var(--color-primary)" stopOpacity={0.3}/>
                                            <stop offset="95%" stopColor="var(--color-primary)" stopOpacity={0}/>
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                                    <XAxis 
                                        dataKey="day" 
                                        tick={{fontSize: 9, fill: '#888'}} 
                                        tickFormatter={(val) => val.split('-').slice(1).join('/')}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <YAxis hide />
                                    <Tooltip 
                                        contentStyle={{ backgroundColor: '#000', border: '1px solid #333', fontSize: '10px' }}
                                        labelStyle={{ fontWeight: 'bold', marginBottom: '4px' }}
                                    />
                                    <Area type="monotone" dataKey="views" stroke="var(--color-primary)" fillOpacity={1} fill="url(#colorViews)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        ) : (
                            <div className="h-full flex items-center justify-center text-xs text-muted-foreground uppercase font-bold tracking-tighter opacity-20">Insufficient Data Points</div>
                        )}
                    </CardContent>
                </Card>

                <Card className="p-4 rounded-none border-muted bg-background">
                    <CardHeader className="px-2 pt-0">
                        <CardTitle className="text-[11px] uppercase font-black tracking-widest flex items-center justify-between">
                            Growth Velocity (30D)
                            <Users className="h-4 w-4 text-primary" />
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="h-64 pt-4 px-0">
                        {loading ? (
                            <div className="h-full flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-muted" /></div>
                        ) : reports.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={reports}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                                    <XAxis 
                                        dataKey="day" 
                                        tick={{fontSize: 9, fill: '#888'}} 
                                        tickFormatter={(val) => val.split('-').slice(1).join('/')}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <YAxis hide />
                                    <Tooltip 
                                        contentStyle={{ backgroundColor: '#000', border: '1px solid #333', fontSize: '10px' }}
                                        labelStyle={{ fontWeight: 'bold', marginBottom: '4px' }}
                                    />
                                    <Line type="step" dataKey="subscribers" stroke="var(--color-primary)" strokeWidth={2} dot={false} />
                                </LineChart>
                            </ResponsiveContainer>
                        ) : (
                            <div className="h-full flex items-center justify-center text-xs text-muted-foreground uppercase font-bold tracking-tighter opacity-20">Insufficient Data Points</div>
                        )}
                    </CardContent>
                </Card>
            </div>

            <div className="text-[10px] text-muted-foreground p-4 bg-muted/5 border border-muted/50 rounded-none flex items-start gap-4">
               <ShieldCheck className="h-5 w-5 text-primary shrink-0" />
               <div className="space-y-1">
                  <p className="font-bold uppercase tracking-tight text-foreground">Secure API Session Active</p>
                  <p className="leading-relaxed">Automator System is connected to the YouTube Data & Analytics API via Google OAuth 2.0. Your private channel metrics are fetched on-demand and are not stored permanently in the workspace database. Session tokens are managed securely via browser environment variables.</p>
               </div>
            </div>
        </div>
    );
}



