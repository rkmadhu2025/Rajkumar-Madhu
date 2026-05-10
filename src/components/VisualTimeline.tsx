import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Clock } from 'lucide-react';
import { cn, timeToSeconds, secondsToTime } from '@/lib/utils';

interface VisualTimelineProps {
  scenes: {
    id: string;
    timestamp: string;
    title: string;
    assetUrl?: string;
  }[];
  onUpdateTiming: (index: number, newTimestamp: string) => void;
  totalDuration?: number; // In seconds
}

export default function VisualTimeline({ scenes, onUpdateTiming, totalDuration = 60 }: VisualTimelineProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState<number | null>(null);
  const [dragProgress, setDragProgress] = useState<number | null>(null);

  const sceneStarts = scenes.map(s => timeToSeconds(s.timestamp));
  
  // Calculate segments
  const segments = scenes.map((scene, i) => {
    const start = sceneStarts[i];
    const end = i < scenes.length - 1 ? sceneStarts[i + 1] : Math.max(start + 10, totalDuration);
    return {
      id: scene.id,
      title: scene.title,
      start,
      end,
      duration: end - start,
      assetUrl: scene.assetUrl
    };
  });

  const actualTotal = Math.max(...segments.map(s => s.end), totalDuration);

  const handleMouseMove = (e: MouseEvent) => {
    if (isDragging === null || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
    const percentage = x / rect.width;
    const newSeconds = Math.round(percentage * actualTotal);

    // Get current scene and its neighbors to constrain movement
    const index = isDragging; // This is the index of the scene whose START we are dragging
    if (index === 0) return; // Cannot drag start of first scene (fixed at 00:00)

    const prevStart = sceneStarts[index - 1];
    const nextStart = index < scenes.length - 1 ? sceneStarts[index + 1] : Infinity;

    // Constran movement: must be after previous start and before next start (or end)
    const constrainedSeconds = Math.max(prevStart + 1, Math.min(newSeconds, nextStart - 1));
    
    setDragProgress(constrainedSeconds);
    onUpdateTiming(index, secondsToTime(constrainedSeconds));
  };

  const handleMouseUp = () => {
    setIsDragging(null);
    setDragProgress(null);
  };

  useEffect(() => {
    if (isDragging !== null) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, scenes]);

  return (
    <div className="space-y-4 pt-6 mt-6 border-t border-muted/30">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Clock className="h-3 w-3 text-primary" />
          <span className="status-label">Visual Timeline Orchestrator</span>
        </div>
        <div className="flex items-center gap-4">
          <AnimatePresence>
            {dragProgress !== null && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="bg-primary text-primary-foreground px-2 py-0.5 text-[10px] font-black font-mono rounded-sm shadow-lg border border-primary-foreground/20"
              >
                ADJUSTING: {secondsToTime(dragProgress)}
              </motion.div>
            )}
          </AnimatePresence>
          <div className="text-[10px] font-mono font-bold text-muted-foreground uppercase tracking-widest bg-muted px-2 py-1">
            Total Tape: {secondsToTime(actualTotal)}
          </div>
        </div>
      </div>

      <div 
        ref={containerRef}
        className="relative h-24 bg-muted/20 border border-muted/50 w-full select-none overflow-hidden group/timeline"
      >
        {/* Timeline Grid */}
        <div className="absolute inset-0 flex">
          {Array.from({ length: Math.ceil(actualTotal / 10) + 1 }).map((_, i) => (
            <div 
              key={i} 
              className="h-full border-l border-muted/20 relative" 
              style={{ width: `${(10 / actualTotal) * 100}%` }}
            >
              <span className="text-[8px] text-muted-foreground/50 ml-1 absolute top-1 font-mono">
                {secondsToTime(i * 10)}
              </span>
            </div>
          ))}
        </div>

        {/* Segments */}
        <div className="absolute inset-0">
          {segments.map((segment, i) => (
            <div 
              key={segment.id}
              className="absolute h-full flex items-center justify-center border-r border-muted/50 group"
              style={{ 
                width: `${(segment.duration / actualTotal) * 100}%`,
                left: `${(segment.start / actualTotal) * 100}%`
              }}
            >
              <div className="absolute inset-x-1 inset-y-1 bg-primary/5 border border-primary/20 group-hover:bg-primary/10 transition-colors flex flex-col items-start justify-end p-2 overflow-hidden">
                {segment.assetUrl ? (
                   <img 
                    src={segment.assetUrl} 
                    alt="" 
                    className="absolute inset-0 w-full h-full object-cover opacity-10 filter grayscale group-hover:grayscale-0 group-hover:opacity-30 transition-all pointer-events-none" 
                    referrerPolicy="no-referrer"
                   />
                ) : null}
                <div className="relative z-10 w-full">
                  <div className="flex items-center justify-between w-full mb-1">
                    <span className="text-[8px] font-black uppercase text-primary/40">Scene {i + 1}</span>
                    <span className="text-[8px] font-mono text-primary font-bold">{segment.duration}s</span>
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-tight text-foreground truncate block">
                    {segment.title}
                  </span>
                </div>
              </div>

              {/* Resize Handle (Drag Start of NEXT Scene) */}
              {i < segments.length - 1 && (
                <div 
                  className={cn(
                    "absolute -right-2 h-full w-4 cursor-col-resize z-50 group/handle flex items-center justify-center",
                    isDragging === i + 1 && "pointer-events-auto"
                  )}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    setIsDragging(i + 1);
                    setDragProgress(sceneStarts[i + 1]);
                  }}
                >
                  <div className={cn(
                    "w-1 h-full bg-primary/20 group-hover/handle:bg-primary transition-colors flex flex-col items-center justify-center gap-1",
                    isDragging === i + 1 && "bg-primary"
                  )}>
                    <div className="w-0.5 h-0.5 rounded-full bg-white/50" />
                    <div className="w-0.5 h-0.5 rounded-full bg-white/50" />
                    <div className="w-0.5 h-0.5 rounded-full bg-white/50" />
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Playhead Placeholder */}
        <div className="absolute top-0 bottom-0 w-0.5 bg-primary/50 shadow-[0_0_10px_rgba(var(--primary),0.5)] z-30" style={{ left: '0%' }} />
      </div>

      <div className="flex justify-between items-center text-[10px] text-muted-foreground uppercase font-black tracking-[0.2em] px-1 opacity-50">
        <span>STR: 00:00</span>
        <span>END: {secondsToTime(actualTotal)}</span>
      </div>
    </div>
  );
}
