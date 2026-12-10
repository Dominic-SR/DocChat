// import { Queue, Worker } from 'bullmq';
// // @ts-expect-error no types for the direct import
// import pdf from 'pdf-parse/lib/pdf-parse.ts';
// import { config } from '../config.ts';
// import { pool } from '../db/client.ts';
// import { chunkText } from '../services/chunk.ts';
// import { embed } from '../services/gemini.ts';

// const u = new URL(config.redisUrl);
// const connection = { host: u.hostname, port: Number(u.port || 6379) };

// export const ingestQueue = new Queue('ingest', { connection });

// new Worker('ingest', async (job) => {
//   const { documentId, userId, name, fileBase64 } = job.data;
//   const buf = Buffer.from(fileBase64, 'base64');
//   const text = name.toLowerCase().endsWith('.pdf') ? (await pdf(buf)).text : buf.toString('utf8');

//   const chunks = chunkText(text);
//   for (let i = 0; i < chunks.length; i++) {
//     const vec = await embed(chunks[i]);
//     await pool.query(
//       'INSERT INTO chunks (document_id, user_id, content, chunk_index, embedding) VALUES ($1,$2,$3,$4,$5::vector)',
//       [documentId, userId, chunks[i], i, JSON.stringify(vec)],
//     );
//   }
//   await pool.query('UPDATE documents SET status = $1 WHERE id = $2', ['ready', documentId]);
// }, { connection, concurrency: 1 });


import { Queue, Worker } from 'bullmq';
// @ts-expect-error no types for the direct import
import pdf from 'pdf-parse/lib/pdf-parse.js';
import { config } from '../config.ts';
import { pool } from '../db/client.ts';
import { chunkText } from '../services/chunk.ts';
import { embed } from '../services/gemini.ts';

const u = new URL(config.redisUrl);
const connection = { host: u.hostname, port: Number(u.port || 6379) };

export const ingestQueue = new Queue('ingest', { connection });

new Worker(
  'ingest',
  async (job) => {
    const { documentId, userId, name, fileBase64 } = job.data;
    const buf = Buffer.from(fileBase64, 'base64');

    try {
      const rawText = name.toLowerCase().endsWith('.pdf')
        ? (await pdf(buf)).text
        : buf.toString('utf8');

      const text = rawText.replace(/\u0000/g, '').trim();
      if (!text) {
        throw new Error('No extractable text found in document');
      }

      // Filter out empty or whitespace-only chunks before embedding
      const chunks = chunkText(text)
        .map((c) => c.trim())
        .filter((c) => c.length > 0);

      if (chunks.length === 0) {
        throw new Error('Document produced zero valid chunks');
      }

      // Embed chunks first so DB writes stay fast and avoid open transactions during network calls
     const embeddedChunks: Array<{ index: number; content: string; vec: number[] }> = [];
      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];
        if (!chunk) continue;

        const vec: number[] = await embed(chunk);
        embeddedChunks.push({ index: i, content: chunk, vec });
      }

      // Replace any previous chunks from a prior/retried run atomically
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('DELETE FROM chunks WHERE document_id = $1', [documentId]);

        for (const item of embeddedChunks) {
          await client.query(
            `INSERT INTO chunks (document_id, user_id, content, chunk_index, embedding)
             VALUES ($1, $2, $3, $4, $5::vector)`,
            [documentId, userId, item.content, item.index, JSON.stringify(item.vec)],
          );
        }

        await client.query('UPDATE documents SET status = $1 WHERE id = $2', ['ready', documentId]);
        await client.query('COMMIT');
      } catch (dbErr) {
        await client.query('ROLLBACK');
        throw dbErr;
      } finally {
        client.release();
      }
    } catch (err) {
      await pool.query('UPDATE documents SET status = $1 WHERE id = $2', ['failed', documentId]);
      throw err;
    }
  },
  { connection, concurrency: 1 },
);