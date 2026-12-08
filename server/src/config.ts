export const config = {
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: process.env.DATABASE_URL!,
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  geminiKey: process.env.GEMINI_API_KEY!,
  chatModel: process.env.GEMINI_CHAT_MODEL ?? 'gemini-2.5-flash',
  embedModel: process.env.GEMINI_EMBED_MODEL ?? 'gemini-embedding-001',
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
};