import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Scissors, Type, Music, Image as ImageIcon, Volume2 } from 'lucide-react';
import { VideoScript } from '@/src/lib/gemini';

interface ClipEditorProps {
  script: VideoScript;
  onUpdateScript: (script: VideoScript) => void;
  selectedSceneIndex: number;
}

export default function ClipEditor({ script, onUpdateScript, selectedSceneIndex }: ClipEditorProps) {
  const scene = script.scenes[selectedSceneIndex];

  const updateScene = (updates: Partial<typeof scene>) => {
    const newScenes = [...script.scenes];
    newScenes[selectedSceneIndex] = { ...newScenes[selectedSceneIndex], ...updates };
    onUpdateScript({ ...script, scenes: newScenes });
  };

  const updateEditingSettings = (updates: Partial<VideoScript['editingSettings']>) => {
    onUpdateScript({
      ...script,
      editingSettings: {
        ...(script.editingSettings || { logoPosition: 'top-right', musicVolume: 0.5 }),
        ...updates
      }
    });
  };

  if (!scene) return null;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
      {/* Scene Specific Editing */}
      <div className="space-y-6">
        <div className="flex items-center gap-2 border-b border-primary/20 pb-2">
          <Scissors className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-black uppercase tracking-widest">Scene Trimming & Overlays</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-[10px] uppercase font-bold text-muted-foreground">Duration (Seconds)</Label>
              <div className="flex items-center gap-4">
                <Slider 
                  value={[scene.duration || 5]} 
                  min={1} 
                  max={30} 
                  step={1} 
                  onValueChange={(val) => updateScene({ duration: Array.isArray(val) ? val[0] : val })}
                  className="flex-1"
                />
                <span className="font-mono text-xs w-8 text-right">{scene.duration || 5}s</span>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-[10px] uppercase font-bold text-muted-foreground transition-all">Start Timestamp Offset</Label>
              <Input 
                value={scene.timestamp} 
                onChange={(e) => updateScene({ timestamp: e.target.value })}
                className="font-mono text-xs rounded-none border-primary/20 h-8"
                placeholder="00:00"
              />
            </div>
          </div>

          <div className="space-y-4 border-l border-primary/10 pl-6">
            <div className="space-y-2">
              <Label className="text-[10px] uppercase font-bold text-muted-foreground flex items-center gap-1">
                <Type className="h-3 w-3" /> Text Overlay
              </Label>
              <Input 
                value={scene.textOverlay?.text || ''} 
                onChange={(e) => updateScene({ 
                  textOverlay: { 
                    ...(scene.textOverlay || { position: 'middle', style: 'minimal' }), 
                    text: e.target.value 
                  } 
                })}
                className="text-xs rounded-none border-primary/20 h-8"
                placeholder="Enter text to overlay..."
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label className="text-[8px] uppercase font-bold text-muted-foreground">Position</Label>
                <Select 
                  value={scene.textOverlay?.position || 'middle'} 
                  onValueChange={(val: any) => updateScene({ 
                    textOverlay: { 
                      ...(scene.textOverlay || { text: '', style: 'minimal' }), 
                      position: val 
                    } 
                  })}
                >
                  <SelectTrigger className="h-7 text-[10px] rounded-none border-primary/20">
                    <SelectValue placeholder="Position" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="top">Top</SelectItem>
                    <SelectItem value="middle">Middle</SelectItem>
                    <SelectItem value="bottom">Bottom</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-[8px] uppercase font-bold text-muted-foreground">Style</Label>
                <Select 
                  value={scene.textOverlay?.style || 'minimal'} 
                  onValueChange={(val: any) => updateScene({ 
                    textOverlay: { 
                      ...(scene.textOverlay || { text: '', position: 'middle' }), 
                      style: val 
                    } 
                  })}
                >
                  <SelectTrigger className="h-7 text-[10px] rounded-none border-primary/20">
                    <SelectValue placeholder="Style" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="minimal">Minimal</SelectItem>
                    <SelectItem value="bold">Bold</SelectItem>
                    <SelectItem value="glass">Glass</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Global Metadata Editing */}
      <div className="space-y-6 pt-6 border-t border-primary/10">
        <div className="flex items-center gap-2 border-b border-primary/20 pb-2">
          <Music className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-black uppercase tracking-widest">Global Branding & Audio</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-[10px] uppercase font-bold text-muted-foreground flex items-center gap-1">
                <ImageIcon className="h-3 w-3" /> Custom Logo URL
              </Label>
              <Input 
                value={script.editingSettings?.logoUrl || ''} 
                onChange={(e) => updateEditingSettings({ logoUrl: e.target.value })}
                className="text-xs rounded-none border-primary/20 h-8"
                placeholder="https://example.com/logo.png"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[8px] uppercase font-bold text-muted-foreground">Logo Position</Label>
              <Select 
                value={script.editingSettings?.logoPosition || 'top-right'} 
                onValueChange={(val: any) => updateEditingSettings({ logoPosition: val })}
              >
                <SelectTrigger className="h-7 text-[10px] rounded-none border-primary/20">
                  <SelectValue placeholder="Position" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="top-left">Top Left</SelectItem>
                  <SelectItem value="top-right">Top Right</SelectItem>
                  <SelectItem value="bottom-left">Bottom Left</SelectItem>
                  <SelectItem value="bottom-right">Bottom Right</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-4 border-l border-primary/10 pl-6">
            <div className="space-y-2">
              <Label className="text-[10px] uppercase font-bold text-muted-foreground flex items-center gap-1">
                <Volume2 className="h-3 w-3" /> Music Volume
              </Label>
              <div className="flex items-center gap-4 py-2">
                <Slider 
                  value={[(script.editingSettings?.musicVolume || 0.5) * 100]} 
                  min={0} 
                  max={100} 
                  step={1} 
                  onValueChange={(val) => {
                    const v = Array.isArray(val) ? val[0] : val;
                    updateEditingSettings({ musicVolume: v / 100 });
                  }}
                  className="flex-1"
                />
                <span className="font-mono text-xs w-10 text-right">{Math.round((script.editingSettings?.musicVolume || 0.5) * 100)}%</span>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] uppercase font-bold text-muted-foreground">Background Music URL</Label>
              <Input 
                value={script.editingSettings?.musicUrl || ''} 
                onChange={(e) => updateEditingSettings({ musicUrl: e.target.value })}
                className="text-xs rounded-none border-primary/20 h-8"
                placeholder="Optional background music..."
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
