import React from 'react';
import { Button } from '@/components/ui/button';
import { motion } from 'motion/react';
import { Play, Sparkles, Zap, ShieldCheck } from 'lucide-react';

export default function Hero() {
  return (
    <div className="relative overflow-hidden bg-background pt-16 pb-24">
      {/* Background Glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[500px] opacity-20 blur-[120px] bg-gradient-to-b from-primary to-transparent -z-10" />
      
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
            className="text-left"
          >
            <div className="status-label mb-8 flex items-center gap-2">
              <Sparkles className="h-3 w-3 text-primary" />
              <span>YT.AUTOMATION.AI / V1.0</span>
            </div>
            
            <h1 className="headline mb-4">
              IDEA TO<br />
              REVENUE<br />
              IN 1-CLICK.
            </h1>

            <div className="tamil-badge mb-8">தமிழ்-First AI Visual Engine</div>
            
            <p className="text-lg text-muted-foreground mb-12 max-w-md leading-relaxed">
              Automate the full YouTube workflow from script generation to monetization. 
              Scale your faceless channel empire without lifting a finger.
            </p>
            
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <Button className="cta-button bg-foreground text-background hover:bg-muted hover:text-foreground">
                Generate New Video
              </Button>
              <Button variant="ghost" className="uppercase tracking-[2px] text-[12px] font-bold gap-2">
                <Play className="h-4 w-4" />
                View Analytics
              </Button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2 }}
            className="hidden lg:block"
          >
            <div className="status-card border-l-8">
              <div className="flex justify-between items-start mb-12">
                <div>
                  <div className="status-label">Current Process</div>
                  <div className="text-3xl font-black uppercase mt-2">Video Rendering...</div>
                </div>
                <div className="font-mono text-xl">68%</div>
              </div>
              <div className="h-1 w-full bg-background/20 mb-4">
                <div className="h-full bg-primary w-[68%]" />
              </div>
              <div className="status-label opacity-50">Module: MoviePy + FFmpeg Engine</div>
            </div>
          </motion.div>
        </div>

        {/* Feature Grid */}
        <div className="mt-32 grid grid-cols-1 md:grid-cols-3 gap-0 border-t border-muted">
          {[
            {
              title: "AI Engine",
              desc: "Claude-3.5-Sonnet Optimized",
              icon: Sparkles
            },
            {
              title: "TTS Engine",
              desc: "Tamil-Male-V2 Voice",
              icon: Zap
            },
            {
              title: "Visuals",
              desc: "Pexels + AI Orchestration",
              icon: ShieldCheck
            }
          ].map((feature, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 + i * 0.1 }}
              className="flex flex-col p-10 border-r border-muted last:border-r-0"
            >
              <div className="status-label mb-4">{feature.title}</div>
              <h3 className="text-xl font-bold uppercase tracking-tight">{feature.desc}</h3>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
