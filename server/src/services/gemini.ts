import { GoogleGenAI } from '@google/genai';
import crypto from 'node:crypto';
import { config } from '../config.js';
import { redis } from './redis.js';

export const ai = new GoogleGenAI({ apiKey: config.geminiKey });

// export async function embed(text: string): Promise<number[]> {
//   const key = 'emb:' + crypto.createHash('sha256').update(text).digest('hex');
//   const cached = await redis.get(key);
//   if (cached) return JSON.parse(cached);

//   const res = await ai.models.embedContent({
//     model: config.embedModel,
//     contents: text,
//     config: { outputDimensionality: 768 },
//   });
//   const values = res.embeddings![0].values!;
//   await redis.set(key, JSON.stringify(values), 'EX', 60 * 60 * 24 * 7);
//   return values;
// }

export async function embed(text: string): Promise<number[]> {
  const key = 'emb:' + crypto.createHash('sha256').update(text).digest('hex');
  const cached = await redis.get(key);
  if (cached) {
    return JSON.parse(cached) as number[];
  }

  const res = await ai.models.embedContent({
    model: config.embedModel,
    contents: text,
    config: { outputDimensionality: 768 },
  });

  const values = res.embeddings?.[0]?.values;
  if (!values) {
    throw new Error('Failed to generate embedding values');
  }

  await redis.set(key, JSON.stringify(values), 'EX', 60 * 60 * 24 * 7);
  return values;
}