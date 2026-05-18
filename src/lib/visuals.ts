import axios from 'axios';

const PEXELS_API_KEY = process.env.VITE_PEXELS_API_KEY || '';

export interface VisualAsset {
  url: string;
  type: 'stock' | 'ai';
  source: string;
}

/**
 * Fetches a stock video or image from Pexels
 */
async function fetchStockAsset(query: string): Promise<string | null> {
  if (!PEXELS_API_KEY || PEXELS_API_KEY === 'MY_PEXELS_API_KEY') {
    return null;
  }

  try {
    const response = await axios.get(`https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=1`, {
      headers: {
        Authorization: PEXELS_API_KEY
      }
    });

    if (response.data.photos && response.data.photos.length > 0) {
      return response.data.photos[0].src.large2x;
    }
  } catch (error) {
    console.error('Pexels API Error:', error);
  }

  return null;
}

/**
 * Generates an AI image via Pollinations.ai (Free/Open-ish API)
 */
async function generateAIAsset(prompt: string, aspectRatio: "1:1" | "16:9" | "9:16" = "16:9"): Promise<string> {
  // Pollinations is a free interface for Stable Diffusion models
  const seed = Math.floor(Math.random() * 1000000);
  let width = 1920;
  let height = 1080;

  if (aspectRatio === "1:1") {
    width = 1024;
    height = 1024;
  } else if (aspectRatio === "9:16") {
    width = 1080;
    height = 1920;
  }

  return `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${width}&height=${height}&seed=${seed}&nologo=true`;
}

export async function acquireVisualAsset(
  type: 'stock' | 'ai', 
  query: string, 
  fallbackToAI: boolean = true,
  aspectRatio: "1:1" | "16:9" | "9:16" = "16:9"
): Promise<string> {
  if (type === 'stock') {
    const stockUrl = await fetchStockAsset(query);
    if (stockUrl) return stockUrl;
    
    if (fallbackToAI) {
      console.log(`Stock asset unavailable for "${query}", falling back to AI generation...`);
      return await generateAIAsset(query, aspectRatio);
    }
    
    // Ultimate fallback if even AI is disabled or fails
    let w = 1920, h = 1080;
    if (aspectRatio === "1:1") { w = 1024; h = 1024; }
    else if (aspectRatio === "9:16") { w = 1080; h = 1920; }
    return `https://picsum.photos/seed/${encodeURIComponent(query)}/${w}/${h}`;
  } else {
    return await generateAIAsset(query, aspectRatio);
  }
}
