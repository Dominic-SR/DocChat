import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { uploadRouter } from './routes/upload.js';
import { chatRouter } from './routes/chat.js';
import { notesRouter } from './routes/notes.js';
import './queue/inqest.js'; // starts the worker in the same process

const app = express();
app.use(cors({ origin: config.clientOrigin }));
app.use(express.json());

// Demo auth: every request is user 1. Replace with JWT later.
app.use((req, _res, next) => { (req as any).userId = 1; next(); });

app.get('/health', (_req, res) => res.json({ ok: true }));
app.use('/upload', uploadRouter);
app.use('/chat', chatRouter);
app.use('/notes', notesRouter);

app.listen(config.port, () => console.log('API on ' + config.port));