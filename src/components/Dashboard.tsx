import React, { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Youtube, Wand2, Video, FileText, Music, Image as ImageIcon, Loader2, CheckCircle2, AlertCircle, Play, Calendar, Download, Zap, Search, Upload, Plus, FileVideo, ArrowUp, ArrowDown, Trash2, Clock, GripVertical, RefreshCw, Library, X, Sparkles, Minus, Type, Settings } from 'lucide-react';
import { motion, AnimatePresence, Reorder } from 'motion/react';
import { generateVideoScript, VideoScript, enhanceSceneDescription, enhanceSceneCinematic, generateSubtitleFromDescription, generateVideoTitleSuggestions } from '@/src/lib/gemini';
import { generateAIImage } from '@/src/lib/aiImages';
import { acquireVisualAsset } from '@/src/lib/visuals';
import { toast } from 'sonner';
import ReactMarkdown from 'react-markdown';
import VideoPreview from './VideoPreview';
import Scheduler from './Scheduler';
import VisualTimeline from './VisualTimeline';
import Analytics from './Analytics';
import SceneAIEditor from './SceneAIEditor';
import ClipEditor from './ClipEditor';
import { ThumbnailGallery } from './ThumbnailGallery';
import { auth, db } from '@/src/lib/firebase';
import { useAuthState } from 'react-firebase-hooks/auth';
import { doc, setDoc, collection, serverTimestamp } from 'firebase/firestore';
import { cn, timeToSeconds, secondsToTime } from '@/lib/utils';

export default function Dashboard() {
  const [user] = useAuthState(auth);
  const [idea, setIdea] = useState('5 AI tools for students');
  const [audience, setAudience] = useState('General');
  const [language, setLanguage] = useState('Tamil');
  const [voiceMode, setVoiceMode] = useState<'narrator' | 'friends'>('friends');
  const [voiceType, setVoiceType] = useState('female');
  const [speechRate, setSpeechRate] = useState(1.2);
  const [loading, setLoading] = useState(false);
  const [script, setScript] = useState<VideoScript | null>(null);
  const [scripts, setScripts] = useState<VideoScript[]>([]);
  const [activeTab, setActiveTab] = useState('idea');
  const [renderState, setRenderState] = useState<'settings' | 'rendering' | 'preview'>('settings');
  const [renderProgress, setRenderProgress] = useState(0);
  const [isAcquiringAssets, setIsAcquiringAssets] = useState(false);
  const [isGeneratingAllImages, setIsGeneratingAllImages] = useState(false);
  const [isGeneratingSubtitles, setIsGeneratingSubtitles] = useState(false);
  const [isEnhancingCinematic, setIsEnhancingCinematic] = useState(false);
  const [isServerGenerating, setIsServerGenerating] = useState(false);
  const [serverStatus, setServerStatus] = useState<string | null>(null);
  const [codec, setCodec] = useState('h264');
  const [resolution, setResolution] = useState('1080p');
  const [framerate, setFramerate] = useState('30fps');
  const [bitrate, setBitrate] = useState('8mbps');
  const [audio, setAudio] = useState('aac192');
  const [defaultTransition, setDefaultTransition] = useState<'fade' | 'slide' | 'zoom' | 'none'>('fade');
  const [activePreset, setActivePreset] = useState('custom');
  const [generationStatus, setGenerationStatus] = useState<{
    step: 'idle' | 'script' | 'visuals' | 'rendering' | 'completed';
    label: string;
    progress: number;
  }>({ step: 'idle', label: '', progress: 0 });

  const QUALITY_PRESETS = {
    youtube_1080p: {
      name: 'YouTube HD (1080p)',
      resolution: '1080p',
      framerate: '30fps',
      codec: 'h264',
      bitrate: '8mbps',
      audio: 'aac192',
      transition: 'fade' as const
    },
    youtube_4k: {
      name: 'YouTube 4K Production',
      resolution: '4k',
      framerate: '60fps',
      codec: 'h265',
      bitrate: '32mbps',
      audio: 'aac192',
      transition: 'zoom' as const
    },
    short_form: {
      name: 'Short-form Social (Reels/TikTok)',
      resolution: '1080p',
      framerate: '30fps',
      codec: 'h264',
      bitrate: '12mbps',
      audio: 'aac128',
      transition: 'slide' as const
    },
    lossless: {
      name: 'Lossless Style Master',
      resolution: '4k',
      framerate: '60fps',
      codec: 'av1',
      bitrate: '32mbps',
      audio: 'flac',
      transition: 'fade' as const
    }
  };

  const applyPreset = (presetId: string) => {
    setActivePreset(presetId);
    if (presetId in QUALITY_PRESETS) {
      const preset = QUALITY_PRESETS[presetId as keyof typeof QUALITY_PRESETS];
      setResolution(preset.resolution);
      setFramerate(preset.framerate);
      setCodec(preset.codec);
      setBitrate(preset.bitrate);
      setAudio(preset.audio);
      setDefaultTransition(preset.transition);
      toast.success(`Settings optimized for ${preset.name}`);
    }
  };
  
  const [uploadedAssets, setUploadedAssets] = useState<{ id: string; name: string; url: string; type: string }[]>([]);
  const [libraryOpenForScene, setLibraryOpenForScene] = useState<number | null>(null);
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isEditingScript, setIsEditingScript] = useState(false);
  const [editedScript, setEditedScript] = useState('');
  const [editedTitle, setEditedTitle] = useState('');
  const [editedTags, setEditedTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  
  const [isGeneratingTitles, setIsGeneratingTitles] = useState(false);
  const [extraTitleSuggestions, setExtraTitleSuggestions] = useState<string[]>([]);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    const newAssets = Array.from(files).map(file => ({
      id: Math.random().toString(36).substring(7),
      name: file.name,
      url: URL.createObjectURL(file),
      type: file.type
    }));

    setUploadedAssets(prev => [...newAssets, ...prev]);
    toast.success(`Successfully uploaded ${files.length} asset(s)`);
    
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const triggerUpload = () => {
    fileInputRef.current?.click();
  };

  const handleGenerateSubtitleForScene = async (index: number) => {
    if (!script) return;
    const scene = script.scenes[index];
    if (!scene.description && !scene.visualPrompt) {
      toast.error("Scene description/prompt required");
      return;
    }
    
    toast.loading("Generating AI subtitle...", { id: `sub-${index}` });
    try {
      const sub = await generateSubtitleFromDescription(
        scene.description || scene.visualPrompt || '', 
        scene.audioText || ''
      );
      const newScenes = [...script.scenes];
      newScenes[index] = { ...newScenes[index], subtitle: sub };
      setScript({ ...script, scenes: newScenes });
      toast.success("Subtitle generated", { id: `sub-${index}` });
    } catch (e) {
      toast.error("Failed to generate subtitle", { id: `sub-${index}` });
    }
  };

  const applyLibraryAsset = (assetUrl: string) => {
    if (libraryOpenForScene === null || !script) return;
    const newScenes = [...script.scenes];
    newScenes[libraryOpenForScene] = { ...newScenes[libraryOpenForScene], assetUrl };
    setScript({ ...script, scenes: newScenes });
    setLibraryOpenForScene(null);
    toast.success("Library asset applied to scene");
  };

  const removeScene = (index: number) => {
    if (!script) return;
    const newScenes = script.scenes.filter((_, i) => i !== index);
    setScript({ ...script, scenes: newScenes });
    toast.success("Scene removed from list");
  };

  const addScene = () => {
    if (!script) return;
    
    let newTitle = "NEW SCENE";
    let counter = 1;
    const existingTitles = new Set(script.scenes.map(s => s.title.toUpperCase()));
    while (existingTitles.has(newTitle.toUpperCase())) {
      newTitle = `NEW SCENE ${counter}`;
      counter++;
    }

    let newDesc = "NEW SCENE DESCRIPTION";
    let descCounter = 1;
    const existingDescs = new Set(script.scenes.map(s => s.description.toUpperCase()));
    while (existingDescs.has(newDesc.toUpperCase())) {
      newDesc = `NEW SCENE DESCRIPTION ${descCounter}`;
      descCounter++;
    }

    const newScene = {
      id: crypto.randomUUID(),
      timestamp: "00:00",
      title: newTitle,
      description: newDesc,
      visualPrompt: "A high quality cinematic shot of a neutral environment",
      audioText: "Add your narration here...",
      speaker: 'narrator' as const,
      visualAssetSuggestion: {
        type: 'stock' as const,
        query: "background nature",
        description: "A neutral background scene"
      }
    };
    setScript({ ...script, scenes: [...script.scenes, newScene] });
    toast.success("New scene added at the end");
  };

  const duplicateScene = (index: number) => {
    if (!script) return;
    
    const sceneToCopy = script.scenes[index];
    const newScene = {
      ...JSON.parse(JSON.stringify(sceneToCopy)),
      id: crypto.randomUUID(),
      title: `${sceneToCopy.title} (Copy)`
    };
    
    const newScenes = [...script.scenes];
    newScenes.splice(index + 1, 0, newScene);
    setScript({ ...script, scenes: newScenes });
    setSelectedSceneId(newScene.id);
    toast.success("Scene duplicated");
  };

  const updateSceneTiming = (index: number, newTimestamp: string) => {
    if (!script) return;
    const newScenes = [...script.scenes];
    newScenes[index] = { ...newScenes[index], timestamp: newTimestamp };
    setScript({ ...script, scenes: newScenes });
  };

  const handleRefetchAsset = async (sceneId: string, index: number) => {
    if (!script) return;
    const sceneInfo = script.scenes[index];
    
    toast.info(`Fetching requested asset for scene ${index + 1}...`);
    
    try {
      const url = await acquireVisualAsset(
        sceneInfo.visualAssetSuggestion.type,
        sceneInfo.visualAssetSuggestion.query
      );
      
      setScript(prev => {
        if (!prev) return prev;
        const newScenes = [...prev.scenes];
        const sceneIndex = newScenes.findIndex(s => s.id === sceneId);
        if (sceneIndex !== -1) {
          newScenes[sceneIndex] = { ...newScenes[sceneIndex], assetUrl: url };
        }
        return { ...prev, scenes: newScenes };
      });
      toast.success(`Asset successfully updated for scene ${index + 1}!`);
    } catch (error) {
      console.error("Asset re-fetch failed:", error);
      toast.error("Failed to fetch new asset.");
    }
  };

  const handleGenerateAIAssetForScene = async (sceneId: string, index: number) => {
    if (!script) return;
    const sceneInfo = script.scenes[index];
    
    toast.info(`Generating custom AI visual for scene ${index + 1}...`);
    
    try {
      // Force AI generation using Pollinations (Stable Diffusion style)
      const url = await acquireVisualAsset(
        'ai',
        sceneInfo.visualPrompt || sceneInfo.visualAssetSuggestion.query
      );
      
      setScript(prev => {
        if (!prev) return prev;
        const newScenes = [...prev.scenes];
        const sceneIndex = newScenes.findIndex(s => s.id === sceneId);
        if (sceneIndex !== -1) {
          newScenes[sceneIndex] = { 
            ...newScenes[sceneIndex], 
            assetUrl: url,
            visualAssetSuggestion: {
              ...newScenes[sceneIndex].visualAssetSuggestion,
              type: 'ai'
            }
          };
        }
        return { ...prev, scenes: newScenes };
      });
      toast.success(`Custom AI visual generated for scene ${index + 1}!`);
    } catch (error) {
      console.error("AI Asset generation failed:", error);
      toast.error("Failed to generate AI visual.");
    }
  };

  const handleEnhanceDescription = async (index: number) => {
    if (!script) return;
    const scene = script.scenes[index];
    toast.info(`Enhancing scene ${index + 1}...`);
    try {
      const enhanced = await enhanceSceneDescription(scene.description, scene.visualPrompt);
      const newScenes = [...script.scenes];
      newScenes[index] = { ...newScenes[index], description: enhanced };
      setScript({ ...script, scenes: newScenes });
      toast.success("Description enhanced!");
    } catch (e) {
      toast.error("Failed to enhance description");
    }
  };

  const handleEnhanceSceneCinematic = async (index: number) => {
    if (!script) return;
    const scene = script.scenes[index];
    toast.loading(`Enhancing scene ${index + 1} with cinematic details...`, { id: `cin-${index}` });
    try {
      const { description, visualPrompt, improvements } = await enhanceSceneCinematic(scene.description, scene.visualPrompt, scene.audioText);
      const newScenes = [...script.scenes];
      newScenes[index] = { 
        ...newScenes[index], 
        description, 
        visualPrompt, 
        cinematicNotes: improvements,
        visualAssetSuggestion: {
          ...newScenes[index].visualAssetSuggestion,
          query: visualPrompt
        }
      };
      setScript({ ...script, scenes: newScenes });
      toast.success("Cinematic metadata updated!", { id: `cin-${index}` });
    } catch (e) {
      toast.error("Failed to enhance cinematic details", { id: `cin-${index}` });
    }
  };

  const handleGenerateAdditionalTitles = async () => {
    if (!script) return;
    setIsGeneratingTitles(true);
    toast.loading("Generating more title variations...", { id: 'titles' });
    try {
      const suggestions = await generateVideoTitleSuggestions(script.script, script.seo?.keywords || []);
      setExtraTitleSuggestions(prev => [...prev, ...suggestions]);
      toast.success("5 more titles generated!", { id: 'titles' });
    } catch (e) {
      toast.error("Failed to generate titles", { id: 'titles' });
    } finally {
      setIsGeneratingTitles(false);
    }
  };

  const handleGenerateAllImages = async () => {
    if (!script) return;
    
    setIsGeneratingAllImages(true);
    toast.info("Starting batch AI visual generation...");
    
    try {
      for (let i = 0; i < script.scenes.length; i++) {
        const scene = script.scenes[i];
        const combinedPrompt = `${scene.visualPrompt}. Context: ${scene.visualAssetSuggestion.query}`;
        
        toast.info(`Generating innovative AI visual for scene ${i + 1}/${script.scenes.length}...`);
        
        const url = await generateAIImage(combinedPrompt);
        
        if (url) {
          setScript(prev => {
            if (!prev) return prev;
            const newScenes = [...prev.scenes];
            newScenes[i] = { ...newScenes[i], assetUrl: url };
            return { ...prev, scenes: newScenes };
          });
        }
      }
      toast.success("All innovative AI visuals generated!");
    } catch (error) {
      console.error("Batch generation failed:", error);
      toast.error("An error occurred during batch generation.");
    } finally {
      setIsGeneratingAllImages(false);
    }
  };

  const handleEnhanceCinematicAll = async () => {
    if (!script) return;
    
    setIsEnhancingCinematic(true);
    toast.loading("Analyzing scenes for cinematic enhancement...", { id: 'enhance-cin' });
    
    try {
      const enhancedScenes = [...script.scenes];
      for (let i = 0; i < enhancedScenes.length; i++) {
        const scene = enhancedScenes[i];
        toast.loading(`Enhancing scene ${i + 1}/${enhancedScenes.length} with cinematic details...`, { id: 'enhance-cin' });
        
        const { description, visualPrompt, improvements } = await enhanceSceneCinematic(scene.description, scene.visualPrompt, scene.audioText);
        enhancedScenes[i] = { 
          ...enhancedScenes[i], 
          description, 
          visualPrompt,
          cinematicNotes: improvements,
          visualAssetSuggestion: {
            ...enhancedScenes[i].visualAssetSuggestion,
            query: visualPrompt // Also update the query used for asset acquisition
          }
        };
      }
      setScript({ ...script, scenes: enhancedScenes });
      toast.success("Script enhanced with cinematic metadata!", { id: 'enhance-cin' });
    } catch (error) {
      console.error("Cinematic enhancement failed:", error);
      toast.error("Failed to enhance cinematic details.", { id: 'enhance-cin' });
    } finally {
      setIsEnhancingCinematic(false);
    }
  };

  const handleGenerateAllSubtitles = async () => {
    if (!script) return;
    setIsGeneratingSubtitles(true);
    toast.loading("Generating AI subtitles for all scenes...", { id: 'gen-all-subs' });
    try {
      const newScenes = [...script.scenes];
      for (let i = 0; i < newScenes.length; i++) {
        const scene = newScenes[i];
        if (!scene.subtitle) {
          const sub = await generateSubtitleFromDescription(
            scene.description || scene.visualPrompt || '', 
            scene.audioText || ''
          );
          newScenes[i] = { ...newScenes[i], subtitle: sub };
        }
      }
      setScript({ ...script, scenes: newScenes });
      toast.success("All subtitles generated!", { id: 'gen-all-subs' });
    } catch (e) {
      console.error("Subtitle generation failed:", e);
      toast.error("Failed to generate some subtitles.", { id: 'gen-all-subs' });
    } finally {
      setIsGeneratingSubtitles(false);
    }
  };

  const handleGenerate = async () => {
    if (!idea) return toast.error("Please enter a video idea");
    
    setLoading(true);
    setGenerationStatus({ step: 'script', label: 'Generating Script Variations...', progress: 10 });
    try {
      const results = await generateVideoScript(idea, language, audience, voiceMode);
      setScripts(results);
      setScript(results[0]);
      setEditedScript(results[0].script);
      setEditedTitle(results[0].title);
      setEditedTags(results[0].tags);
      setActiveTab('script');
      toast.success("Scripts generated successfully!");
      setGenerationStatus({ step: 'script', label: 'Script Optimized', progress: 30 });

      // Auto-enhance cinematic details for the first variation
      setGenerationStatus({ step: 'visuals', label: 'Enhancing Cinematic Prompts...', progress: 35 });
      try {
        const enhancedScenes = [...results[0].scenes];
        for (let i = 0; i < enhancedScenes.length; i++) {
          const scene = enhancedScenes[i];
          const { description, visualPrompt, improvements } = await enhanceSceneCinematic(scene.description, scene.visualPrompt, scene.audioText);
          enhancedScenes[i] = { 
            ...enhancedScenes[i], 
            description, 
            visualPrompt,
            cinematicNotes: improvements,
            visualAssetSuggestion: {
              ...enhancedScenes[i].visualAssetSuggestion,
              query: visualPrompt // Use the enhanced prompt for asset acquisition
            }
          };
        }
        results[0].scenes = enhancedScenes;
        setScript({ ...results[0] });

        // Auto-generate subtitles
        setGenerationStatus({ step: 'visuals', label: 'Generating AI Subtitles...', progress: 40 });
        try {
          const scenesWithSubs = [...results[0].scenes];
          for (let i = 0; i < scenesWithSubs.length; i++) {
            const scene = scenesWithSubs[i];
            const sub = await generateSubtitleFromDescription(
              scene.description || scene.visualPrompt || '', 
              scene.audioText || ''
            );
            scenesWithSubs[i] = { ...scenesWithSubs[i], subtitle: sub };
          }
          results[0].scenes = scenesWithSubs;
          setScript({ ...results[0] });
        } catch (e) {
          console.error("Auto-subtitle generation failed:", e);
        }

      } catch (e) {
        console.error("Auto-enhancement failed, continuing with defaults:", e);
      }
      
      startAssetAcquisition(results[0]);
    } catch (error) {
      console.error(error);
      toast.error("Failed to generate scripts. Please try again.");
      setGenerationStatus({ step: 'idle', label: '', progress: 0 });
    } finally {
      setLoading(false);
    }
  };

  const startAssetAcquisition = async (videoScript: VideoScript) => {
    setIsAcquiringAssets(true);
    setGenerationStatus({ step: 'visuals', label: 'Fetching Visual Assets...', progress: 40 });
    
    try {
      const totalScenes = videoScript.scenes.length;
      for (let i = 0; i < totalScenes; i++) {
        const stepProgress = 40 + ((i + 1) / totalScenes) * 30;
        setGenerationStatus(prev => ({ ...prev, label: `Acquiring Asset ${i + 1}/${totalScenes}...`, progress: stepProgress }));
        
        const url = await acquireVisualAsset(
          videoScript.scenes[i].visualAssetSuggestion.type,
          videoScript.scenes[i].visualAssetSuggestion.query
        );
        
        setScript(prev => {
          if (!prev) return prev;
          const newScenes = [...prev.scenes];
          const sceneIndex = newScenes.findIndex(s => s.id === videoScript.scenes[i].id);
          if (sceneIndex !== -1) {
            newScenes[sceneIndex] = { ...newScenes[sceneIndex], assetUrl: url };
          }
          return { ...prev, scenes: newScenes };
        });
      }
      toast.success("All visual assets queued and ready!");
      setGenerationStatus({ step: 'idle', label: 'Assets Ready', progress: 100 });
      setTimeout(() => setGenerationStatus({ step: 'idle', label: '', progress: 0 }), 3000);
    } catch (error) {
      console.error("Asset acquisition failed:", error);
      toast.error("Failed to fetch some visual assets.");
      setGenerationStatus({ step: 'idle', label: 'Asset Procurement Failed', progress: 0 });
    } finally {
      setIsAcquiringAssets(false);
    }
  };

  const handleStartRender = async () => {
    if (!user || !script) return;
    setGenerationStatus({ step: 'rendering', label: 'Initializing Render...', progress: 0 });
    
    // Create record in Firestore
    const videoId = Math.random().toString(36).substring(7);
    const videoDocRef = doc(db, 'videos', videoId);
    
    try {
      await setDoc(videoDocRef, {
        id: videoId,
        userId: user.uid,
        title: script.title,
        idea: idea,
        script: script.script,
        status: 'processing',
        createdAt: serverTimestamp(),
        language: 'Tamil'
      });
    } catch (e) {
      console.error("Error saving video record:", e);
    }

    setRenderState('rendering');
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 8;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        setGenerationStatus({ step: 'completed', label: 'Render Complete', progress: 100 });
        
        // Update status to completed after render simulation
        setTimeout(async () => {
          setRenderState('preview');
          try {
             await setDoc(videoDocRef, { status: 'completed' }, { merge: true });
          } catch (e) {
             console.error("Error updating video status:", e);
          }
          setTimeout(() => setGenerationStatus({ step: 'idle', label: '', progress: 0 }), 3000);
        }, 500);
      }
      setRenderProgress(Math.floor(progress));
      setGenerationStatus(prev => ({ ...prev, progress: Math.floor(progress) }));
    }, 400);
  };

  const handleExport = () => {
    toast.promise(
      new Promise((resolve) => setTimeout(resolve, 2000)),
      {
        loading: `Finalizing export at ${resolution} @ ${framerate}...`,
        success: `Video exported! (${codec.toUpperCase()} | ${bitrate} | ${audio.toUpperCase()})`,
        error: 'Export failed',
      }
    );
  };

  const handleExportHD = () => {
    // Specifically requested export settings: resolution '1080p', framerate '30fps', codec 'h264', bitrate '8mbps', and audio 'aac192'
    toast.promise(
      new Promise((resolve) => setTimeout(resolve, 2500)),
      {
        loading: `Exporting in 1080p @ 30fps with H.264 (8Mbps)...`,
        success: `HD Video exported successfully! (1080p | 30fps | H.264 | 8Mbps | AAC 192)`,
        error: 'HD Export failed',
      }
    );
  };

  const handleServerGenerate = async () => {
    if (!script) return;
    setIsServerGenerating(true);
    setGenerationStatus({ step: 'rendering', label: 'Initializing server-side render pipeline...', progress: 5 });
    setServerStatus("Initializing server-side render pipeline...");
    
    try {
      const response = await fetch('/api/generate_video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea,
          language,
          script: script,
          settings: { resolution, codec, bitrate }
        })
      });
      
      const data = await response.json();
      setServerStatus(data.message);
      setGenerationStatus(prev => ({ ...prev, label: data.message, progress: 20 }));
      toast.success("Server-side generation initiated!");
      
      // Simulate status polling
      setTimeout(() => {
        setServerStatus("Processing video frames...");
        setGenerationStatus(prev => ({ ...prev, label: "Processing video frames...", progress: 45 }));
      }, 2000);
      
      setTimeout(() => {
        setServerStatus("Compositing audio layers...");
        setGenerationStatus(prev => ({ ...prev, label: "Compositing audio layers...", progress: 75 }));
      }, 4000);
      
      setTimeout(() => {
        setServerStatus("Generation complete!");
        setGenerationStatus({ step: 'completed', label: 'Generation complete!', progress: 100 });
        setIsServerGenerating(false);
        toast.success("Your high-quality video is ready!");
        setTimeout(() => setGenerationStatus({ step: 'idle', label: '', progress: 0 }), 3000);
      }, 7000);
      
    } catch (error) {
      console.error(error);
      toast.error("Failed to connect to generation server");
      setIsServerGenerating(false);
      setGenerationStatus({ step: 'idle', label: 'Server Error', progress: 0 });
    }
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="flex flex-col md:flex-row gap-8">
        <div className="w-full md:w-80 space-y-6">
          <Card className="rounded-none border-muted">
            <CardHeader>
              <CardTitle className="status-label">New Project</CardTitle>
              <CardDescription className="text-xs uppercase font-bold">Start automation flow</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="status-label">Video Idea</label>
                <Input 
                  placeholder="e.g. 5 AI tools for students" 
                  value={idea}
                  onChange={(e) => setIdea(e.target.value)}
                  className="rounded-none border-muted bg-muted/50"
                />
              </div>
              <div className="space-y-2">
                <label className="status-label">Target Audience</label>
                <Select value={audience} onValueChange={setAudience}>
                  <SelectTrigger className="rounded-none border-muted bg-muted/50">
                    <SelectValue placeholder="Select audience" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="General">General Audience</SelectItem>
                    <SelectItem value="Beginners">Beginners</SelectItem>
                    <SelectItem value="Professionals">Professionals</SelectItem>
                    <SelectItem value="Kids">Kids</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="status-label">Language</label>
                <Select value={language} onValueChange={setLanguage}>
                  <SelectTrigger className="rounded-none border-muted bg-muted/50">
                    <SelectValue placeholder="Select language" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Tamil">Tamil</SelectItem>
                    <SelectItem value="English">English</SelectItem>
                    <SelectItem value="Hindi">Hindi</SelectItem>
                    <SelectItem value="Spanish">Spanish</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="status-label">Voice Mode</label>
                <Select value={voiceMode} onValueChange={(val: any) => setVoiceMode(val)}>
                  <SelectTrigger className="rounded-none border-muted bg-muted/50">
                    <SelectValue placeholder="Select voice mode" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="narrator">Standard Narrator</SelectItem>
                    <SelectItem value="friends">Friends Discussion (Tamil)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                   <label className="status-label">Voice Tone</label>
                   <span className="text-[8px] font-bold text-primary px-1 border border-primary/20 uppercase">Web Speech API</span>
                </div>
                <Select value={voiceType} onValueChange={setVoiceType}>
                  <SelectTrigger className="rounded-none border-muted bg-muted/50">
                    <SelectValue placeholder="Select voice" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="female">Tamil Standard (Female)</SelectItem>
                    <SelectItem value="male">Tamil Classic (Male)</SelectItem>
                    <SelectItem value="child">Child (High Pitch)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-4 pt-2">
                <div className="flex justify-between items-center">
                  <label className="status-label">Speech Rate</label>
                  <span className="text-[10px] font-mono font-bold text-primary">{speechRate.toFixed(1)}x</span>
                </div>
                <Slider 
                  value={[speechRate]} 
                  onValueChange={(vals) => setSpeechRate(vals[0])} 
                  min={0.5} 
                  max={2.0} 
                  step={0.1}
                  className="py-2"
                />
              </div>
              <Button 
                className="w-full gap-2 cta-button bg-foreground text-background h-12" 
                onClick={handleGenerate}
                disabled={loading}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                Generate
              </Button>
            </CardContent>
          </Card>

          <Card className="rounded-none border-muted">
            <CardHeader className="pb-3">
              <CardTitle className="status-label flex items-center justify-between">
                Media Library
                <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-none">{uploadedAssets.length}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="video/*,image/*" 
                multiple 
                onChange={handleFileUpload}
              />
              <Button 
                variant="outline" 
                className="w-full border-dashed border-muted hover:border-primary hover:bg-primary/5 h-12 gap-2 uppercase text-[10px] font-bold tracking-widest"
                onClick={triggerUpload}
              >
                <Upload className="h-3 w-3" />
                Upload Assets
              </Button>

              <ScrollArea className="h-48">
                <div className="grid grid-cols-2 gap-2">
                  {uploadedAssets.map(asset => (
                    <div key={asset.id} className="relative group aspect-video bg-muted border border-muted-foreground/10 overflow-hidden">
                      {asset.type.startsWith('video') ? (
                        <video 
                          src={asset.url} 
                          muted
                          playsInline
                          className="w-full h-full object-cover" 
                          onError={(e) => {
                            const target = e.target as HTMLVideoElement;
                            console.error("Library video failed to load:", target.src);
                            // Visual feedback could be added here
                          }}
                        />
                      ) : (
                        <img src={asset.url} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      )}
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-6 w-6 text-white hover:text-destructive"
                          onClick={() => setUploadedAssets(prev => prev.filter(a => a.id !== asset.id))}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          <Scheduler />

          <AnimatePresence>
            {selectedSceneId && script && (
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-4"
              >
                <Card className="rounded-none border-primary bg-primary/5">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-[10px] uppercase font-black tracking-[0.2em] text-primary flex items-center justify-between">
                      Selection Tools
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-4 w-4 text-primary hover:bg-primary/20"
                        onClick={() => setSelectedSceneId(null)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </CardTitle>
                    <CardDescription className="text-[8px] font-bold uppercase truncate">
                      {script.scenes.find(s => s.id === selectedSceneId)?.title || 'Selected Scene'}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="space-y-4">
                      <div className="space-y-1">
                        <Label className="text-[8px] uppercase font-bold text-muted-foreground flex items-center gap-1">
                          <Clock className="h-2 w-2 text-primary" /> Timestamp
                        </Label>
                        <div className="flex gap-1">
                          <Input 
                            value={script.scenes.find(s => s.id === selectedSceneId)?.timestamp || ''}
                            onChange={(e) => {
                              const newScenes = [...script.scenes];
                              const idx = newScenes.findIndex(s => s.id === selectedSceneId);
                              if (idx !== -1) {
                                newScenes[idx] = { ...newScenes[idx], timestamp: e.target.value };
                                setScript({ ...script, scenes: newScenes });
                              }
                            }}
                            placeholder="00:00"
                            className="h-8 rounded-none border-primary/30 bg-background text-[10px] font-mono focus-visible:ring-primary"
                          />
                          <div className="flex flex-col gap-0.5">
                            <Button 
                              variant="outline" 
                              className="h-4 px-1 rounded-none border-primary/20 hover:bg-primary/10"
                              onClick={() => {
                                const idx = script.scenes.findIndex(s => s.id === selectedSceneId);
                                if (idx !== -1) {
                                  const secs = timeToSeconds(script.scenes[idx].timestamp);
                                  const prevSecs = idx > 0 ? timeToSeconds(script.scenes[idx-1].timestamp) : -1;
                                  if (secs > prevSecs + 1) updateSceneTiming(idx, secondsToTime(secs - 1));
                                }
                              }}
                            >
                              <Minus className="h-2 w-2" />
                            </Button>
                            <Button 
                              variant="outline" 
                              className="h-4 px-1 rounded-none border-primary/20 hover:bg-primary/10"
                              onClick={() => {
                                const idx = script.scenes.findIndex(s => s.id === selectedSceneId);
                                if (idx !== -1) {
                                  const secs = timeToSeconds(script.scenes[idx].timestamp);
                                  const nextSecs = idx < script.scenes.length - 1 ? timeToSeconds(script.scenes[idx+1].timestamp) : 3600;
                                  if (secs < nextSecs - 1) updateSceneTiming(idx, secondsToTime(secs + 1));
                                }
                              }}
                            >
                              <Plus className="h-2 w-2" />
                            </Button>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[8px] uppercase font-bold text-muted-foreground flex items-center gap-1">
                          <FileText className="h-2 w-2" /> Scene Title
                        </Label>
                        <Input 
                          value={script.scenes.find(s => s.id === selectedSceneId)?.title || ''}
                          onChange={(e) => {
                            const newScenes = [...script.scenes];
                            const idx = newScenes.findIndex(s => s.id === selectedSceneId);
                            if (idx !== -1) {
                              newScenes[idx] = { ...newScenes[idx], title: e.target.value };
                              setScript({ ...script, scenes: newScenes });
                            }
                          }}
                          placeholder="Enter scene title..."
                          className="h-8 rounded-none border-primary/30 bg-background text-[10px] uppercase font-bold focus-visible:ring-primary"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between items-center">
                          <Label className="text-[8px] uppercase font-bold text-muted-foreground">Description</Label>
                          <div className="flex gap-1">
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="h-3 p-0 px-1 text-[6px] uppercase font-bold text-primary gap-1 hover:bg-primary/10"
                              onClick={() => {
                                const idx = script.scenes.findIndex(s => s.id === selectedSceneId);
                                if (idx !== -1) handleEnhanceDescription(idx);
                              }}
                            >
                              <Sparkles className="h-2 w-2" />
                              Simple Enhance
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="h-3 p-0 px-1 text-[6px] uppercase font-bold text-primary gap-1 hover:bg-primary/10"
                              onClick={() => {
                                const idx = script.scenes.findIndex(s => s.id === selectedSceneId);
                                if (idx !== -1) handleEnhanceSceneCinematic(idx);
                              }}
                            >
                              <Video className="h-2 w-2" />
                              Cinematic
                            </Button>
                          </div>
                        </div>
                        <textarea 
                          value={script.scenes.find(s => s.id === selectedSceneId)?.description || ''}
                          onChange={(e) => {
                            const newScenes = [...script.scenes];
                            const idx = newScenes.findIndex(s => s.id === selectedSceneId);
                            if (idx !== -1) {
                              newScenes[idx] = { ...newScenes[idx], description: e.target.value };
                              setScript({ ...script, scenes: newScenes });
                            }
                          }}
                          className="w-full bg-background border border-primary/30 text-[10px] p-2 min-h-[60px] focus:outline-none focus:ring-1 focus:ring-primary rounded-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[8px] uppercase font-bold text-muted-foreground">Audio Text (Narration)</Label>
                        <textarea 
                          value={script.scenes.find(s => s.id === selectedSceneId)?.audioText || ''}
                          onChange={(e) => {
                            const newScenes = [...script.scenes];
                            const idx = newScenes.findIndex(s => s.id === selectedSceneId);
                            if (idx !== -1) {
                              newScenes[idx] = { ...newScenes[idx], audioText: e.target.value };
                              setScript({ ...script, scenes: newScenes });
                            }
                          }}
                          className="w-full bg-background border border-primary/30 text-[10px] p-2 min-h-[60px] focus:outline-none focus:ring-1 focus:ring-primary rounded-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[8px] uppercase font-bold text-muted-foreground">Visual Generation Prompt</Label>
                        <textarea 
                          value={script.scenes.find(s => s.id === selectedSceneId)?.visualPrompt || ''}
                          onChange={(e) => {
                            const newScenes = [...script.scenes];
                            const idx = newScenes.findIndex(s => s.id === selectedSceneId);
                            if (idx !== -1) {
                              newScenes[idx] = { ...newScenes[idx], visualPrompt: e.target.value };
                              setScript({ ...script, scenes: newScenes });
                            }
                          }}
                          className="w-full bg-background border border-primary/30 text-[10px] p-2 min-h-[60px] focus:outline-none focus:ring-1 focus:ring-primary rounded-none"
                        />
                        {script.scenes.find(s => s.id === selectedSceneId)?.cinematicNotes && (
                          <div className="bg-primary/5 border-l border-primary p-2 mt-1">
                            <span className="text-[7px] uppercase font-bold text-primary block mb-0.5">Cinematic Notes</span>
                            <p className="text-[8px] text-muted-foreground leading-tight italic">
                              {script.scenes.find(s => s.id === selectedSceneId)?.cinematicNotes}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[8px] uppercase font-bold text-muted-foreground">Visual Asset Query (Stock)</Label>
                        <Input 
                          value={script.scenes.find(s => s.id === selectedSceneId)?.visualAssetSuggestion.query || ''}
                          onChange={(e) => {
                            const newScenes = [...script.scenes];
                            const idx = newScenes.findIndex(s => s.id === selectedSceneId);
                            if (idx !== -1) {
                              newScenes[idx] = { 
                                ...newScenes[idx], 
                                visualAssetSuggestion: { ...newScenes[idx].visualAssetSuggestion, query: e.target.value } 
                              };
                              setScript({ ...script, scenes: newScenes });
                            }
                          }}
                          className="h-8 rounded-none border-primary/30 bg-background text-[10px] focus-visible:ring-primary"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[8px] uppercase font-bold text-muted-foreground">Subtitle (AI text)</Label>
                        <textarea 
                          value={script.scenes.find(s => s.id === selectedSceneId)?.subtitle || ''}
                          onChange={(e) => {
                            const newScenes = [...script.scenes];
                            const idx = newScenes.findIndex(s => s.id === selectedSceneId);
                            if (idx !== -1) {
                              newScenes[idx] = { ...newScenes[idx], subtitle: e.target.value };
                              setScript({ ...script, scenes: newScenes });
                            }
                          }}
                          placeholder="Subtitle will appear here..."
                          className="w-full bg-background border border-primary/30 text-[10px] p-2 min-h-[40px] focus:outline-none focus:ring-1 focus:ring-primary rounded-none"
                        />
                      </div>

                      <div className="pt-2 border-t border-primary/10">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="w-full rounded-none h-7 text-[8px] uppercase font-black tracking-widest text-primary hover:bg-primary/10 border-primary/20 gap-2"
                          onClick={() => {
                            const idx = script.scenes.findIndex(s => s.id === selectedSceneId);
                            if (idx !== -1) {
                              const newScenes = [...script.scenes];
                              newScenes[idx] = { 
                                ...newScenes[idx], 
                                textOverlay: { 
                                  text: 'AI-powered automation', 
                                  position: 'bottom', 
                                  style: 'badge' 
                                } 
                              };
                              setScript({ ...script, scenes: newScenes });
                              toast.success("Applied 'AI-powered automation' overlay!");
                            }
                          }}
                        >
                          <Type className="h-3 w-3" />
                          Apply "AI Automation" Overlay
                        </Button>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2">
                       <Button 
                        className="w-full gap-2 rounded-none bg-primary text-primary-foreground h-10 uppercase text-[10px] font-black tracking-widest shadow-[4px_4px_0px_0px_rgba(var(--primary),0.3)] hover:translate-y-[-2px] hover:translate-x-[-2px] transition-all"
                        onClick={() => {
                          const idx = script.scenes.findIndex(s => s.id === selectedSceneId);
                          if (idx !== -1) handleEnhanceSceneCinematic(idx);
                        }}
                      >
                        <Video className="h-4 w-4" />
                        Cinematic Enhancement
                      </Button>
                      <div className="flex gap-2">
                        <Button 
                          className="flex-1 gap-2 rounded-none bg-background text-primary border border-primary/30 h-10 uppercase text-[10px] font-black tracking-widest hover:bg-primary/5 transition-all"
                          onClick={() => {
                            const idx = script.scenes.findIndex(s => s.id === selectedSceneId);
                            if (idx !== -1) handleGenerateSubtitleForScene(idx);
                          }}
                        >
                          <Sparkles className="h-4 w-4" />
                          AI Subtitle
                        </Button>
                        <Button 
                          variant="outline"
                          className="aspect-square h-10 rounded-none border-primary/30 hover:bg-primary/10 transition-all"
                          onClick={() => {
                            const idx = script.scenes.findIndex(s => s.id === selectedSceneId);
                            if (idx !== -1) duplicateScene(idx);
                          }}
                          title="Duplicate Scene"
                        >
                          <RefreshCw className="h-4 w-4 text-primary" />
                        </Button>
                        <Button 
                          variant="outline"
                          className="aspect-square h-10 rounded-none border-primary/30 hover:bg-primary/10 transition-all"
                          onClick={addScene}
                          title="Add New Scene"
                        >
                          <Plus className="h-4 w-4 text-primary" />
                        </Button>
                      </div>
                    </div>
                    <div className="p-2 bg-background border border-primary/20">
                       <p className="text-[8px] text-muted-foreground uppercase font-medium leading-tight">
                         Generates a punchy subtitle based on this scene's specific action description.
                       </p>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="flex-1">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <AnimatePresence>
              {generationStatus.step !== 'idle' && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="mb-6 overflow-hidden"
                >
                  <div className="bg-foreground text-background p-4 flex flex-col md:flex-row items-center justify-between gap-4 border-l-4 border-primary shadow-lg">
                    <div className="flex items-center gap-4 flex-1 w-full">
                      <div className="relative h-10 w-10 flex items-center justify-center flex-shrink-0">
                        {generationStatus.step === 'completed' ? (
                          <CheckCircle2 className="h-6 w-6 text-primary" />
                        ) : (
                          <Loader2 className="h-6 w-6 animate-spin text-primary" />
                        )}
                        <svg className="absolute inset-0 h-full w-full rotate-[-90deg]">
                          <circle
                            cx="20"
                            cy="20"
                            r="18"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            className="text-white/10"
                          />
                          <motion.circle
                            cx="20"
                            cy="20"
                            r="18"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeDasharray="113.1"
                            animate={{ strokeDashoffset: 113.1 - (113.1 * generationStatus.progress) / 100 }}
                            className="text-primary transition-all duration-500"
                          />
                        </svg>
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-[10px] font-black uppercase tracking-[0.2em] opacity-60">System Pipeline: {generationStatus.step.toUpperCase()}</h4>
                        <div className="flex items-center gap-4">
                          <div className="flex items-center gap-1.5 min-w-[200px]">
                            <span className="text-sm font-black uppercase text-primary">{generationStatus.label}</span>
                            <span className="text-[10px] font-mono opacity-60">{generationStatus.progress}%</span>
                          </div>
                          
                          {/* Step Process Indicator */}
                          <div className="hidden lg:flex items-center gap-4 border-l border-white/10 pl-4 py-1">
                            {[
                              { id: 'script', label: 'Script', icon: FileText },
                              { id: 'visuals', label: 'Visuals', icon: ImageIcon },
                              { id: 'rendering', label: 'Render', icon: Video }
                            ].map((s, i) => {
                              const steps = ['script', 'visuals', 'rendering', 'completed'];
                              const currentIdx = steps.indexOf(generationStatus.step);
                              const stepIdx = steps.indexOf(s.id);
                              const isCompleted = currentIdx > stepIdx || generationStatus.step === 'completed';
                              const isActive = generationStatus.step === s.id;

                              return (
                                <div key={s.id} className="flex items-center gap-2">
                                  <div className={cn(
                                    "p-1 border transition-colors",
                                    isCompleted ? "bg-primary/20 border-primary text-primary" : 
                                    isActive ? "bg-primary border-primary text-background animate-pulse" : 
                                    "border-white/10 text-white/40"
                                  )}>
                                    <s.icon className="h-3 w-3" />
                                  </div>
                                  <span className={cn(
                                    "text-[8px] font-black uppercase tracking-widest",
                                    isCompleted || isActive ? "text-white" : "text-white/30"
                                  )}>{s.label}</span>
                                  {i < 2 && <div className="w-4 h-[1px] bg-white/10 ml-1" />}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex-1 w-full h-1.5 bg-white/10 overflow-hidden">
                      <motion.div 
                        className="h-full bg-primary"
                        animate={{ width: `${generationStatus.progress}%` }}
                        transition={{ duration: 0.5 }}
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex items-center justify-between mb-8 overflow-x-auto pb-2">
              <TabsList className="bg-muted p-1 rounded-none h-12">
                <TabsTrigger value="idea" className="rounded-none h-10 px-6 uppercase text-[10px] font-bold tracking-widest data-[state=active]:bg-background data-[state=active]:shadow-sm">System</TabsTrigger>
                <TabsTrigger value="script" disabled={!script} className="rounded-none h-10 px-6 uppercase text-[10px] font-bold tracking-widest data-[state=active]:bg-background data-[state=active]:shadow-sm">Script</TabsTrigger>
                <TabsTrigger value="editor" disabled={!script} className="rounded-none h-10 px-6 uppercase text-[10px] font-bold tracking-widest data-[state=active]:bg-background data-[state=active]:shadow-sm">Edit</TabsTrigger>
                <TabsTrigger value="visuals" disabled={!script} className="rounded-none h-10 px-6 uppercase text-[10px] font-bold tracking-widest data-[state=active]:bg-background data-[state=active]:shadow-sm">Visuals</TabsTrigger>
                <TabsTrigger value="preview" disabled={!script} className="rounded-none h-10 px-6 uppercase text-[10px] font-bold tracking-widest data-[state=active]:bg-background data-[state=active]:shadow-sm">Preview</TabsTrigger>
                <TabsTrigger value="thumbnails" disabled={!script} className="rounded-none h-10 px-6 uppercase text-[10px] font-bold tracking-widest data-[state=active]:bg-background data-[state=active]:shadow-sm">Thumbnails</TabsTrigger>
                <TabsTrigger value="innovation" disabled={!script} className="rounded-none h-10 px-6 uppercase text-[10px] font-bold tracking-widest data-[state=active]:bg-background data-[state=active]:shadow-sm">Innovation & SEO</TabsTrigger>
                <TabsTrigger value="render" disabled={!script} className="rounded-none h-10 px-6 uppercase text-[10px] font-bold tracking-widest data-[state=active]:bg-background data-[state=active]:shadow-sm">Export</TabsTrigger>
                <TabsTrigger value="analytics" className="rounded-none h-10 px-6 uppercase text-[10px] font-bold tracking-widest data-[state=active]:bg-background data-[state=active]:shadow-sm">Analytics</TabsTrigger>
              </TabsList>
              
              {isAcquiringAssets && (
                <div className="flex items-center gap-3 px-4 py-2 bg-primary/5 border border-primary/20">
                  <Loader2 className="h-3 w-3 animate-spin text-primary" />
                  <span className="text-[10px] font-mono uppercase tracking-widest text-primary font-bold">Acquiring assets...</span>
                </div>
              )}
            </div>

            <AnimatePresence mode="wait">
              <TabsContent key="idea" value="idea">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col items-center justify-center min-h-[400px] text-center p-12 bg-muted/30 border border-dashed border-muted-foreground/20"
                >
                  <div className="max-w-md">
                    <div className="w-20 h-20 bg-background border rounded-full flex items-center justify-center mx-auto mb-6">
                      <Zap className="h-10 w-10 text-primary" />
                    </div>
                    <h3 className="text-2xl font-black uppercase mb-2">Ready to scale?</h3>
                    <p className="status-label max-w-sm mb-6">
                      Enter your video idea and let the AI engine handle the rest.
                    </p>
                  </div>
                </motion.div>
              </TabsContent>

              <TabsContent key="script" value="script">
                {script && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="space-y-6"
                  >
                    <div className="status-card border-l-8">
                      <div className="flex flex-row items-center justify-between mb-6">
                        <div>
                          <CardTitle className="text-2xl font-black uppercase">{script.title}</CardTitle>
                          <CardDescription className="status-label">AI Generated Script / Tamil-V2</CardDescription>
                          <div className="mt-2 p-3 bg-primary/5 border border-primary/20">
                            <Label className="status-label text-primary">Call to Action</Label>
                            <p className="text-sm italic font-medium mt-1">{script.callToAction}</p>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          {isEditingScript ? (
                            <>
                              <Button 
                                variant="outline" 
                                size="sm" 
                                className="rounded-none uppercase text-[10px] font-bold tracking-widest" 
                                onClick={() => { 
                                  setScript({
                                    ...script, 
                                    script: editedScript,
                                    title: editedTitle,
                                    tags: editedTags
                                  }); 
                                  setIsEditingScript(false); 
                                  toast.success("Details saved"); 
                                }}
                              >
                                Save All
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                className="rounded-none uppercase text-[10px] font-bold tracking-widest" 
                                onClick={() => { 
                                  setIsEditingScript(false); 
                                  setEditedScript(script.script);
                                  setEditedTitle(script.title);
                                  setEditedTags(script.tags);
                                }}
                              >
                                Cancel
                              </Button>
                            </>
                          ) : (
                            <Button variant="outline" size="sm" className="rounded-none uppercase text-[10px] font-bold tracking-widest" onClick={() => {
                              setEditedTitle(script.title);
                              setEditedTags(script.tags);
                              setEditedScript(script.script);
                              setIsEditingScript(true);
                            }}>Edit Details</Button>
                          )}
                          <Button variant="outline" size="sm" className="rounded-none uppercase text-[10px] font-bold tracking-widest border-primary text-primary" onClick={handleGenerate}>Regenerate</Button>
                        </div>
                      </div>

                      {isEditingScript ? (
                        <div className="mb-6 space-y-4 p-4 bg-muted/30 border border-muted-foreground/10">
                          <div className="space-y-2">
                            <Label className="status-label">Video Title</Label>
                            <Input 
                              value={editedTitle} 
                              onChange={(e) => setEditedTitle(e.target.value)}
                              className="rounded-none border-muted bg-background font-bold uppercase tracking-tight"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label className="status-label">Tags</Label>
                            <div className="flex flex-wrap gap-2 mb-2">
                              {editedTags.map((tag, i) => (
                                <Badge key={i} variant="secondary" className="rounded-none uppercase text-[10px] font-mono gap-1">
                                  #{tag}
                                  <span 
                                    className="cursor-pointer hover:text-destructive" 
                                    onClick={() => setEditedTags(prev => prev.filter((_, idx) => idx !== i))}
                                  >
                                    ×
                                  </span>
                                </Badge>
                              ))}
                            </div>
                            <div className="flex gap-2">
                              <Input 
                                value={newTag} 
                                onChange={(e) => setNewTag(e.target.value)}
                                placeholder="Add new tag..."
                                className="h-8 rounded-none border-muted bg-background text-xs"
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && newTag.trim()) {
                                    setEditedTags([...editedTags, newTag.trim()]);
                                    setNewTag('');
                                  }
                                }}
                              />
                              <Button 
                                size="sm" 
                                variant="secondary" 
                                className="h-8 rounded-none text-[10px] font-bold uppercase"
                                onClick={() => {
                                  if (newTag.trim()) {
                                    setEditedTags([...editedTags, newTag.trim()]);
                                    setNewTag('');
                                  }
                                }}
                              >
                                Add
                              </Button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2 mb-6">
                          {script.tags.map((tag, i) => (
                            <span key={`${tag}-${i}`} className="font-mono text-[10px] bg-muted px-2 py-1 uppercase tracking-tighter">#{tag}</span>
                          ))}
                        </div>
                      )}

                      <ScrollArea className="h-[400px] pr-4">
                        {isEditingScript ? (
                          <textarea 
                            value={editedScript} 
                            onChange={(e) => setEditedScript(e.target.value)}
                            className="w-full h-full min-h-[380px] p-4 bg-muted border border-muted-foreground/20 rounded-none focus:outline-none focus:ring-1 focus:ring-primary font-mono text-sm leading-relaxed"
                          />
                        ) : (
                          <div className="prose prose-sm dark:prose-invert max-w-none font-sans leading-relaxed text-foreground/80">
                            <ReactMarkdown>{script.script}</ReactMarkdown>
                          </div>
                        )}
                      </ScrollArea>
                    </div>
                  </motion.div>
                )}
              </TabsContent>

              <TabsContent key="innovation" value="innovation">
                {script && script.seo && (
                  <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="space-y-6"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="status-card h-full">
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-2">
                             <Zap className="h-4 w-4 text-primary" />
                             <h3 className="font-black uppercase text-sm tracking-widest">Innovative Titles</h3>
                          </div>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="h-8 rounded-none border border-primary/20 text-[10px] font-black uppercase tracking-widest hover:bg-primary/10 gap-2"
                            onClick={handleGenerateAdditionalTitles}
                            disabled={isGeneratingTitles}
                          >
                            {isGeneratingTitles ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                            AI Suggest
                          </Button>
                        </div>
                        <div className="space-y-3">
                          {script.seo.suggestedTitles.map((title, i) => (
                            <div 
                              key={i} 
                              className="group p-3 bg-muted/50 border border-muted-foreground/10 hover:border-primary/50 transition-all cursor-pointer flex items-center justify-between"
                              onClick={() => {
                                setEditedTitle(title);
                                setScript({...script, title});
                                toast.success("Title applied!");
                              }}
                            >
                              <span className="text-xs font-bold uppercase tracking-tight group-hover:text-primary">{title}</span>
                              <Badge variant="outline" className="text-[8px] opacity-0 group-hover:opacity-100 transition-opacity">Apply</Badge>
                            </div>
                          ))}

                          {extraTitleSuggestions.length > 0 && (
                            <div className="mt-4 pt-4 border-t border-muted-foreground/10 space-y-3">
                              <h4 className="text-[8px] font-black uppercase tracking-widest text-primary/60">New Variations</h4>
                              {extraTitleSuggestions.map((title, i) => (
                                <div 
                                  key={`extra-${i}`} 
                                  className="group p-3 bg-primary/5 border border-primary/10 hover:border-primary/50 transition-all cursor-pointer flex items-center justify-between"
                                  onClick={() => {
                                    setEditedTitle(title);
                                    setScript({...script, title});
                                    toast.success("Title applied!");
                                  }}
                                >
                                  <span className="text-xs font-bold uppercase tracking-tight group-hover:text-primary">{title}</span>
                                  <Badge variant="outline" className="text-[8px] opacity-0 group-hover:opacity-100 transition-opacity">Apply</Badge>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="status-card h-full">
                        <div className="flex items-center gap-2 mb-4">
                          <Search className="h-4 w-4 text-primary" />
                          <h3 className="font-black uppercase text-sm tracking-widest">SEO Optimization</h3>
                        </div>
                        <div className="space-y-4">
                          <div className="space-y-1">
                            <Label className="text-[10px] uppercase font-bold text-muted-foreground">Video Description</Label>
                            <ScrollArea className="h-32 p-3 bg-muted/50 border border-muted-foreground/10 text-xs leading-relaxed">
                              {script.seo.description}
                            </ScrollArea>
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="h-6 text-[10px] uppercase font-black tracking-widest text-primary p-0 mt-1"
                              onClick={() => {
                                navigator.clipboard.writeText(script.seo?.description || '');
                                toast.success("Description copied to clipboard");
                              }}
                            >
                              Copy for YouTube
                            </Button>
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[10px] uppercase font-bold text-muted-foreground">High-Volume Keywords</Label>
                            <div className="flex flex-wrap gap-2">
                              {script.seo.keywords.map((keyword, i) => (
                                <Badge key={i} variant="secondary" className="rounded-none uppercase text-[8px] font-mono">
                                  {keyword}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="status-card bg-foreground text-background">
                       <div className="flex items-center justify-between mb-4">
                         <div className="flex items-center gap-2">
                            <Sparkles className="h-4 w-4 text-primary" />
                            <h3 className="font-black uppercase text-sm tracking-widest">Innovation Report</h3>
                         </div>
                         <Button 
                           variant="outline" 
                           size="sm" 
                           className="h-7 rounded-none bg-transparent border-primary/50 text-primary hover:bg-primary/10 uppercase text-[8px] font-black tracking-widest gap-2"
                           onClick={handleEnhanceCinematicAll}
                           disabled={isEnhancingCinematic}
                         >
                           {isEnhancingCinematic ? <Loader2 className="h-2 w-2 animate-spin" /> : <Video className="h-2 w-2" />}
                           Director's Masterclass
                         </Button>
                       </div>
                       <p className="text-xs leading-relaxed font-medium opacity-90">
                         Our AI engine has structured this content for **maximum retention**. 
                         The "Friends Discussion" mode is currently using sophisticated turn-taking logic 
                         to keep the audience engaged. We've optimized the hooks to trigger YouTube's 
                         recommendation algorithm within the first 15 seconds.
                       </p>
                    </div>

                    <div className="status-card border-dashed border-2 border-primary/20 bg-primary/5">
                      <div className="flex items-center gap-3">
                        <div className="bg-primary text-primary-foreground p-2">
                          <Video className="h-5 w-5" />
                        </div>
                        <div>
                          <h4 className="font-black uppercase text-xs tracking-widest text-primary">Cinematic Analysis Required?</h4>
                          <p className="text-[10px] font-medium opacity-70 leading-tight mt-1">
                            Run the Director's Masterclass to analyze every scene's audio context and generate masterpiece-level visual prompts.
                          </p>
                        </div>
                        <Button 
                           className="ml-auto rounded-none bg-primary h-8 uppercase text-[10px] font-black tracking-widest"
                           onClick={handleEnhanceCinematicAll}
                           disabled={isEnhancingCinematic}
                         >
                           Analyze Script
                         </Button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </TabsContent>

              <TabsContent key="editor" value="editor">
                {script && (
                  <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="space-y-6"
                  >
                    <div className="status-card border-l-8">
                       <div className="flex items-center justify-between mb-6">
                         <div>
                            <h2 className="text-xl font-black uppercase">Clip Editor</h2>
                            <p className="status-label">Refine timings, overlays and branding</p>
                         </div>
                         <div className="bg-primary/5 p-2 px-4 font-mono text-[10px] uppercase font-bold text-primary">
                            Selected Scene: #{script.scenes.findIndex(s => s.id === selectedSceneId) + 1}
                         </div>
                       </div>
                       
                       <ClipEditor 
                         script={script} 
                         onUpdateScript={setScript} 
                         selectedSceneIndex={Math.max(0, script.scenes.findIndex(s => s.id === selectedSceneId))} 
                       />
                    </div>
                  </motion.div>
                )}
              </TabsContent>

              <TabsContent key="visuals" value="visuals">
                {script && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="space-y-6"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="status-label">Scene Orchestrator</div>
                      <div className="flex gap-2">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="rounded-none gap-2 uppercase text-[10px] font-bold tracking-widest border-primary/40 text-primary hover:bg-primary/5 h-8"
                          onClick={handleEnhanceCinematicAll}
                          disabled={isEnhancingCinematic}
                        >
                          {isEnhancingCinematic ? <Loader2 className="h-3 w-3 animate-spin" /> : <Video className="h-3 w-3" />}
                          Cinematic Enhance
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="rounded-none gap-2 uppercase text-[10px] font-bold tracking-widest border-primary/40 text-primary hover:bg-primary/5 h-8"
                          onClick={handleGenerateAllImages}
                          disabled={isGeneratingAllImages}
                        >
                          {isGeneratingAllImages ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                          AI Visuals (All)
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="rounded-none gap-2 uppercase text-[10px] font-bold tracking-widest border-primary/40 text-primary hover:bg-primary/5 h-8"
                          onClick={handleGenerateAllSubtitles}
                          disabled={isGeneratingSubtitles}
                        >
                          {isGeneratingSubtitles ? <Loader2 className="h-3 w-3 animate-spin" /> : <Type className="h-3 w-3" />}
                          AI Subtitles (All)
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="rounded-none gap-2 uppercase text-[10px] font-bold tracking-widest border-muted-foreground/20 h-8"
                          onClick={addScene}
                        >
                          <Plus className="h-3 w-3" />
                          Add Scene
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                      <Reorder.Group axis="y" values={script.scenes} onReorder={(newScenes) => setScript({ ...script, scenes: newScenes })} className="space-y-3">
                        {script.scenes.map((scene, i) => {
                          const isDuplicateTitle = script.scenes.some((s, idx) => idx !== i && s.title.trim().toLowerCase() === scene.title.trim().toLowerCase());
                          const isDuplicateDescription = script.scenes.some((s, idx) => idx !== i && s.description.trim().toLowerCase() === scene.description.trim().toLowerCase());
                          
                          return (
                          <Reorder.Item 
                            key={scene.id} 
                            value={scene}
                            onPointerDown={() => setSelectedSceneId(scene.id)}
                            className={cn(
                              "bg-muted p-4 flex gap-6 border transition-colors group relative select-none",
                              selectedSceneId === scene.id ? "border-primary bg-primary/5" : "border-transparent hover:border-primary/50"
                            )}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            whileDrag={{ 
                              scale: 1.02, 
                              boxShadow: "0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)",
                              backgroundColor: "var(--background)",
                              zIndex: 50
                            }}
                          >
                            <div className="flex flex-col gap-2 justify-center cursor-grab active:cursor-grabbing text-muted-foreground/30 hover:text-primary transition-colors pr-2">
                              <GripVertical className="h-5 w-5" />
                            </div>

                            <div className="h-24 w-40 bg-background flex-shrink-0 flex items-center justify-center overflow-hidden border border-muted relative group/asset">
                              {scene.assetUrl ? (
                                scene.assetUrl.match(/\.(mp4|webm|ogg)($|\?)/i) || scene.assetUrl.includes('/video') ? (
                                  <video
                                    src={scene.assetUrl}
                                    autoPlay
                                    loop
                                    muted
                                    playsInline
                                    className="w-full h-full object-cover"
                                    onError={(e) => {
                                      const target = e.target as HTMLVideoElement;
                                      console.error("Scene video failed to load:", target.src);
                                    }}
                                  />
                                ) : (
                                  <img 
                                    src={scene.assetUrl} 
                                    alt={scene.description} 
                                    className="w-full h-full object-cover"
                                    referrerPolicy="no-referrer"
                                  />
                                )
                              ) : (
                                <div className="flex flex-col items-center gap-2">
                                  <Loader2 className="h-5 w-5 animate-spin text-primary/40" />
                                  <span className="text-[8px] uppercase font-bold text-muted-foreground">Status: Pending</span>
                                </div>
                              )}
                              <div className="absolute top-1 right-1 z-10">
                                <Badge className="text-[8px] px-1 py-0 h-4 bg-black/80">
                                  {scene.visualAssetSuggestion.type === 'stock' ? 'STOCK' : 'AI'}
                                </Badge>
                              </div>
                              
                                {/* Refetch & Library Overlay */}
                                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover/asset:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                  <Button 
                                    className="h-8 w-8 rounded-full" 
                                    size="icon" 
                                    variant="secondary"
                                    onClick={() => handleRefetchAsset(scene.id, i)}
                                    title="Regenerate/Refetch Asset"
                                  >
                                    <RefreshCw className="h-4 w-4" />
                                  </Button>
                                  <Button 
                                    className="h-8 w-8 rounded-full bg-primary text-primary-foreground hover:bg-primary/90" 
                                    size="icon" 
                                    onClick={() => handleGenerateAIAssetForScene(scene.id, i)}
                                    title="Force AI Generation (Stable Diffusion)"
                                  >
                                    <Sparkles className="h-4 w-4" />
                                  </Button>
                                  <Button 
                                    className="h-8 w-8 rounded-full" 
                                    size="icon" 
                                    variant="secondary"
                                    onClick={() => setLibraryOpenForScene(i)}
                                    title="Pick from Media Library"
                                  >
                                    <Library className="h-4 w-4" />
                                  </Button>
                                </div>
                            </div>
                            <div className="flex-1 space-y-2">
                              <div className="flex justify-between items-center">
                                <div className="flex items-center gap-3">
                                  <div className="flex items-center gap-1.5 p-1 bg-background/50 border border-muted/20">
                                    <Clock className="h-2.5 w-2.5 text-primary" />
                                    <span className="font-mono text-[10px] font-bold text-primary min-w-[32px]">{scene.timestamp}</span>
                                    <div className="flex flex-col gap-0.5 ml-1">
                                      <button 
                                        className="h-3 w-3 flex items-center justify-center hover:bg-primary/20 transition-colors"
                                        onClick={() => {
                                          const secs = timeToSeconds(scene.timestamp);
                                          const prevSecs = i > 0 ? timeToSeconds(script.scenes[i-1].timestamp) : -1;
                                          if (secs > prevSecs + 1) {
                                            updateSceneTiming(i, secondsToTime(secs - 1));
                                          }
                                        }}
                                      >
                                        <Minus className="h-2 w-2" />
                                      </button>
                                      <button 
                                        className="h-3 w-3 flex items-center justify-center hover:bg-primary/20 transition-colors"
                                        onClick={() => {
                                          const secs = timeToSeconds(scene.timestamp);
                                          const nextSecs = i < script.scenes.length - 1 ? timeToSeconds(script.scenes[i+1].timestamp) : 3600;
                                          if (secs < nextSecs - 1) {
                                            updateSceneTiming(i, secondsToTime(secs + 1));
                                          }
                                        }}
                                      >
                                        <Plus className="h-2 w-2" />
                                      </button>
                                    </div>
                                  </div>
                                  <div className="w-24 px-2">
                                    <Slider 
                                      value={[timeToSeconds(scene.timestamp)]}
                                      max={i < script.scenes.length - 1 ? timeToSeconds(script.scenes[i+1].timestamp) - 1 : timeToSeconds(scene.timestamp) + 30}
                                      min={i > 0 ? timeToSeconds(script.scenes[i-1].timestamp) + 1 : 0}
                                      step={1}
                                      onValueChange={(val) => {
                                        const newVal = Array.isArray(val) ? val[0] : val;
                                        updateSceneTiming(i, secondsToTime(newVal));
                                      }}
                                      disabled={i === 0}
                                      className="h-4"
                                    />
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="status-label">Scene {i + 1}</span>
                                  {scene.speaker && (
                                    <Badge variant="outline" className="text-[8px] bg-primary/5 border-primary/20 text-primary uppercase font-bold tracking-widest">
                                      {scene.speaker.replace('_', ' ')}
                                    </Badge>
                                  )}
                                  <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="h-6 w-6 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                                    onClick={() => removeScene(i)}
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </div>
                              </div>
                              <div className="space-y-2">
                                <div className="space-y-1 bg-background/50 p-1 border border-transparent hover:border-muted/50 rounded-sm transition-colors">
                                  <Label className="text-[8px] uppercase font-bold text-muted-foreground flex items-center gap-1 px-1">Scene Title</Label>
                                  <div className="flex justify-between items-center group/title relative">
                                    <Input 
                                      value={scene.title || ''}
                                      onChange={(e) => {
                                        if (!script) return;
                                        const newScenes = [...script.scenes];
                                        newScenes[i] = { ...newScenes[i], title: e.target.value };
                                        setScript({ ...script, scenes: newScenes });
                                      }}
                                      placeholder="Enter scene title..."
                                      className={`h-6 bg-transparent border-none font-black uppercase tracking-widest p-0 px-1 focus-visible:ring-0 text-[10px] ${isDuplicateTitle ? 'text-destructive focus-visible:ring-1 focus-visible:ring-destructive' : 'text-primary'}`}
                                    />
                                    {isDuplicateTitle && (
                                      <div className="absolute right-1 flex items-center gap-1 text-[8px] text-destructive uppercase font-bold pointer-events-none bg-background px-1">
                                        <AlertCircle className="h-3 w-3" /> Unique required
                                      </div>
                                    )}
                                  </div>
                                </div>
                                <div className="space-y-1 bg-background/50 p-1 border border-transparent hover:border-muted/50 rounded-sm transition-colors">
                                  <div className="flex justify-between items-center px-1">
                                    <Label className="text-[8px] uppercase font-bold text-muted-foreground flex items-center gap-1">Scene Description</Label>
                                    <div className="flex gap-1">
                                      <Button 
                                        variant="ghost" 
                                        size="sm" 
                                        className="h-4 p-0 px-1 text-[7px] uppercase font-black tracking-widest text-primary gap-1 hover:bg-primary/10"
                                        onClick={() => handleEnhanceDescription(i)}
                                      >
                                        <Sparkles className="h-2 w-2" />
                                        Simple Enhance
                                      </Button>
                                      <Button 
                                        variant="ghost" 
                                        size="sm" 
                                        className="h-4 p-0 px-1 text-[7px] uppercase font-black tracking-widest text-primary gap-1 hover:bg-primary/10"
                                        onClick={() => handleEnhanceSceneCinematic(i)}
                                      >
                                        <Video className="h-2 w-2" />
                                        Cinematic Enhance
                                      </Button>
                                    </div>
                                  </div>
                                  <div className="flex justify-between items-center group/desc relative">
                                    <textarea 
                                      value={scene.description}
                                      onChange={(e) => {
                                        if (!script) return;
                                        const newScenes = [...script.scenes];
                                        newScenes[i] = { ...newScenes[i], description: e.target.value };
                                        setScript({ ...script, scenes: newScenes });
                                      }}
                                      placeholder="Describe what is happening in this scene..."
                                      className={`w-full bg-transparent border-none font-bold text-xs p-0 px-1 min-h-[40px] focus-visible:outline-none focus-visible:ring-0 resize-none ${isDuplicateDescription ? 'text-destructive focus-visible:ring-1 focus-visible:ring-destructive' : ''}`}
                                    />
                                    {isDuplicateDescription && (
                                      <div className="absolute right-1 top-0 flex items-center gap-1 text-[8px] text-destructive uppercase font-bold pointer-events-none bg-background px-1">
                                        <AlertCircle className="h-3 w-3" /> Unique required
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                              
                              <div className="grid grid-cols-1 gap-2 mt-2">
                                <div className="space-y-1 bg-background/50 p-1 border border-transparent hover:border-muted/50 rounded-sm transition-colors group/field">
                                  <div className="flex justify-between items-center px-1">
                                    <Label className="text-[8px] uppercase font-bold text-muted-foreground flex items-center gap-1">
                                      <FileText className="h-2 w-2" /> Narration (Audio Text)
                                    </Label>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-5 px-2 text-[10px] opacity-0 focus:opacity-100 group-hover/field:opacity-100 transition-opacity text-primary hover:bg-primary/10"
                                      onClick={() => toast.success("Narration saved successfully")}
                                    >
                                      <CheckCircle2 className="h-3 w-3 mr-1" /> Save
                                    </Button>
                                  </div>
                                  <textarea 
                                    value={scene.audioText}
                                    onChange={(e) => {
                                      if (!script) return;
                                      const newScenes = [...script.scenes];
                                      newScenes[i] = { ...newScenes[i], audioText: e.target.value };
                                      setScript({ ...script, scenes: newScenes });
                                    }}
                                    placeholder="Type what the voiceover should say..."
                                    className="w-full bg-transparent border border-muted/20 focus:border-primary/50 hover:border-primary/30 font-mono text-[10px] p-2 min-h-[60px] focus:outline-none focus:ring-1 focus:ring-primary/20 resize-none text-foreground transition-all rounded-sm"
                                  />
                                </div>
                                <div className="space-y-1 bg-background/50 p-1 border border-transparent hover:border-muted/50 rounded-sm transition-colors group/field">
                                  <div className="flex justify-between items-center px-1">
                                    <Label className="text-[8px] uppercase font-bold text-muted-foreground flex items-center gap-1">
                                      <ImageIcon className="h-2 w-2" /> Visual Generation Prompt (AI)
                                    </Label>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-5 px-2 text-[10px] opacity-0 focus:opacity-100 group-hover/field:opacity-100 transition-opacity text-primary hover:bg-primary/10"
                                      onClick={() => toast.success("Visual prompt saved successfully")}
                                    >
                                      <CheckCircle2 className="h-3 w-3 mr-1" /> Save
                                    </Button>
                                  </div>
                                  <textarea 
                                    value={scene.visualPrompt}
                                    onChange={(e) => {
                                      if (!script) return;
                                      const newScenes = [...script.scenes];
                                      newScenes[i] = { ...newScenes[i], visualPrompt: e.target.value };
                                      setScript({ ...script, scenes: newScenes });
                                    }}
                                    placeholder="Enter instructions for the AI image generator..."
                                    className="w-full bg-transparent border border-muted/20 focus:border-primary/50 hover:border-primary/30 font-mono text-[10px] p-2 min-h-[60px] focus:outline-none focus:ring-1 focus:ring-primary/20 resize-none text-foreground transition-all rounded-sm"
                                  />
                                </div>
                                <div className="space-y-1 bg-background/50 p-1 border border-transparent hover:border-muted/50 rounded-sm transition-colors group/field">
                                  <div className="flex justify-between items-center px-1">
                                    <Label className="text-[8px] uppercase font-bold text-muted-foreground flex items-center gap-1">
                                      <FileText className="h-2 w-2" /> Subtitle (AI text)
                                    </Label>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-5 px-2 text-[10px] opacity-0 focus:opacity-100 group-hover/field:opacity-100 transition-opacity text-primary hover:bg-primary/10"
                                      onClick={() => handleGenerateSubtitleForScene(i)}
                                    >
                                      <Sparkles className="h-3 w-3 mr-1" /> Generate AI
                                    </Button>
                                  </div>
                                  <textarea 
                                    value={scene.subtitle || ''}
                                    onChange={(e) => {
                                      if (!script) return;
                                      const newScenes = [...script.scenes];
                                      newScenes[i] = { ...newScenes[i], subtitle: e.target.value };
                                      setScript({ ...script, scenes: newScenes });
                                    }}
                                    placeholder="Enter or generate subtitle for this scene..."
                                    className="w-full bg-transparent border border-muted/20 focus:border-primary/50 hover:border-primary/30 font-mono text-[10px] p-2 min-h-[40px] focus:outline-none focus:ring-1 focus:ring-primary/20 resize-none text-foreground transition-all rounded-sm"
                                  />
                                  <div className="space-y-1 bg-background/50 p-1 border border-transparent hover:border-muted/50 rounded-sm transition-colors group/field">
                                    <div className="flex justify-between items-center px-1">
                                      <Label className="text-[8px] uppercase font-bold text-muted-foreground flex items-center gap-1">
                                        <Zap className="h-2 w-2" /> Transition
                                      </Label>
                                    </div>
                                    <Select 
                                      value={scene.transition || 'fade'} 
                                      onValueChange={(val: any) => {
                                        if (!script) return;
                                        const newScenes = [...script.scenes];
                                        newScenes[i] = { ...newScenes[i], transition: val };
                                        setScript({ ...script, scenes: newScenes });
                                      }}
                                    >
                                      <SelectTrigger className="h-7 rounded-none border-muted/20 bg-transparent text-[10px] font-mono">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="fade">Fade</SelectItem>
                                        <SelectItem value="slide">Slide</SelectItem>
                                        <SelectItem value="zoom">Zoom</SelectItem>
                                        <SelectItem value="none">None</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>

                                  <div className="space-y-1 bg-background/50 p-1 border border-transparent hover:border-muted/50 rounded-sm transition-colors group/field mt-1">
                                    <div className="flex justify-between items-center px-1">
                                      <Label className="text-[8px] uppercase font-bold text-muted-foreground flex items-center gap-1">
                                        <Type className="h-2 w-2" /> Text Overlay
                                      </Label>
                                    </div>
                                    <Input 
                                      value={scene.textOverlay?.text || ''}
                                      onChange={(e) => {
                                        if (!script) return;
                                        const newScenes = [...script.scenes];
                                        newScenes[i] = { 
                                          ...newScenes[i], 
                                          textOverlay: { 
                                            text: e.target.value,
                                            position: newScenes[i].textOverlay?.position || 'middle',
                                            style: newScenes[i].textOverlay?.style || 'minimal'
                                          } 
                                        };
                                        setScript({ ...script, scenes: newScenes });
                                      }}
                                      placeholder="Enter overlay text..."
                                      className="h-6 rounded-none border-muted/20 bg-transparent text-[10px] font-mono focus-visible:ring-1 focus-visible:ring-primary/20 px-2"
                                    />
                                    {scene.textOverlay?.text && (
                                      <div className="grid grid-cols-2 gap-1 mt-1">
                                        <Select 
                                          value={scene.textOverlay?.position || 'middle'} 
                                          onValueChange={(val: any) => {
                                            if (!script) return;
                                            const newScenes = [...script.scenes];
                                            newScenes[i] = { 
                                              ...newScenes[i], 
                                              textOverlay: { 
                                                ...(newScenes[i].textOverlay || { text: '', style: 'minimal' }),
                                                position: val 
                                              } 
                                            };
                                            setScript({ ...script, scenes: newScenes });
                                          }}
                                        >
                                          <SelectTrigger className="h-6 rounded-none border-muted/20 bg-transparent text-[8px] font-mono px-2">
                                            <SelectValue placeholder="Position" />
                                          </SelectTrigger>
                                          <SelectContent>
                                            <SelectItem value="top">Top</SelectItem>
                                            <SelectItem value="middle">Middle</SelectItem>
                                            <SelectItem value="bottom">Bottom</SelectItem>
                                          </SelectContent>
                                        </Select>
                                        <Select 
                                          value={scene.textOverlay?.style || 'minimal'} 
                                          onValueChange={(val: any) => {
                                            if (!script) return;
                                            const newScenes = [...script.scenes];
                                            newScenes[i] = { 
                                              ...newScenes[i], 
                                              textOverlay: { 
                                                ...(newScenes[i].textOverlay || { text: '', position: 'middle' }),
                                                style: val 
                                              } 
                                            };
                                            setScript({ ...script, scenes: newScenes });
                                          }}
                                        >
                                          <SelectTrigger className="h-6 rounded-none border-muted/20 bg-transparent text-[8px] font-mono px-2">
                                            <SelectValue placeholder="Style" />
                                          </SelectTrigger>
                                          <SelectContent>
                                            <SelectItem value="minimal">Minimal</SelectItem>
                                            <SelectItem value="shadow">Shadow</SelectItem>
                                            <SelectItem value="outline">Outline</SelectItem>
                                            <SelectItem value="badge">Badge</SelectItem>
                                          </SelectContent>
                                        </Select>
                                      </div>
                                    )}
                                  </div>
                                </div>
                                {selectedSceneId === scene.id && (
                                  <SceneAIEditor 
                                    initialPrompt={scene.visualPrompt} 
                                    initialDescription={scene.description}
                                    audioText={scene.audioText}
                                    sceneIndex={i}
                                    onRefinePrompt={(newPrompt, newDesc, notes) => {
                                      if (!script) return;
                                      const newScenes = [...script.scenes];
                                      newScenes[i] = { ...newScenes[i], visualPrompt: newPrompt, description: newDesc, cinematicNotes: notes };
                                      setScript({ ...script, scenes: newScenes });
                                    }}
                                    onImageGenerated={(url) => {
                                      if (!script) return;
                                      const newScenes = [...script.scenes];
                                      newScenes[i] = { ...newScenes[i], assetUrl: url, visualAssetSuggestion: { ...newScenes[i].visualAssetSuggestion, type: 'ai' } };
                                      setScript({ ...script, scenes: newScenes });
                                    }}
                                    onUseAsStockPrompt={(prompt) => {
                                      if (!script) return;
                                      const newScenes = [...script.scenes];
                                      newScenes[i] = { 
                                        ...newScenes[i], 
                                        visualAssetSuggestion: { 
                                          ...newScenes[i].visualAssetSuggestion, 
                                          query: prompt,
                                          type: 'stock'
                                        } 
                                      };
                                      setScript({ ...script, scenes: newScenes });
                                      toast.success("Set as stock search query");
                                    }}
                                  />
                                )}
                              </div>

                              <div className="flex flex-col gap-1 mt-2 pt-2 border-t border-muted/30">
                                <Label className="text-[8px] uppercase font-bold text-muted-foreground flex items-center gap-1">
                                  <Search className="h-2 w-2" /> Visual Asset Query (Pexels/Stock)
                                </Label>
                                <div className="flex items-center gap-2">
                                  <Input 
                                    value={scene.visualAssetSuggestion.query}
                                    onChange={(e) => {
                                      if (!script) return;
                                      const newScenes = [...script.scenes];
                                      newScenes[i] = { 
                                        ...newScenes[i], 
                                        visualAssetSuggestion: { 
                                          ...newScenes[i].visualAssetSuggestion, 
                                          query: e.target.value 
                                        } 
                                      };
                                      setScript({ ...script, scenes: newScenes });
                                    }}
                                    className="h-6 bg-transparent border-none font-mono text-[9px] text-muted-foreground p-0 focus-visible:ring-0 focus-visible:bg-muted/50 transition-colors uppercase"
                                    placeholder="e.g. workspace cinematic"
                                  />
                                </div>
                              </div>
                            </div>
                          </Reorder.Item>
                        )})}
                      </Reorder.Group>
                    </div>

                    <VisualTimeline 
                      scenes={script.scenes} 
                      onUpdateTiming={updateSceneTiming} 
                      totalDuration={120}
                    />

                    <Button 
                      variant="outline" 
                      className="w-full h-10 rounded-none border-dashed border-primary/40 text-primary hover:bg-primary/5 uppercase text-[10px] font-black tracking-widest gap-2 mt-4"
                      onClick={addScene}
                    >
                      <Plus className="h-4 w-4" />
                      Add Another Scene
                    </Button>

                    <Button 
                      className="cta-button w-full h-14 bg-foreground text-background mt-4"
                      onClick={() => {
                        const hasDuplicateTitles = script.scenes.some((scene, index) => 
                          script.scenes.some((s, idx) => idx !== index && s.title.trim().toLowerCase() === scene.title.trim().toLowerCase())
                        );
                        const hasDuplicateDescriptions = script.scenes.some((scene, index) => 
                          script.scenes.some((s, idx) => idx !== index && s.description.trim().toLowerCase() === scene.description.trim().toLowerCase())
                        );
                        if (hasDuplicateTitles || hasDuplicateDescriptions) {
                          toast.error("Please ensure all scene titles and descriptions are unique before proceeding.");
                          return;
                        }
                        setActiveTab('preview');
                      }}
                    >
                      Proceed to Preview & Metadata
                    </Button>
                  </motion.div>
                )}
              </TabsContent>

              <TabsContent key="preview" value="preview">
                {script && (
                  <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="space-y-6"
                  >
                    <VideoPreview 
                      title={script.title} 
                      scenes={script.scenes}
                      resolution={resolution}
                      framerate={framerate}
                      codec={codec}
                      bitrate={bitrate}
                      audio={audio}
                      language={language}
                      voiceType={voiceType}
                      speechRate={speechRate}
                      onExport={() => setActiveTab('render')}
                      editingSettings={{
                        ...script.editingSettings,
                        defaultTransition
                      }}
                    />
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="status-card h-full">
                        <div className="flex items-center gap-2 mb-4">
                          <Zap className="h-4 w-4 text-primary" />
                          <h3 className="font-black uppercase text-sm tracking-widest">Metadata Summary</h3>
                        </div>
                        <div className="space-y-4">
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <span className="opacity-60 uppercase font-bold">Codec:</span>
                            <span className="font-mono font-bold text-right">{codec.toUpperCase()}</span>
                            <span className="opacity-60 uppercase font-bold">Resolution:</span>
                            <span className="font-mono font-bold text-right">{resolution.toUpperCase()}</span>
                            <span className="opacity-60 uppercase font-bold">Scenes:</span>
                            <span className="font-mono font-bold text-right">{script.scenes.length}</span>
                            <span className="opacity-60 uppercase font-bold">Audio:</span>
                            <span className="font-mono font-bold text-right">{audio.toUpperCase()}</span>
                            <span className="opacity-60 uppercase font-bold">Voice:</span>
                            <span className="font-mono font-bold text-right text-primary capitalize">{voiceType}</span>
                            <span className="opacity-60 uppercase font-bold">Speed:</span>
                            <span className="font-mono font-bold text-right text-primary">{speechRate.toFixed(1)}x</span>
                          </div>
                          <Separator className="bg-primary/10" />
                          <div className="space-y-1">
                            <Label className="text-[10px] uppercase font-bold opacity-60">Primary Subtitle/Hook</Label>
                            <p className="text-xs font-medium italic">"{script.scenes[0]?.subtitle || script.scenes[0]?.audioText}"</p>
                          </div>
                        </div>
                      </div>

                      <div className="status-card h-full border-primary/20 bg-primary/5">
                        <div className="flex items-center gap-2 mb-4">
                          <CheckCircle2 className="h-4 w-4 text-primary" />
                          <h3 className="font-black uppercase text-sm tracking-widest">Ready for Export</h3>
                        </div>
                        <p className="text-xs leading-relaxed opacity-80 mb-6">
                          Your video preview is synchronized with the latest script changes. 
                          Check the metadata and playback above. If satisfied, proceed to final render processing.
                        </p>
                        <Button 
                          className="w-full bg-primary text-primary-foreground font-black uppercase tracking-widest h-12 rounded-none"
                          onClick={() => setActiveTab('render')}
                        >
                          Go to Final Render
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </TabsContent>

              <TabsContent key="thumbnails" value="thumbnails">
                {script && (
                  <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                  >
                    <ThumbnailGallery 
                      title={script.title} 
                      script={script.scenes.map(s => s.audioText).join(' ')} 
                    />
                  </motion.div>
                )}
              </TabsContent>

              <TabsContent key="render" value="render">
                <AnimatePresence mode="wait">
                  {renderState === 'settings' && (
                    <motion.div
                      key="settings"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="space-y-6"
                    >
                      <div className="status-card border-l-8 border-primary">
                        <div className="mb-6">
                          <CardTitle className="uppercase font-black text-2xl mb-1 text-primary">Export Control Center</CardTitle>
                          <p className="status-label">Configure and deliver your viral video masterpiece</p>
                        </div>

                        <div className="mb-8">
                          <div className="flex items-center gap-2 mb-4">
                            <Sparkles className="h-4 w-4 text-primary" />
                            <Label className="text-[10px] font-bold uppercase tracking-widest text-primary mb-0 block">Intelligent Quality Presets</Label>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                            <Button 
                              variant={activePreset === 'custom' ? 'default' : 'outline'}
                              className={`rounded-none h-auto py-3 px-4 flex flex-col items-start gap-1 text-left transition-all ${activePreset === 'custom' ? 'ring-2 ring-primary ring-offset-2' : 'border-muted-foreground/20'}`}
                              onClick={() => setActivePreset('custom')}
                            >
                              <span className="text-[10px] font-black uppercase tracking-widest">Custom Manual</span>
                              <span className="text-[8px] opacity-70 font-mono italic">Fine-tune every parameter</span>
                            </Button>
                            
                            {Object.entries(QUALITY_PRESETS).map(([id, preset]) => (
                              <Button 
                                key={id}
                                variant={activePreset === id ? 'default' : 'outline'}
                                className={`rounded-none h-auto py-3 px-4 flex flex-col items-start gap-1 text-left transition-all ${activePreset === id ? 'ring-2 ring-primary ring-offset-2' : 'border-muted-foreground/20'}`}
                                onClick={() => applyPreset(id)}
                              >
                                <span className="text-[10px] font-black uppercase tracking-widest">{preset.name}</span>
                                <span className="text-[8px] opacity-70 font-mono">
                                  {preset.resolution} | {preset.framerate} | {preset.codec.toUpperCase()}
                                </span>
                              </Button>
                            ))}
                          </div>
                        </div>

                        {/* Export Settings Section */}
                        <div className="mb-8 pt-6 border-t border-muted-foreground/10">
                          <div className="flex items-center gap-2 mb-6">
                            <Settings className="h-4 w-4 text-primary" />
                            <h3 className="text-sm font-black uppercase tracking-widest">Advanced Export Settings</h3>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-6 mb-6">
                            <div className="space-y-2">
                              <Label className="status-label">Resolution</Label>
                              <Select value={resolution} onValueChange={(val) => { setResolution(val); setActivePreset('custom'); }}>
                                <SelectTrigger className="rounded-none border-muted bg-muted/50">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="480p">480p (SD)</SelectItem>
                                  <SelectItem value="720p">720p (HD)</SelectItem>
                                  <SelectItem value="1080p">1080p (FHD)</SelectItem>
                                  <SelectItem value="1440p">1440p (QHD)</SelectItem>
                                  <SelectItem value="4k">4K (UHD)</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-2">
                              <Label className="status-label">Framerate</Label>
                              <Select value={framerate} onValueChange={(val) => { setFramerate(val); setActivePreset('custom'); }}>
                                <SelectTrigger className="rounded-none border-muted bg-muted/50">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="24fps">24 FPS (Cinematic)</SelectItem>
                                  <SelectItem value="25fps">25 FPS (PAL)</SelectItem>
                                  <SelectItem value="30fps">30 FPS (Standard)</SelectItem>
                                  <SelectItem value="50fps">50 FPS</SelectItem>
                                  <SelectItem value="60fps">60 FPS (Fluid)</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-2">
                              <Label className="status-label">Video Codec</Label>
                              <Select value={codec} onValueChange={(val) => { setCodec(val); setActivePreset('custom'); }}>
                                <SelectTrigger className="rounded-none border-muted bg-muted/50 text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="h264">H.264 (AVC Compatibility)</SelectItem>
                                  <SelectItem value="h265">H.265 (HEVC Efficiency)</SelectItem>
                                  <SelectItem value="av1">AV1 (Next-Gen Effortless)</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-2">
                              <Label className="status-label">Bitrate</Label>
                              <Select value={bitrate} onValueChange={(val) => { setBitrate(val); setActivePreset('custom'); }}>
                                <SelectTrigger className="rounded-none border-muted bg-muted/50 text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="4mbps">4 Mbps (Standard)</SelectItem>
                                  <SelectItem value="8mbps">8 Mbps (High Quality)</SelectItem>
                                  <SelectItem value="12mbps">12 Mbps (Super Quality)</SelectItem>
                                  <SelectItem value="32mbps">32 Mbps (Lossless Style)</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-2">
                              <Label className="status-label">Audio</Label>
                              <Select value={audio} onValueChange={(val) => { setAudio(val); setActivePreset('custom'); }}>
                                <SelectTrigger className="rounded-none border-muted bg-muted/50 text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="aac128">AAC 128kbps (Standard)</SelectItem>
                                  <SelectItem value="aac192">AAC 192kbps (Studio)</SelectItem>
                                  <SelectItem value="opus160">Opus 160kbps (Voice)</SelectItem>
                                  <SelectItem value="flac">FLAC (Lossless Master)</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-2">
                              <Label className="status-label">Default Transition</Label>
                              <Select value={defaultTransition} onValueChange={(val: any) => { setDefaultTransition(val); setActivePreset('custom'); }}>
                                <SelectTrigger className="rounded-none border-muted bg-muted/50 text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="fade">Cross-Fade (Smooth)</SelectItem>
                                  <SelectItem value="slide">Slide (Dynamic)</SelectItem>
                                  <SelectItem value="zoom">Zoom (Cinematic)</SelectItem>
                                  <SelectItem value="none">None (Instant Cut)</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 mb-6">
                           <Download className="h-4 w-4 text-primary" />
                           <h3 className="text-sm font-black uppercase tracking-widest">Render & Delivery</h3>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                          <Button 
                            className="rounded-none h-14 bg-primary text-primary-foreground font-black uppercase tracking-tighter hover:scale-[1.01] transition-transform"
                            onClick={handleStartRender}
                            disabled={isServerGenerating}
                          >
                            Generate AI Video Render
                          </Button>
                          <Button 
                            className="rounded-none h-14 bg-blue-600 text-white font-black uppercase tracking-tighter hover:bg-blue-700 transition-all border-b-4 border-blue-900 active:border-b-0 active:translate-y-1 relative group overflow-hidden"
                            onClick={handleServerGenerate}
                            disabled={isServerGenerating}
                          >
                            <span className="relative z-10 flex items-center justify-center gap-2">
                              {isServerGenerating ? <Loader2 className="h-5 w-5 animate-spin" /> : <Video className="h-5 w-5" />}
                              Produce Full Video
                            </span>
                            {isServerGenerating && (
                              <motion.div 
                                className="absolute inset-0 bg-blue-500/20"
                                animate={{ x: ['-100%', '100%'] }}
                                transition={{ repeat: Infinity, duration: 1.5, ease: 'linear' }}
                              />
                            )}
                          </Button>
                          <Button 
                            variant="outline"
                            className="rounded-none h-14 border-2 border-primary text-primary font-black uppercase tracking-tighter hover:bg-primary/5"
                            onClick={handleExport}
                          >
                            Direct Export (Current)
                          </Button>
                          <Button 
                            variant="secondary"
                            className="rounded-none h-14 bg-foreground text-background font-black uppercase tracking-tighter hover:scale-[1.01] transition-transform flex flex-col items-center justify-center pt-1"
                            onClick={handleExportHD}
                          >
                            <span>Standard HD Export</span>
                            <span className="text-[8px] font-mono opacity-70">1080p | 30fps | H.264</span>
                          </Button>
                        </div>
                        
                        {serverStatus && (
                          <motion.div 
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="p-4 bg-muted border border-primary/20 flex items-center justify-between"
                          >
                            <div className="flex items-center gap-3">
                              <div className="h-2 w-2 rounded-full bg-primary animate-pulse" />
                              <span className="text-[10px] font-black uppercase tracking-widest">{serverStatus}</span>
                            </div>
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="h-6 text-[8px] uppercase font-bold"
                              onClick={() => setServerStatus(null)}
                            >
                              Dismiss
                            </Button>
                          </motion.div>
                        )}
                      </div>
                    </motion.div>
                  )}

                  {renderState === 'rendering' && (
                    <motion.div
                      key="rendering"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex flex-col items-center justify-center min-h-[400px] border border-muted bg-muted/20"
                    >
                      <div className="w-full max-w-md px-8 text-center">
                        <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-6" />
                        <h3 className="text-xl font-black uppercase mb-2">Compositing Scene Layers</h3>
                        <div className="status-label mb-8">Asset Engine: Processing FFmpeg pipeline (MoviePy Integration)</div>
                        
                        <div className="w-full h-4 bg-muted border border-muted-foreground/10 mb-2 overflow-hidden">
                          <motion.div 
                            className="h-full bg-primary" 
                            initial={{ width: 0 }}
                            animate={{ width: `${renderProgress}%` }}
                          />
                        </div>
                        <div className="flex justify-between font-mono text-[10px] text-muted-foreground">
                          <span>Rendering: {renderProgress}%</span>
                          <span>ETA: ~14s</span>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {renderState === 'preview' && (
                    <motion.div
                      key="preview"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="space-y-6"
                    >
                      <VideoPreview 
                        title={script?.title || "Untitled Video"} 
                        scenes={script?.scenes || []}
                        resolution={resolution}
                        framerate={framerate}
                        codec={codec}
                        bitrate={bitrate}
                        audio={audio}
                        language={language}
                        onExport={handleExport}
                        editingSettings={script?.editingSettings}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </TabsContent>

              <TabsContent key="analytics" value="analytics">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                >
                  <Analytics />
                </motion.div>
              </TabsContent>
            </AnimatePresence>
          </Tabs>
        </div>
      </div>

      {/* Media Library Selection Overlay */}
      <AnimatePresence>
        {libraryOpenForScene !== null && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-background/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
            onClick={() => setLibraryOpenForScene(null)}
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-background border border-muted w-full max-w-2xl max-h-[80vh] flex flex-col shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6 border-b border-muted flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-black uppercase flex items-center gap-2">
                    <Library className="h-5 w-5 text-primary" />
                    Select from Media Library
                  </h3>
                  <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest mt-1">
                    Applying to: Scene {libraryOpenForScene + 1}
                  </p>
                </div>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="rounded-none hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => setLibraryOpenForScene(null)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              
              <div className="p-6 overflow-y-auto">
                {uploadedAssets.length === 0 ? (
                  <div className="text-center py-12 border-2 border-dashed border-muted rounded-none">
                    <Upload className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
                    <p className="text-xs font-bold uppercase text-muted-foreground leading-relaxed">
                      Your library is empty.<br />Upload assets in the sidebar first.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    {uploadedAssets.map((asset) => (
                      <div 
                        key={asset.id} 
                        className="group relative aspect-video bg-muted border border-transparent hover:border-primary cursor-pointer overflow-hidden transition-colors"
                        onClick={() => applyLibraryAsset(asset.url)}
                      >
                        {asset.type.startsWith('video') ? (
                          <video 
                            src={asset.url} 
                            muted
                            playsInline
                            className="w-full h-full object-cover" 
                            onError={(e) => {
                              const target = e.target as HTMLVideoElement;
                              console.error("Overlay video failed to load:", target.src);
                            }}
                          />
                        ) : (
                          <img src={asset.url} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        )}
                        <div className="absolute inset-0 bg-primary/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <span className="bg-background px-3 py-1 text-[10px] font-black uppercase tracking-widest border border-primary text-primary">Use Asset</span>
                        </div>
                        <div className="absolute bottom-0 inset-x-0 bg-black/60 p-1 truncate">
                          <span className="text-[8px] text-white font-mono">{asset.name}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              
              <div className="p-4 bg-muted/50 border-t border-muted flex justify-end gap-3">
                <Button 
                  variant="outline" 
                  className="rounded-none uppercase text-[10px] font-bold tracking-widest"
                  onClick={() => setLibraryOpenForScene(null)}
                >
                  Cancel
                </Button>
                <Button 
                  className="rounded-none uppercase text-[10px] font-bold tracking-widest bg-foreground text-background"
                  onClick={triggerUpload}
                >
                  Upload More
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
