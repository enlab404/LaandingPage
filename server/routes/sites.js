import { Router } from 'express';
import { pool, uniqueSlug, slugify } from '../db.js';
import { requireAuth, requireSiteAccess, requirePapel, PAPEIS_EDITORES } from '../auth.js';

const r = Router();
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);
r.use(requireAuth);

const COLS_PLAIN = 'id, nome, slug, subdominio, idioma, status, tema_id, configuracoes, criado_em, atualizado_em';
const COLS = COLS_PLAIN.split(', ').map((c) => `s.${c}`).join(', ');

r.get('/', wrap(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${COLS} FROM sites s JOIN membros m ON m.workspace_id=s.workspace_id
     WHERE m.usuario_id=$1 ORDER BY s.atualizado_em DESC`, [req.usuario.id]);
  res.json(rows);
}));

r.post('/', wrap(async (req, res) => {
  const { rows: [m] } = await pool.query(
    `SELECT workspace_id FROM membros WHERE usuario_id=$1 AND papel IN ('dono','admin') LIMIT 1`, [req.usuario.id]);
  if (!m) return res.status(403).json({ error: 'Você precisa ser dono ou admin de um workspace para criar um site.' });
  const nome = (req.body?.nome || '').trim() || 'Site sem título';
  const slug = await uniqueSlug(nome);
  const { rows } = await pool.query(
    `INSERT INTO sites (workspace_id, nome, slug, subdominio, tema_id) VALUES ($1,$2,$3,$3,1) RETURNING ${COLS_PLAIN}`,
    [m.workspace_id, nome, slug]);
  // página inicial em branco
  await pool.query(`INSERT INTO paginas (site_id, caminho, titulo) VALUES ($1,'/',$2)`, [rows[0].id, nome]);
  res.status(201).json(rows[0]);
}));

r.get('/:id', requireSiteAccess, wrap(async (req, res) => {
  const { rows } = await pool.query(`SELECT ${COLS} FROM sites s WHERE s.id=$1`, [req.params.id]);
  res.json(rows[0]);
}));

r.patch('/:id', requireSiteAccess, requirePapel(['dono', 'admin']), wrap(async (req, res) => {
  const { nome, slug, subdominio, idioma, tema_id: temaId, configuracoes } = req.body || {};
  const { rows: [cur] } = await pool.query('SELECT * FROM sites WHERE id=$1', [req.params.id]);
  const newSlug = slug !== undefined ? await uniqueSlug(slugify(slug) || cur.nome, cur.id) : cur.slug;
  const { rows } = await pool.query(
    `UPDATE sites SET nome=$1, slug=$2, subdominio=$3, idioma=$4, tema_id=$5, configuracoes=$6, atualizado_em=now()
     WHERE id=$7 RETURNING ${COLS_PLAIN}`,
    [(nome || '').trim() || cur.nome, newSlug, subdominio ?? cur.subdominio, idioma || cur.idioma,
      temaId ?? cur.tema_id, configuracoes ?? cur.configuracoes, cur.id]);
  res.json(rows[0]);
}));

r.delete('/:id', requireSiteAccess, requirePapel(['dono', 'admin']), wrap(async (req, res) => {
  await pool.query('DELETE FROM sites WHERE id=$1', [req.params.id]);
  res.status(204).end();
}));

r.post('/:id/duplicate', requireSiteAccess, requirePapel(PAPEIS_EDITORES), wrap(async (req, res) => {
  const { rows: [src] } = await pool.query('SELECT * FROM sites WHERE id=$1', [req.params.id]);
  const nome = `${src.nome} (cópia)`;
  const { rows: [novo] } = await pool.query(
    `INSERT INTO sites (workspace_id, nome, slug, subdominio, tema_id, configuracoes) VALUES ($1,$2,$3,$3,$4,$5) RETURNING ${COLS_PLAIN}`,
    [src.workspace_id, nome, await uniqueSlug(nome), src.tema_id, src.configuracoes]);
  const { rows: paginas } = await pool.query('SELECT caminho, titulo, rascunho, seo FROM paginas WHERE site_id=$1', [src.id]);
  for (const p of paginas) {
    await pool.query('INSERT INTO paginas (site_id, caminho, titulo, rascunho, seo) VALUES ($1,$2,$3,$4,$5)',
      [novo.id, p.caminho, p.titulo, p.rascunho, p.seo]);
  }
  res.status(201).json(novo);
}));

// ---- Domínios (sempre resolvidos para a própria URL em que o sistema está rodando) ----
r.get('/:id/dominios', requireSiteAccess, wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM dominios WHERE site_id=$1', [req.params.id]);
  res.json(rows);
}));

r.post('/:id/dominios', requireSiteAccess, requirePapel(['dono', 'admin']), wrap(async (req, res) => {
  const host = (req.body?.host || '').trim().toLowerCase();
  if (!host) return res.status(400).json({ error: 'Informe o host.' });
  const { rows } = await pool.query(
    `INSERT INTO dominios (site_id, host, verificado, ssl_status) VALUES ($1,$2,TRUE,'nao_aplicavel') RETURNING *`,
    [req.params.id, host]);
  res.status(201).json(rows[0]);
}));

r.delete('/:id/dominios/:domId', requireSiteAccess, requirePapel(['dono', 'admin']), wrap(async (req, res) => {
  await pool.query('DELETE FROM dominios WHERE id=$1 AND site_id=$2', [req.params.domId, req.params.id]);
  res.status(204).end();
}));

// ---- Módulos (apps ativáveis por site) ----
r.get('/:id/modulos', requireSiteAccess, wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM modulos_site WHERE site_id=$1', [req.params.id]);
  res.json(rows);
}));

r.put('/:id/modulos/:modulo', requireSiteAccess, requirePapel(['dono', 'admin']), wrap(async (req, res) => {
  const { rows } = await pool.query(
    `INSERT INTO modulos_site (site_id, modulo, ativo, config) VALUES ($1,$2,$3,$4)
     ON CONFLICT (site_id, modulo) DO UPDATE SET ativo=$3, config=$4 RETURNING *`,
    [req.params.id, req.params.modulo, !!req.body?.ativo, req.body?.config || {}]);
  res.json(rows[0]);
}));

export default r;
