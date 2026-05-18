import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Sparkles, Loader2, Download, RefreshCw, Layers } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { generateThumbnailConcepts, ThumbnailConcept } from '@/src/lib/gemini';
import { generateAIImage } from '@/src/lib/aiImages';
import { toast } from 'sonner';

interface ThumbnailOption {
  concept: ThumbnailConcept;
  imageUrl: string | null;
  isGenerating: boolean;
}

interface ThumbnailGalleryProps {
  title: string;
  script: string;
}

export function ThumbnailGallery({ title, script }: ThumbnailGalleryProps) {
  const [options, setOptions] = useState<ThumbnailOption[]>([]);
  const [isSuggesting, setIsSuggesting] = useState(false);

  const handleSuggest = async () => {
    setIsSuggesting(true);
    toast.loading("Analyzing video content for thumbnail hooks...", { id: 'thumb-hooks' });
    
    try {
      const concepts = await generateThumbnailConcepts(title, script);
      setOptions(concepts.map(c => ({ concept: c, imageUrl: null, isGenerating: false })));
      toast.success("Thumbnail psychology analyzed!", { id: 'thumb-hooks' });
    } catch (error) {
      toast.error("Failed to generate concepts", { id: 'thumb-hooks' });
    } finally {
      setIsSuggesting(false);
    }
  };

  const handleGenerateImage = async (index: number) => {
    const updatedOptions = [...options];
    updatedOptions[index].isGenerating = true;
    setOptions(updatedOptions);

    try {
      const url = await generateAIImage(options[index].concept.imageryPrompt, "16:9");
      const finalOptions = [...options];
      finalOptions[index].imageUrl = url;
      finalOptions[index].isGenerating = false;
      setOptions(finalOptions);
      toast.success("Thumbnail visual generated!");
    } catch (error) {
      toast.error("Failed to generate visual");
      const failedOptions = [...options];
      failedOptions[index].isGenerating = false;
      setOptions(failedOptions);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end gap-4 p-6 border border-primary/20 bg-primary/5">
        <div className="space-y-2">
          <h2 className="text-xl font-black uppercase tracking-tighter flex items-center gap-2">
            <Layers className="h-5 w-5 text-primary" />
            AI Thumbnail Studio
          </h2>
          <p className="text-xs opacity-70 leading-relaxed max-w-md">
            Generate high-CTR thumbnail concepts based on video psychology. Use these to attract more views with optimized hooks and cinematic visuals.
          </p>
        </div>
        <Button 
          onClick={handleSuggest} 
          disabled={isSuggesting}
          className="rounded-none bg-primary text-primary-foreground font-black uppercase tracking-widest h-12 px-8"
        >
          {isSuggesting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
          Suggest Hooks
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {options.map((opt, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="status-card flex flex-col p-0 overflow-hidden group"
          >
            {/* Visual Preview */}
            <div className="aspect-video bg-muted relative overflow-hidden flex items-center justify-center">
              {opt.imageUrl ? (
                <>
                   <img src={opt.imageUrl} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                   <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex flex-col justify-end p-4">
                      <div 
                        className="text-white font-black uppercase text-center leading-none"
                        style={{ 
                          fontSize: 'clamp(1rem, 2.5vw, 1.5rem)',
                          textShadow: '2px 2px 0px rgba(0,0,0,1), -2px -2px 0px rgba(0,0,0,1), 2px -2px 0px rgba(0,0,0,1), -2px 2px 0px rgba(0,0,0,1)',
                          color: opt.concept.colorPalette[0] || '#ffffff'
                        }}
                      >
                        {opt.concept.headline}
                      </div>
                   </div>
                </>
              ) : (
                <div className="flex flex-col items-center gap-2 p-6 text-center">
                  {opt.isGenerating ? (
                    <Loader2 className="h-8 w-8 animate-spin text-primary/40" />
                  ) : (
                    <Button 
                      variant="outline" 
                      onClick={() => handleGenerateImage(i)}
                      className="rounded-none border-primary/40 text-primary hover:bg-primary/10 h-10 uppercase text-[10px] font-bold"
                    >
                      Generate Visual
                    </Button>
                  )}
                  <p className="text-[9px] uppercase opacity-40 font-bold max-w-[150px]">
                    {opt.isGenerating ? 'Rendering High-CTR Visual...' : 'Ready to Visualize'}
                  </p>
                </div>
              )}
            </div>

            {/* Metadata */}
            <div className="p-4 space-y-4 bg-background/50 flex-grow">
              <div className="space-y-1">
                <div className="flex justify-between items-center text-[10px] font-bold opacity-60 uppercase">
                  <span>Psychological Hook</span>
                  <span className="text-primary">{opt.concept.vibe}</span>
                </div>
                <div className="h-1 w-full bg-primary/10">
                   <div 
                    className="h-full bg-primary" 
                    style={{ width: i === 0 ? '95%' : i === 1 ? '88%' : '92%' }} 
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[10px] uppercase font-bold opacity-40">Color Palette</div>
                <div className="flex gap-2">
                  {opt.concept.colorPalette.map((color, ci) => (
                    <div 
                      key={ci} 
                      className="h-6 w-6 rounded-none border border-black/10" 
                      style={{ backgroundColor: color }} 
                      title={color}
                    />
                  ))}
                </div>
              </div>

              {opt.imageUrl && (
                <div className="pt-2 flex gap-2">
                   <Button variant="outline" className="flex-1 rounded-none text-[10px] font-bold uppercase h-8 border-primary/20 hover:bg-primary/5 gap-2">
                      <Download className="h-3 w-3" /> Save
                   </Button>
                   <Button 
                    variant="outline" 
                    className="h-8 w-8 p-0 rounded-none border-primary/20 hover:bg-primary/5"
                    onClick={() => handleGenerateImage(i)}
                   >
                      <RefreshCw className="h-3 w-3" />
                   </Button>
                </div>
              )}
            </div>
          </motion.div>
        ))}

        {options.length === 0 && Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="status-card aspect-video border-dashed border-primary/10 bg-transparent flex flex-col items-center justify-center p-0">
             <div className="flex flex-col items-center gap-2 opacity-5">
                <Layers className="h-12 w-12" />
                <div className="h-2 w-24 bg-current" />
             </div>
          </div>
        ))}
      </div>
    </div>
  );
}
