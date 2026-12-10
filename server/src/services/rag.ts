import { pool } from '../db/client.ts';
import { embed } from './gemini.ts';

export type Source = { id: number; documentName: string; content: string };

export async function retrieve(userId: number, question: string, k = 5): Promise<Source[]> {
  const vec = await embed(question);
  const { rows } = await pool.query(
    `SELECT c.id, d.name AS "documentName", c.content
     FROM chunks c JOIN documents d ON d.id = c.document_id
     WHERE c.user_id = $1
     ORDER BY c.embedding <=> $2::vector
     LIMIT $3`,
    [userId, JSON.stringify(vec), k],
  );
  return rows;
}