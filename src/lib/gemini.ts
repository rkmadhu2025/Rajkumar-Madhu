import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface VideoScript {
  title: string;
  script: string;
  callToAction: string;
  seo?: {
    suggestedTitles: string[];
    description: string;
    keywords: string[];
  };
  scenes: {
    id: string;
    timestamp: string;
    duration?: number; // In seconds
    title: string;
    description: string;
    visualPrompt: string;
    audioText: string;
    subtitle?: string;
    textOverlay?: {
      text: string;
      position: 'top' | 'middle' | 'bottom';
      style: 'minimal' | 'shadow' | 'outline' | 'badge';
    };
    speaker: 'friend_a' | 'friend_b' | 'friend_c' | 'narrator';
    visualAssetSuggestion: {
      type: 'stock' | 'ai';
      query: string;
      description: string;
    };
    assetUrl?: string;
    cinematicNotes?: string;
    transition?: 'fade' | 'slide' | 'zoom' | 'none';
  }[];
  editingSettings?: {
    logoUrl?: string;
    logoPosition?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
    musicUrl?: string;
    musicVolume?: number;
    defaultTransition?: 'fade' | 'slide' | 'zoom' | 'none';
  };
  tags: string[];
}

export async function generateVideoScript(idea: string, language: string = "Tamil", audience: string = "General", voiceMode: 'narrator' | 'friends' = 'narrator'): Promise<VideoScript[]> {
  const prompt = `Generate 3 distinct, highly engaging, sophisticated YouTube video script variations for the following idea: "${idea}". 
  Target audience: ${audience}.
  The language should be ${language}. 
  Voice Mode: ${voiceMode === 'friends' ? 'A conversation between friends (friend_a, friend_b, friend_c)' : 'A standard narrator'}.
  
  CRITICAL: Each scene description must be masterpiece-level cinematic prose. 
  For EVERY scene, you MUST specify:
  - CAMERA: Precise angle (e.g., Low-angle tracking, Dutch tilt, Close-up macro).
  - LIGHTING: Specific source and quality (e.g., God rays through dust, Neon teal rim light, Harsh top-down fluorescent).
  - ATMOSPHERE: The mood and "vibe" (e.g., Claustrophobic urgency, Ethereal bliss, Cyberpunk grittiness).
  - COMPOSITION: Rule of thirds, leading lines, or specific focal points.
  
  Format this as a conversational "Friends" style interaction if requested, with different speakers. 
  Assign one of these speaker roles to each scene: 'friend_a', 'friend_b', 'friend_c', or 'narrator'.
  
  Provide SEO recommendations including a list of 5 catchy titles, a full SEO-optimized description, and high-volume keywords.
  
  Incorporate advanced storytelling techniques for each variation:
  - Create a compelling hook in the first 10 seconds to maximize viewer retention.
  - Structure each variation differently for pacing.
  - Suggest a relevant call-to-action (CTA) naturally.
  
  Provide the output as a JSON array of 3 script objects. Each script object should include:
  - title (main title)
  - seo: { suggestedTitles: string[], description: string, keywords: string[] }
  - script (full text)
  - callToAction (string)
  - scenes: array of objects (id, timestamp, title, description, visualPrompt, audioText, speaker, visualAssetSuggestion)
  - tags (string array)`;

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            seo: {
              type: Type.OBJECT,
              properties: {
                suggestedTitles: { type: Type.ARRAY, items: { type: Type.STRING } },
                description: { type: Type.STRING },
                keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ["suggestedTitles", "description", "keywords"],
            },
            script: { type: Type.STRING },
            callToAction: { type: Type.STRING },
            scenes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  timestamp: { type: Type.STRING },
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  visualPrompt: { type: Type.STRING },
                  audioText: { type: Type.STRING },
                  speaker: { type: Type.STRING, enum: ['friend_a', 'friend_b', 'friend_c', 'narrator'] },
                  visualAssetSuggestion: {
                    type: Type.OBJECT,
                    properties: {
                      type: { type: Type.STRING, enum: ['stock', 'ai'] },
                      query: { type: Type.STRING },
                      description: { type: Type.STRING },
                    },
                    required: ["type", "query", "description"],
                  },
                },
                required: ["id", "timestamp", "title", "description", "visualPrompt", "audioText", "speaker", "visualAssetSuggestion"],
              },
            },
            tags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ["title", "seo", "script", "callToAction", "scenes", "tags"],
        },
      },
    },
  });

  if (!response.text) {
    throw new Error("Failed to generate script");
  }

  return JSON.parse(response.text);
}

export async function enhanceSceneDescription(description: string, visualPrompt: string): Promise<string> {
  const prompt = `Expand and enhance the following scene description to be more vivid, cinematic, and detailed. 
  Focus on lighting, textures, camera movement, and atmosphere.
  
  Current Description: ${description}
  Visual Tool Prompt: ${visualPrompt}
  
  Return only the enhanced description text.`;

  const response = await ai.models.generateContent({
    model: "gemini-flash-lite-latest",
    contents: prompt,
  });

  return response.text;
}

export async function enhanceSceneCinematic(description: string, visualPrompt: string, audioText: string = ""): Promise<{ description: string; visualPrompt: string; improvements: string }> {
  const prompt = `Convert the following scene into a high-end cinematic visual storyboard.
  
  CURRENT STATE:
  Description: ${description}
  Visual Prompt: ${visualPrompt}
  Associated Script/Audio: ${audioText}
  
  ENHANCEMENT REQUIREMENTS:
  - CINEMATIC STORYTELLING: Rewrite the description with masterful, evocative prose while ensuring it aligns with the spoken audio contextual flow.
  - CAMERA: Precise lens dynamics (e.g., 85mm Prime, Shallow DOF), specific camera movement (e.g., slow slider push, low-angle tilt-up, handheld breathing), and frame composition.
  - LIGHTING: Volumetric light sources, shadow character (soft rembrandt, harsh noir), color grading (e.g., muted earth tones, neon-noir magenta), and specular highlights.
  - ATMOSPHERE: Environmental layers like haze, embers, cinematic grain, or specific weather-induced moods.
  - VISUAL PROMPT: A masterpiece-level, high-fidelity tag collection for generative AI (stable diffusion, midjourney style).
  
  Provide the output as a JSON object with three keys: 
  "description": the evocative cinematic scene description.
  "visualPrompt": the hyper-detailed AI generation prompt.
  "improvements": a summary of the director's choices (Lighting, Camera, Mood).`;

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
         type: Type.OBJECT,
         properties: {
           description: { type: Type.STRING },
           visualPrompt: { type: Type.STRING },
           improvements: { type: Type.STRING }
         },
         required: ["description", "visualPrompt", "improvements"]
      }
    }
  });

  if (!response.text) {
    throw new Error("Failed to enhance cinematic details");
  }

  return JSON.parse(response.text);
}

export interface ThumbnailConcept {
  headline: string;
  imageryPrompt: string;
  colorPalette: string[];
  vibe: string;
}

export async function generateThumbnailConcepts(title: string, script: string): Promise<ThumbnailConcept[]> {
  const prompt = `Based on the following video title and script, suggest 3 high-click-through-rate (CTR) thumbnail concepts. 
  For each concept, provide:
  - A punchy headline (optimized for visibility on small screens).
  - A detailed imagery prompt for an AI image generator (focusing on emotion, focal point, and cinematic quality).
  - A color palette (emulating psychological triggers like high contrast or specific moods).
  - The "vibe" or psychological hook (e.g., curiosity, urgency, transformation).

  Title: ${title}
  Script: ${script}

  Return the output as a JSON array of objects with the keys: "headline", "imageryPrompt", "colorPalette" (array of hex strings), and "vibe".`;

  const response = await ai.models.generateContent({
    model: "gemini-1.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            imageryPrompt: { type: Type.STRING },
            colorPalette: { type: Type.ARRAY, items: { type: Type.STRING } },
            vibe: { type: Type.STRING }
          },
          required: ["headline", "imageryPrompt", "colorPalette", "vibe"]
        }
      }
    }
  });

  if (!response.text) return [];
  return JSON.parse(response.text);
}

export async function generateSubtitleFromDescription(description: string, audioText: string): Promise<string> {
  const prompt = `Generate a concise, punchy, and engaging subtitle caption based on the following scene description and its associated script (audio text). 
  The subtitle should capture the essence of what's happening visually while complementing the spoken words.
  It should be maximum 10 words long. 
  
  Scene Description: ${description}
  Script/Audio Text: ${audioText}
  
  Return only the subtitle text itself, without quotes or additional commentary.`;

  const response = await ai.models.generateContent({
    model: "gemini-flash-lite-latest",
    contents: prompt,
  });

  return response.text || "";
}

export async function generateVideoTitleSuggestions(scriptContent: string, keywords: string[]): Promise<string[]> {
  const prompt = `Based on the following video script content and keywords, generate 5 distinct, high-engagement, and SEO-optimized YouTube video titles designed to maximize Click-Through Rate (CTR).
  
  STRATEGY:
  - Use "The Power of Why" or "How to" structures.
  - Incorporate "Stop" or "Critical" flags if relevant.
  - Ensure the main focus keyword is at the beginning of at least 2 titles.
  - Create curiosity gaps and educational value.
  
  Keywords: ${keywords.join(', ')}
  
  Script Summary/Content: ${scriptContent.substring(0, 800)}...
  
  Format the output as a JSON array of 5 strings.`;

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
    },
  });

  if (!response.text) return [];
  return JSON.parse(response.text);
}
