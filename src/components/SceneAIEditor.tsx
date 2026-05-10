import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Wand2, Loader2, Image as ImageIcon, Sparkles, Check, Zap } from 'lucide-react';
import { generateAIImage } from '@/src/lib/aiImages';
import { acquireVisualAsset } from '@/src/lib/visuals';
import { toast } from 'sonner';

interface SceneAIEditorProps {
  initialPrompt: string;
  onImageGenerated: (url: string) => void;
  onUseAsStockPrompt: (prompt: string) => void;
  sceneIndex: number;
}

export default function SceneAIEditor({ initialPrompt, onImageGenerated, onUseAsStockPrompt, sceneIndex }: SceneAIEditorProps) {
  const [prompt, setPrompt] = useState(initialPrompt);
  const [isGenerating, setIsGenerating] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  React.useEffect(() => {
    setPrompt(initialPrompt);
  }, [initialPrompt]);

  const handleGenerate = async (engine: 'gemini' | 'sd' = 'gemini') => {
    if (!prompt.trim()) return;
    
    setIsGenerating(true);
    toast.info(`Generating innovative ${engine.toUpperCase()} visual...`);
    
    try {
      let url: string | null = null;
      if (engine === 'gemini') {
        url = await generateAIImage(prompt);
      } else {
        url = await acquireVisualAsset('ai', prompt);
      }

      if (url) {
        setPreviewUrl(url);
        toast.success(`${engine.toUpperCase()} visual created!`);
      } else {
        toast.error("Failed to generate image. Please try again.");
      }
    } catch (error) {
      toast.error("An error occurred during generation.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleApply = () => {
    if (previewUrl) {
      onImageGenerated(previewUrl);
      setPreviewUrl(null);
    }
  };

  return (
    <div className="space-y-4 p-4 bg-primary/5 border border-primary/20 rounded-none mt-2">
      <div className="flex items-center gap-2 mb-2">
        <Sparkles className="h-4 w-4 text-primary" />
        <span className="text-[10px] font-black uppercase tracking-widest text-primary">Innovative AI Visual Refiner</span>
      </div>
      
      <div className="flex flex-wrap gap-2">
        <Input 
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Refine visual prompt..."
          className="flex-1 min-w-[200px] rounded-none border-primary/30 bg-background text-xs"
        />
        <div className="flex gap-2">
          <Button 
            onClick={() => handleGenerate('gemini')} 
            disabled={isGenerating}
            variant="outline"
            className="rounded-none border-primary text-primary hover:bg-primary hover:text-white transition-all gap-2"
            title="Generate using Gemini Vision"
          >
            {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            AI V3
          </Button>
          <Button 
            onClick={() => handleGenerate('sd')} 
            disabled={isGenerating}
            variant="outline"
            className="rounded-none border-orange-500 text-orange-500 hover:bg-orange-500 hover:text-white transition-all gap-2"
            title="Generate using Stable Diffusion (Pollinations)"
          >
            {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
            SDXL
          </Button>
        </div>
      </div>

      {previewUrl && (
        <div className="relative aspect-video bg-muted border border-primary/40 overflow-hidden group">
          <img src={previewUrl} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity gap-2">
            <Button 
              onClick={handleApply}
              className="bg-white text-black hover:bg-white/90 rounded-none gap-2 font-black uppercase text-[10px] tracking-widest shadow-xl"
            >
              <Check className="h-4 w-4" />
              Apply Image
            </Button>
            <Button 
              onClick={() => onUseAsStockPrompt(prompt)}
              variant="secondary"
              className="rounded-none gap-2 font-black uppercase text-[10px] tracking-widest shadow-xl"
            >
              <Zap className="h-4 w-4" />
              Use as Stock Query
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
