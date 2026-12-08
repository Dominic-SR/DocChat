import { Router } from 'express';
import { pool } from '../db/client.js';

export const notesRouter = Router();

notesRouter.get('/', async (req, res) => {
  const { rows } = await pool.query(
    'SELECT id, content, created_at FROM notes WHERE user_id = $1 ORDER BY id DESC',
    [(req as any).userId],
  );
  res.json(rows);
});