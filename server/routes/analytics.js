import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth, requireSiteAccess } from '../auth.js';

const r = Router();
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);

// Público: beacon disparado pela página publicada (sem cookies, sem dado pessoal).
r.post('/evento/:siteId', wrap(async (req, res) => {
  const { tipo, pagina, variante, dispositivo } = req.body || {};
  await pool.query(
    `INSERT INTO eventos_analytics (site_id, tipo, variante, dispositivo, referenciador)
     SELECT id, $2, $3, $4, $5 FROM sites WHERE id=$1`,
    [req.params.siteId, tipo || 'visita', variante || null, dispositivo || null, req.headers.referer || null]);
  res.status(204).end();
}));

r.get('/site/:siteId/resumo', requireAuth, requireSiteAccess, wrap(async (req, res) => {
  const { rows: porDia } = await pool.query(`
    SELECT date_trunc('day', ts) AS dia, tipo, count(*) AS total
    FROM eventos_analytics WHERE site_id=$1 AND ts > now() - interval '30 days'
    GROUP BY 1, 2 ORDER BY 1`, [req.params.siteId]);
  const { rows: porDispositivo } = await pool.query(
    `SELECT dispositivo, count(*) AS total FROM eventos_analytics WHERE site_id=$1 GROUP BY 1`, [req.params.siteId]);
  res.json({ porDia, porDispositivo });
}));

export default r;
