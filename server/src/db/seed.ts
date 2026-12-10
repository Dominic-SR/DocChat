import { db } from './client.ts';
import { users } from './schema.ts';

export async function seedDemoUser() {
  const [user] = await db
    .insert(users)
    .values({ email: 'demo@docchat.dev' })
    .onConflictDoNothing({ target: users.email })
    .returning();

  return user ?? null;
}