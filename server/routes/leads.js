import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth, requireSiteAccess } from '../auth.js';

const r = Router();
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);

// Público: envio de formulário de uma página publicada vira lead.
r.post('/enviar/:siteId', wrap(async (req, res) => {
  const { dados, pagina, formularioId } = req.body || {};
  if (!dados || typeof dados !== 'object' || !Object.keys(dados).length) {
    return res.status(400).json({ error: 'Formulário vazio.' });
  }
  const { rows: [site] } = await pool.query('SELECT id FROM sites WHERE id=$1', [req.params.siteId]);
  if (!site) return res.status(404).json({ error: 'Site não encontrado.' });

  let formId = formularioId;
  if (!formId) {
    const { rows: [p] } = await pool.query(
      `SELECT f.id FROM formularios f JOIN paginas pg ON pg.id=f.pagina_id WHERE pg.site_id=$1 AND pg.caminho=$2 LIMIT 1`,
      [site.id, pagina || '/']);
    if (p) formId = p.id;
    else {
      const { rows: [pg] } = await pool.query('SELECT id FROM paginas WHERE site_id=$1 AND caminho=$2', [site.id, pagina || '/']);
      const { rows: [novo] } = await pool.query(
        'INSERT INTO formularios (pagina_id, campos) VALUES ($1,$2) RETURNING id',
        [pg?.id, JSON.stringify(Object.keys(dados).map((nome) => ({ nome })))]);
      formId = novo.id;
    }
  }

  const utm = Object.fromEntries(Object.entries(req.query).filter(([k]) => k.startsWith('utm_')));
  await pool.query('INSERT INTO leads (formulario_id, dados, utm) VALUES ($1,$2,$3)', [formId, dados, utm]);
  res.status(201).json({ ok: true });
}));

// ---- CRM interno (autenticado) ----
r.get('/site/:siteId', requireAuth, requireSiteAccess, wrap(async (req, res) => {
  const params = [req.params.siteId], where = ['pg.site_id=$1'];
  if (req.query.status) { params.push(req.query.status); where.push(`l.status=$${params.length}`); }
  const { rows } = await pool.query(`
    SELECT l.*, pg.caminho AS pagina FROM leads l
    JOIN formularios f ON f.id=l.formulario_id
    JOIN paginas pg ON pg.id=f.pagina_id
    WHERE ${where.join(' AND ')} ORDER BY l.criado_em DESC LIMIT 1000`, params);
  res.json(rows);
}));

r.get('/site/:siteId/export.csv', requireAuth, requireSiteAccess, wrap(async (req, res) => {
  const { rows } = await pool.query(`
    SELECT l.id, l.dados, l.status, l.criado_em, pg.caminho AS pagina FROM leads l
    JOIN formularios f ON f.id=l.formulario_id JOIN paginas pg ON pg.id=f.pagina_id
    WHERE pg.site_id=$1 ORDER BY l.criado_em DESC`, [req.params.siteId]);
  const campos = [...new Set(rows.flatMap((r2) => Object.keys(r2.dados || {})))];
  const esc = (v = '') => `"${String(v).replace(/"/g, '""')}"`;
  const linhas = [['id', 'pagina', 'status', 'criado_em', ...campos].join(',')];
  for (const row of rows) linhas.push([row.id, row.pagina, row.status, row.criado_em, ...campos.map((c) => esc(row.dados?.[c] ?? ''))].join(','));
  res.type('text/csv').attachment('leads.csv').send(linhas.join('\n'));
}));

r.patch('/item/:id', requireAuth, wrap(async (req, res) => {
  const { status, lido } = req.body || {};
  const sets = [], params = [];
  if (status !== undefined) { params.push(status); sets.push(`status=$${params.length}`); }
  if (lido !== undefined) { params.push(!!lido); sets.push(`lido=$${params.length}`); }
  if (!sets.length) return res.json({ ok: true });
  params.push(req.params.id);
  await pool.query(`UPDATE leads SET ${sets.join(', ')} WHERE id=$${params.length}`, params);
  res.json({ ok: true });
}));

r.delete('/item/:id', requireAuth, wrap(async (req, res) => {
  await pool.query('DELETE FROM leads WHERE id=$1', [req.params.id]);
  res.status(204).end();
}));

export default r;
