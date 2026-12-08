// Word-based chunking with overlap. Simple and good enough to start.
export function chunkText(text: string, size = 350, overlap = 50): string[] {
  const words = text.split(' ').filter(Boolean);
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += size - overlap) {
    chunks.push(words.slice(i, i + size).join(' '));
    if (i + size >= words.length) break;
  }
  return chunks;
}