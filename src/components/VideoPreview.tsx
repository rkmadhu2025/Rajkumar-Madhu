import React, { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Play, Pause, RotateCcw, Download, Share2, Maximize2, Volume2, VolumeX, FileText } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import AudioVisualizer from './AudioVisualizer';
import { toast } from 'sonner';

interface VideoPreviewProps {
  title: string;
  scenes: {
    id: string;
    timestamp: string;
    audioText: string;
    subtitle?: string;
    speaker?: 'friend_a' | 'friend_b' | 'friend_c' | 'narrator';
    assetUrl?: string;
  }[];
  resolution?: string;
  framerate?: string;
  codec?: string;
  bitrate?: string;
  audio?: string;
  language?: string;
  onExport?: () => void;
}

export default function VideoPreview({ 
  title, 
  scenes, 
  resolution = '1080p',
  framerate = '30fps',
  codec = 'h264', 
  bitrate = '8mbps', 
  audio = 'aac192', 
  language = 'Tamil',
  onExport 
}: VideoPreviewProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [currentSubtitle, setCurrentSubtitle] = useState('');
  const [currentAssetIndex, setCurrentAssetIndex] = useState<number | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const lastSpokenIndex = useRef<number | null>(null);

  const seekTo = (clientX: number) => {
    if (videoRef.current && progressBarRef.current) {
      const rect = progressBarRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
      const clickedProgress = x / rect.width;
      videoRef.current.currentTime = clickedProgress * videoRef.current.duration;
      lastSpokenIndex.current = null;
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsScrubbing(true);
    seekTo(e.clientX);
  };

  React.useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isScrubbing) {
        seekTo(e.clientX);
      }
    };

    const handleMouseUp = () => {
      if (isScrubbing) {
        setIsScrubbing(false);
      }
    };

    if (isScrubbing) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isScrubbing]);

  // Synchronize audio text (TTS) with scenes
  React.useEffect(() => {
    // Stop all speech if muted or not playing
    if (!isPlaying || isMuted) {
      window.speechSynthesis.cancel();
      lastSpokenIndex.current = null;
      return;
    }

    // Trigger speech for new scene
    if (currentAssetIndex !== null && currentAssetIndex !== lastSpokenIndex.current) {
      const scene = scenes[currentAssetIndex];
      if (scene && scene.audioText) {
        window.speechSynthesis.cancel(); // Stop previous scene narration
        const utterance = new SpeechSynthesisUtterance(scene.audioText);
        
        // Match approximate pacing
        utterance.rate = 0.9; // Slightly slower for better clarity in Tamil/Dialogue
        utterance.pitch = scene.speaker === 'friend_b' ? 1.2 : scene.speaker === 'friend_c' ? 0.8 : 1.0;
        
        // Define language code
        const langCode = language === 'Tamil' ? 'ta-IN' : language === 'Hindi' ? 'hi-IN' : 'en-US';
        utterance.lang = langCode;

        utterance.onstart = () => {
          console.log(`Starting narration for scene ${currentAssetIndex + 1} as ${scene.speaker || 'narrator'}`);
        };

        window.speechSynthesis.speak(utterance);
        lastSpokenIndex.current = currentAssetIndex;
      }
    }

    return () => {
      window.speechSynthesis.cancel();
    };
  }, [currentAssetIndex, isPlaying, isMuted, scenes, language]);

  const timestampToSeconds = (ts: string) => {
    const parts = ts.split(':').map(Number);
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    return isNaN(parts[0]) ? 0 : parts[0];
  };

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || !isFinite(seconds)) return "00:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      const curTime = videoRef.current.currentTime;
      setCurrentTime(curTime);
      
      const dur = videoRef.current.duration;
      if (dur > 0) {
        setProgress((curTime / dur) * 100);
      }

      // Find active subtitle and asset
      const activeIndex = scenes.findIndex((scene, index) => {
        const start = timestampToSeconds(scene.timestamp);
        const nextScene = scenes[index + 1];
        const end = nextScene ? timestampToSeconds(nextScene.timestamp) : dur;
        return curTime >= start && curTime < end;
      });

      if (activeIndex !== -1) {
        setCurrentSubtitle(scenes[activeIndex].subtitle || scenes[activeIndex].audioText);
        setCurrentAssetIndex(activeIndex);
      } else {
        setCurrentSubtitle('');
        setCurrentAssetIndex(null);
      }
    }
  };

  const handleReset = () => {
    if (videoRef.current) {
      lastSpokenIndex.current = null;
      videoRef.current.currentTime = 0;
      videoRef.current.play();
      setIsPlaying(true);
    }
  };


  const downloadSubtitles = () => {
    const srt = scenes.map((scene, i) => {
      const start = `00:00:${scene.timestamp.padStart(2, '0')}`;
      const nextScene = scenes[i + 1];
      const end = nextScene ? `00:00:${nextScene.timestamp.padStart(2, '0')}` : "00:01:00"; 
      const text = scene.subtitle || scene.audioText;
      return `${i + 1}\n${start},000 --> ${end},000\n${text}\n\n`;
    }).join('');
    
    const blob = new Blob([srt], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title}_subtitles.srt`;
    a.click();
    toast.success("Innovative subtitles exported!");
  };

  return (
    <div className="space-y-6">
      <div className="status-card p-0 overflow-hidden border-l-8">
        <div className="relative aspect-video bg-black group">
          <video
            ref={videoRef}
            muted
            playsInline
            className="w-full h-full object-contain opacity-20 grayscale"
            onLoadedMetadata={handleLoadedMetadata}
            onTimeUpdate={handleTimeUpdate}
            onEnded={() => setIsPlaying(false)}
            onError={(e) => {
              console.warn("Background video failed to load, falling back to static background", e);
              // Optionally clear src to stop the error from repeating
              if (videoRef.current) videoRef.current.src = "";
            }}
            src="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4"
          />

          {/* Real(ish) Visual Assets Layer */}
          <div className="absolute inset-0 pointer-events-none">
            <AnimatePresence mode="wait">
              {currentAssetIndex !== null && scenes[currentAssetIndex]?.assetUrl && (
                <motion.div 
                  key={scenes[currentAssetIndex].id}
                  initial={{ opacity: 0, scale: 1.05 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.5 }}
                  className="w-full h-full"
                >
                  {scenes[currentAssetIndex].assetUrl!.match(/\.(mp4|webm|ogg)($|\?)/i) || scenes[currentAssetIndex].assetUrl!.includes('/video') ? (
                    <video
                      src={scenes[currentAssetIndex].assetUrl}
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        const target = e.target as HTMLVideoElement;
                        console.error("Asset video failed to load:", target.src);
                        // Fallback: hide video or show placeholder if needed
                      }}
                    />
                  ) : (
                    <img 
                      src={scenes[currentAssetIndex].assetUrl} 
                      alt="Scene visual" 
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          
          {/* Overlay Controls */}
          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-16 w-16 text-white hover:scale-110 transition-transform"
              onClick={togglePlay}
            >
              {isPlaying ? <Pause className="h-8 w-8 fill-current" /> : <Play className="h-8 w-8 fill-current ml-1" />}
            </Button>
          </div>

          {/* Subtitles Overlay */}
          <AnimatePresence>
            {currentSubtitle && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="absolute bottom-20 left-0 right-0 flex justify-center px-8 pointer-events-none"
              >
                <div className="bg-black/80 text-white px-4 py-2 text-center text-sm md:text-lg font-bold uppercase tracking-tight border-l-4 border-primary">
                  {currentSubtitle}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bottom Bar */}
          <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent">
            {/* Audio Visualization Overlay */}
            <div className="absolute bottom-16 right-4 pointer-events-none">
               <AudioVisualizer 
                 isPlaying={isPlaying} 
                 speaker={currentAssetIndex !== null ? scenes[currentAssetIndex].speaker : undefined} 
               />
            </div>

            <div className="space-y-3">
              <div 
                ref={progressBarRef}
                className="h-1.5 w-full bg-white/20 cursor-pointer relative group/progress" 
                onMouseDown={handleMouseDown}
              >
                <div 
                  className={`absolute top-0 left-0 h-full bg-primary transition-all ${isScrubbing ? 'duration-0' : 'duration-100'}`} 
                  style={{ width: `${progress}%` }}
                />
                <div 
                  className={`absolute top-1/2 -translate-y-1/2 h-3 w-3 bg-white rounded-full transition-opacity shadow-lg ${isScrubbing ? 'opacity-100' : 'opacity-0 group-hover/progress:opacity-100'}`}
                  style={{ left: `${progress}%`, marginLeft: '-6px' }}
                />
              </div>
              
              <div className="flex items-center justify-between text-white">
                <div className="flex items-center gap-4">
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-white hover:bg-white/10" onClick={togglePlay}>
                    {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-white hover:bg-white/10" onClick={handleReset}>
                    <RotateCcw className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-white hover:bg-white/10" onClick={toggleMute}>
                    {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </Button>
                  <span className="font-mono text-[10px] uppercase tracking-widest">
                    {formatTime(currentTime)} / {formatTime(duration)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-white hover:bg-white/10">
                    <Maximize2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 flex items-center justify-between bg-muted/30">
          <div>
            <h3 className="text-xl font-black uppercase tracking-tight">{title}</h3>
            <div className="status-label">Format: {codec.toUpperCase()} / Resolution: {resolution.toUpperCase()} / Framerate: {framerate.toUpperCase()}</div>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" className="rounded-none uppercase text-[10px] font-bold tracking-widest gap-2" onClick={downloadSubtitles}>
              <FileText className="h-3 w-3" />
              Subtitles
            </Button>
            <Button variant="outline" className="rounded-none uppercase text-[10px] font-bold tracking-widest gap-2">
              <Share2 className="h-3 w-3" />
              Share
            </Button>
            <Button className="cta-button bg-foreground text-background h-10 px-6" onClick={onExport}>
              <Download className="h-4 w-4 mr-2" />
              Export Final
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="status-card">
          <div className="status-label mb-4">Export Settings</div>
          <div className="grid grid-cols-2 gap-y-3">
            <span className="text-[10px] uppercase font-bold text-muted-foreground">Codec</span>
            <span className="font-mono text-xs uppercase text-right">{codec}</span>
            
            <span className="text-[10px] uppercase font-bold text-muted-foreground">Resolution</span>
            <span className="font-mono text-xs uppercase text-right">{resolution}</span>
            
            <span className="text-[10px] uppercase font-bold text-muted-foreground">Framerate</span>
            <span className="font-mono text-xs uppercase text-right">{framerate}</span>
            
            <span className="text-[10px] uppercase font-bold text-muted-foreground">Bitrate</span>
            <span className="font-mono text-xs uppercase text-right">{bitrate}</span>
            
            <span className="text-[10px] uppercase font-bold text-muted-foreground">Audio</span>
            <span className="font-mono text-xs uppercase text-right">{audio}</span>
          </div>
        </div>
        <div className="status-card">
          <div className="status-label mb-4">AI Optimization</div>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-[10px] uppercase font-bold">SEO Tags</span>
              <span className="font-mono text-xs text-green-500">Optimized</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[10px] uppercase font-bold">Captions</span>
              <span className="font-mono text-xs text-green-500">Embedded</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[10px] uppercase font-bold">Thumbnail</span>
              <span className="font-mono text-xs text-primary">Generating...</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
