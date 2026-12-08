import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const server = new McpServer({ name: 'notes', version: '1.0.0' });

server.tool(
  'save_note',
  'Save a note for the user',
  { user_id: z.number(), content: z.string().min(1).max(5000) },
  async ({ user_id, content }) => {
    const { rows } = await pool.query(
      'INSERT INTO notes (user_id, content) VALUES ($1,$2) RETURNING id',
      [user_id, content],
    );
    return { content: [{ type: 'text', text: 'Saved note #' + rows[0].id }] };
  },
);

server.tool(
  'list_notes',
  'List the latest notes of the user',
  { user_id: z.number() },
  async ({ user_id }) => {
    const { rows } = await pool.query(
      'SELECT id, content FROM notes WHERE user_id = $1 ORDER BY id DESC LIMIT 10',
      [user_id],
    );
    return { content: [{ type: 'text', text: JSON.stringify(rows) }] };
  },
);

await server.connect(new StdioServerTransport());
