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
    title: string;
    description: string;
    visualPrompt: string;
    audioText: string;
    subtitle?: string;
    speaker: 'friend_a' | 'friend_b' | 'friend_c' | 'narrator';
    visualAssetSuggestion: {
      type: 'stock' | 'ai';
      query: string;
      description: string;
    };
    assetUrl?: string;
  }[];
  tags: string[];
}

export async function generateVideoScript(idea: string, language: string = "Tamil", audience: string = "General"): Promise<VideoScript[]> {
  const prompt = `Generate 3 distinct, highly engaging, sophisticated YouTube video script variations for the following idea: "${idea}". 
  Target audience: ${audience}.
  The language should be ${language}. 
  
  Each scene description must be vivid and cinematic, describing lightning, camera angles, and specific visual actions to provide maximum context for AI image generation.
  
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

export async function generateSubtitleFromDescription(description: string): Promise<string> {
  const prompt = `Generate a concise, punchy, and engaging subtitle caption based on the following scene description. 
  The subtitle should be suitable for a short-form video or YouTube video overlay. 
  It should be maximum 10 words long. 
  
  Scene Description: ${description}
  
  Return only the subtitle text itself, without quotes or additional commentary.`;

  const response = await ai.models.generateContent({
    model: "gemini-flash-lite-latest",
    contents: prompt,
  });

  return response.text || "";
}
