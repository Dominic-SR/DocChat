import { Router } from 'express';
import multer from 'multer';
import { pool } from '../db/client.ts';
import { ingestQueue } from '../queue/inqest.ts';
import { getAuthenticatedUserId } from '../services/auth.ts';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
export const uploadRouter = Router();

uploadRouter.post('/', upload.single('file'), async (req, res) => {
  const userId = getAuthenticatedUserId(req);
  const file = req.file;
  if (!file) return res.status(400).json({ error: 'No file' });

  const { rows } = await pool.query(
    'INSERT INTO documents (user_id, name) VALUES ($1,$2) RETURNING id',
    [userId, file.originalname],
  );
  await ingestQueue.add('ingest', {
    documentId: rows[0].id, userId, name: file.originalname,
    fileBase64: file.buffer.toString('base64'),
  }, { attempts: 3, backoff: { type: 'exponential', delay: 2000 } });

  res.json({ id: rows[0].id, status: 'queued' });
});

uploadRouter.get('/', async (req, res) => {
  const { rows } = await pool.query(
    'SELECT id, name, status, created_at FROM documents WHERE user_id = $1 ORDER BY id DESC',
    [getAuthenticatedUserId(req)],
  );
  res.json(rows);
});