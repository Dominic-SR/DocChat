import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

let client: Client | null = null;

export async function getMcp() {
  if (client) return client;
  const transport = new StdioClientTransport({
    command: 'npx',
    args: ['tsx', 'src/mcp/notes-server.ts'],
    env: { ...process.env } as Record<string, string>,
  });
  client = new Client({ name: 'docchat-api', version: '1.0.0' });
  await client.connect(transport);
  return client;
}

export async function geminiToolDeclarations() {
  const mcp = await getMcp();
  const { tools } = await mcp.listTools();
  return tools.map((t) => ({
    name: t.name,
    description: t.description,
    parametersJsonSchema: t.inputSchema,
  }));
}