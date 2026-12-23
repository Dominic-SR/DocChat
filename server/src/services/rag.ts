import { pool } from '../db/client.js';
import { embed } from './gemini.js';

export type Source = {
  id: number;
  documentName: string;
  content: string;
  score?: number;
};

export async function retrieve(
  userId: number,
  question: string,
  k = 5,
  rrfK = 60,
): Promise<Source[]> {
  const vec = await embed(question);
  const candidateLimit = Math.max(k * 4, 20);

  const { rows } = await pool.query(
    `
    WITH vec_matches AS (
      SELECT
        c.id,
        ROW_NUMBER() OVER (ORDER BY c.embedding <=> $2::vector) AS vec_rank
      FROM chunks c
      WHERE c.user_id = $1
      ORDER BY c.embedding <=> $2::vector
      LIMIT $3
    ),
    fts_matches AS (
      SELECT
        c.id,
        ROW_NUMBER() OVER (
          ORDER BY ts_rank_cd(c.content_tsv, websearch_to_tsquery('english', $4)) DESC
        ) AS fts_rank
      FROM chunks c
      WHERE c.user_id = $1
        AND c.content_tsv @@ websearch_to_tsquery('english', $4)
      ORDER BY ts_rank_cd(c.content_tsv, websearch_to_tsquery('english', $4)) DESC
      LIMIT $3
    ),
    fused AS (
      SELECT
        COALESCE(v.id, f.id) AS id,
        COALESCE(1.0 / ($5 + v.vec_rank), 0.0) +
        COALESCE(1.0 / ($5 + f.fts_rank), 0.0) AS rrf_score
      FROM vec_matches v
      FULL OUTER JOIN fts_matches f ON f.id = v.id
    )
    SELECT
      c.id,
      d.name AS "documentName",
      c.content,
      fu.rrf_score::float AS score
    FROM fused fu
    JOIN chunks c ON c.id = fu.id
    JOIN documents d ON d.id = c.document_id
    WHERE c.user_id = $1
    ORDER BY fu.rrf_score DESC
    LIMIT $6
    `,
    [userId, JSON.stringify(vec), candidateLimit, question, rrfK, k],
  );

  return rows;
}