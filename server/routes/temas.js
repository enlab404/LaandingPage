import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth, requireSiteAccess, requirePapel } from '../auth.js';

const r = Router({ mergeParams: true });
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);
r.use(requireAuth, requireSiteAccess);

r.get('/', wrap(async (req, res) => {
  const { rows: [site] } = await pool.query('SELECT tema_id FROM sites WHERE id=$1', [req.params.siteId]);
  const { rows: [tema] } = await pool.query('SELECT * FROM temas WHERE id=$1', [site.tema_id]);
  res.json(tema);
}));

r.patch('/', requirePapel(['dono', 'admin', 'editor']), wrap(async (req, res) => {
  const { rows: [site] } = await pool.query('SELECT tema_id FROM sites WHERE id=$1', [req.params.siteId]);
  const { rows: [tema] } = await pool.query('SELECT * FROM temas WHERE id=$1', [site.tema_id]);
  const tokens = { ...tema.tokens, ...req.body?.tokens, cores: { ...tema.tokens.cores, ...req.body?.tokens?.cores }, fontes: { ...tema.tokens.fontes, ...req.body?.tokens?.fontes } };
  const { rows: [atualizado] } = await pool.query('UPDATE temas SET tokens=$1 WHERE id=$2 RETURNING *', [tokens, tema.id]);
  res.json(atualizado);
}));

export default r;
