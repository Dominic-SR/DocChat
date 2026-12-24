import express from 'express';
import cors from 'cors';
import { config } from './config.ts';
import { authRouter } from './routes/auth.ts';
import { uploadRouter } from './routes/upload.ts';
import { chatRouter } from './routes/chat.ts';
import { notesRouter } from './routes/notes.ts';
import { requireAuth, requireSameOrigin } from './services/auth.ts';
import './queue/inqest.ts'; // starts the worker in the same process

const app = express();
app.use(cors({ origin: config.clientOrigins, credentials: true }));
app.use(express.json({ limit: '32kb' }));

app.get('/health', (_req, res) => res.json({ ok: true }));
app.use('/auth', authRouter);
app.use('/upload', requireAuth, requireSameOrigin, uploadRouter);
app.use('/chat', requireAuth, requireSameOrigin, chatRouter);
app.use('/notes', requireAuth, requireSameOrigin, notesRouter);

app.listen(config.port, () => console.log('API on ' + config.port));