import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Dedicated audioAi client using v1beta as required by Gemini 3.8 TTS models
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface VoiceProfile {
  voice: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  style: string;
  gender: 'male' | 'female';
}

// Distinct, warm human voice casting for every character & narrator
const VOICE_PROFILES: Record<string, VoiceProfile> = {
  narrator: {
    voice: 'Charon',
    style:
      'Warm, reverent, calm adult male storyteller reading Scripture aloud with natural human breathing, measured pacing, and dignified clarity',
    gender: 'male',
  },
  jesus: {
    voice: 'Fenrir',
    style:
      'Gentle, deeply resonant, compassionate, calm adult male voice speaking with quiet wisdom, warmth, and peaceful authority',
    gender: 'male',
  },
  peter: {
    voice: 'Puck',
    style:
      'Earnest, heartfelt, grounded adult male voice speaking with humble emotion and warmth',
    gender: 'male',
  },
  mary: {
    voice: 'Zephyr',
    style:
      'Warm, gentle, calm, poised adult female voice speaking softly with quiet faith',
    gender: 'female',
  },
  woman: {
    voice: 'Kore',
    style:
      'Expressive, thoughtful, sincere adult female voice speaking with genuine wonder and curiosity',
    gender: 'female',
  },
  martha: {
    voice: 'Kore',
    style:
      'Tender, heartfelt, emotional yet hopeful adult female voice speaking earnestly',
    gender: 'female',
  },
  man: {
    voice: 'Puck',
    style: 'Natural, warm adult male voice',
    gender: 'male',
  },
  female: {
    voice: 'Zephyr',
    style: 'Natural, warm adult female voice',
    gender: 'female',
  },
};

function resolveVoiceProfile(speakerRaw?: string, genderRaw?: string): VoiceProfile {
  const key = (speakerRaw ?? '').trim().toLowerCase();
  if (key && VOICE_PROFILES[key]) return VOICE_PROFILES[key];
  if (key.includes('jesus')) return VOICE_PROFILES.jesus;
  if (key.includes('mary')) return VOICE_PROFILES.mary;
  if (key.includes('martha')) return VOICE_PROFILES.martha;
  if (key.includes('woman')) return VOICE_PROFILES.woman;
  if (key.includes('peter') || key.includes('john') || key.includes('thomas') || key.includes('andrew') || key.includes('pilate') || key.includes('nicodemus')) {
    return VOICE_PROFILES.peter;
  }
  if ((genderRaw ?? '').toLowerCase() === 'female') return VOICE_PROFILES.female;
  return VOICE_PROFILES.narrator;
}

// Persistent disk-backed WAV cache so generated Studio AI lines stay reusable
const CACHE_DIR = path.resolve(__dirname, '.tts-cache');
try {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
} catch {
  // ignore read-only environments
}

const ttsCache = new Map<string, string>();

function cacheFilePath(key: string): string {
  const hash = crypto.createHash('sha256').update(key).digest('hex');
  return path.join(CACHE_DIR, `${hash}.wav.b64`);
}

function getCachedAudio(key: string): string | null {
  const mem = ttsCache.get(key);
  if (mem) return mem;
  try {
    const file = cacheFilePath(key);
    if (fs.existsSync(file)) {
      const data = fs.readFileSync(file, 'utf8');
      ttsCache.set(key, data);
      return data;
    }
  } catch {
    // ignore
  }
  return null;
}

function setCachedAudio(key: string, base64Wav: string): void {
  ttsCache.set(key, base64Wav);
  try {
    fs.writeFileSync(cacheFilePath(key), base64Wav, 'utf8');
  } catch {
    // ignore write failures
  }
}

async function generateTtsWithRetry(
  text: string,
  profile: VoiceProfile
): Promise<{ audioBase64: string; mimeType: string }> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'speech_metadata',
                style: profile.style,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: 'en-US',
              voice: profile.voice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        throw new Error('TTS model returned no audio data.');
      }
      return {
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
      };
    } catch (err) {
      lastErr = err;
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 450));
      }
    }
  }
  throw lastErr;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, ttsConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/tts', async (req: Request, res: Response) => {
    const { text, speaker, gender } = (req.body ?? {}) as {
      text?: unknown;
      speaker?: unknown;
      gender?: unknown;
    };

    if (typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Text is required for speech synthesis.' });
      return;
    }

    const cleanedText = text.trim().slice(0, 1200);
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          'Voice service key is not configured. Please check your GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const profile = resolveVoiceProfile(
      typeof speaker === 'string' ? speaker : undefined,
      typeof gender === 'string' ? gender : undefined
    );
    const cacheKey = `${profile.voice}::${profile.gender}::${cleanedText}`;
    const cached = getCachedAudio(cacheKey);
    if (cached) {
      res.json({
        audioBase64: cached,
        mimeType: 'audio/wav',
        voice: profile.voice,
        gender: profile.gender,
        cached: true,
      });
      return;
    }

    try {
      const result = await generateTtsWithRetry(cleanedText, profile);
      setCachedAudio(cacheKey, result.audioBase64);
      res.json({
        audioBase64: result.audioBase64,
        mimeType: result.mimeType,
        voice: profile.voice,
        gender: profile.gender,
        cached: false,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to generate human voice audio.';
      console.error('[TTS error]', message);
      const status =
        /PERMISSION_DENIED|API_KEY_INVALID|401|403/i.test(message)
          ? 403
          : /RESOURCE_EXHAUSTED|429/i.test(message)
            ? 429
            : 500;
      res.status(status).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(__dirname, 'dist');

  if (!isProd || !fs.existsSync(distPath)) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}

void startServer();
