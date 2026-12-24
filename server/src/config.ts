const configuredClientOrigins =
  process.env.CLIENT_ORIGINS ||
  process.env.CLIENT_ORIGIN ||
  'http://localhost:5173,http://127.0.0.1:5173';
const clientOrigins = [
  ...new Set(
    configuredClientOrigins
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
      .map((origin) => {
        const parsed = new URL(origin);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          throw new Error(`Unsupported client origin protocol: ${parsed.protocol}`);
        }
        return parsed.origin;
      }),
  ),
];

if (clientOrigins.length === 0) {
  throw new Error('At least one client origin must be configured');
}

export const config = {
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: process.env.DATABASE_URL!,
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  geminiKey: process.env.GEMINI_API_KEY!,
  chatModel: process.env.GEMINI_CHAT_MODEL ?? 'gemini-2.5-flash',
  embedModel: process.env.GEMINI_EMBED_MODEL ?? 'gemini-embedding-001',
  clientOrigins,
  clientOrigin: clientOrigins[0],
};