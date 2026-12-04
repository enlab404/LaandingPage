import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pool, slugify } from '../db.js';
import { requireAuth } from '../auth.js';

export const UPLOAD_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED = /^(image\/|video\/|audio\/|application\/pdf|font\/|application\/(x-)?font)/;
const typeOf = (mime = '') => (mime.split('/')[0] || 'file');

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const base = slugify(path.basename(file.originalname, ext)) || 'arquivo';
      cb(null, `${Date.now()}-${base}${ext}`);
    },
  }),
  limits: { fileSize: 200 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, ALLOWED.test(file.mimetype)),
});

const r = Router();
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);
r.use(requireAuth);

async function pertenceAoWorkspace(usuarioId, workspaceId) {
  const { rowCount } = await pool.query('SELECT 1 FROM membros WHERE usuario_id=$1 AND workspace_id=$2', [usuarioId, workspaceId]);
  return rowCount > 0;
}

r.get('/:workspaceId', wrap(async (req, res) => {
  if (!(await pertenceAoWorkspace(req.usuario.id, req.params.workspaceId))) return res.status(403).json({ error: 'Sem acesso.' });
  const { rows } = await pool.query('SELECT * FROM midias WHERE workspace_id=$1 ORDER BY criado_em DESC LIMIT 500', [req.params.workspaceId]);
  res.json(rows);
}));

// Chave de armazenamento no mesmo formato que um bucket S3 teria (sites/{workspace}/arquivo), mesmo sendo disco local.
r.post('/:workspaceId', upload.array('files', 30), wrap(async (req, res) => {
  if (!(await pertenceAoWorkspace(req.usuario.id, req.params.workspaceId))) return res.status(403).json({ error: 'Sem acesso.' });
  if (!req.files?.length) return res.status(400).json({ error: 'Envie imagens, vídeos, áudios, PDFs ou fontes.' });
  const linhas = [];
  for (const f of req.files) {
    const { rows: [m] } = await pool.query(
      `INSERT INTO midias (workspace_id, tipo, url, pasta, origem) VALUES ($1,$2,$3,'','upload') RETURNING *`,
      [req.params.workspaceId, typeOf(f.mimetype), `/uploads/${f.filename}`]);
    linhas.push(m);
  }
  res.status(201).json(linhas);
}));

r.patch('/item/:id', wrap(async (req, res) => {
  const { alt, pasta } = req.body || {};
  await pool.query('UPDATE midias SET alt=COALESCE($1,alt), pasta=COALESCE($2,pasta) WHERE id=$3', [alt, pasta, req.params.id]);
  res.json({ ok: true });
}));

r.delete('/item/:id', wrap(async (req, res) => {
  const { rows: [m] } = await pool.query('DELETE FROM midias WHERE id=$1 RETURNING url', [req.params.id]);
  if (m?.url?.startsWith('/uploads/')) fs.unlink(path.join(UPLOAD_DIR, path.basename(m.url)), () => {});
  res.status(204).end();
}));

export default r;
