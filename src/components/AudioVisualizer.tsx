import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';

interface AudioVisualizerProps {
  isPlaying: boolean;
  speaker?: string;
}

export default function AudioVisualizer({ isPlaying, speaker }: AudioVisualizerProps) {
  const [bars, setBars] = useState<number[]>(Array.from({ length: 20 }, () => 20));

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying) {
      interval = setInterval(() => {
        setBars(Array.from({ length: 20 }, () => Math.random() * 60 + 10));
      }, 100);
    } else {
      setBars(Array.from({ length: 20 }, () => 10));
    }
    return () => clearInterval(interval);
  }, [isPlaying]);

  const getSpeakerColor = (speaker?: string) => {
    switch (speaker) {
      case 'friend_a': return 'bg-blue-500';
      case 'friend_b': return 'bg-purple-500';
      case 'friend_c': return 'bg-green-500';
      default: return 'bg-primary';
    }
  };

  return (
    <div className="flex items-center justify-center gap-[2px] h-12 px-4 bg-black/40 backdrop-blur-md border border-white/10 rounded-none">
      {speaker && (
        <div className={`mr-4 px-2 py-0.5 text-[10px] font-black uppercase text-white ${getSpeakerColor(speaker)}`}>
          {speaker.replace('_', ' ')}
        </div>
      )}
      <div className="flex items-end gap-[1px] h-6 overflow-hidden">
        {bars.map((height, i) => (
          <motion.div
            key={i}
            animate={{ height: `${height}%` }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
            className={`w-[3px] rounded-full ${getSpeakerColor(speaker)}`}
          />
        ))}
      </div>
    </div>
  );
}
