import { Router } from 'express';
import { pool } from '../db.js';
import { renderSitemap, renderRobots } from '../render.js';

// Resolve o site pelo host (subdomínio ou "domínio próprio" — sempre a própria URL do sistema aqui).
async function resolverSitePorHost(host) {
  if (!host) return null;
  const { rows: [bySub] } = await pool.query('SELECT * FROM sites WHERE subdominio=$1', [host.split('.')[0]]);
  if (bySub) return bySub;
  const { rows: [byDominio] } = await pool.query(
    `SELECT s.* FROM sites s JOIN dominios d ON d.site_id=s.id WHERE d.host=$1`, [host]);
  return byDominio || null;
}

async function carregarPaginaPublicada(site, caminho) {
  const { rows: [pagina] } = await pool.query(
    'SELECT * FROM paginas WHERE site_id=$1 AND caminho=$2 AND publicada_versao_id IS NOT NULL', [site.id, caminho]);
  if (!pagina) return null;
  if (pagina.expira_em && new Date(pagina.expira_em) < new Date()) return null;
  const { rows: [versao] } = await pool.query('SELECT * FROM versoes WHERE id=$1', [pagina.publicada_versao_id]);
  return { pagina, versao };
}

async function servir(req, res, site, caminhoBase, arquivo) {
  if (!site || site.status === 'despublicado') return res.status(404).send('Site não publicado.');
  if (arquivo === 'sitemap.xml') {
    const { rows: paginas } = await pool.query('SELECT caminho FROM paginas WHERE site_id=$1 AND publicada_versao_id IS NOT NULL', [site.id]);
    return res.type('xml').send(renderSitemap({ url: `${req.protocol}://${req.get('host')}${caminhoBase}` }, paginas));
  }
  if (arquivo === 'robots.txt') return res.type('text').send(renderRobots({ url: `${req.protocol}://${req.get('host')}${caminhoBase}` }));

  const cssMatch = arquivo?.match(/^(.+)\.css$/);
  const base = cssMatch ? cssMatch[1] : (arquivo || 'index.html').replace(/\.html$/, '');
  const caminho = `/${base.replace(/^index$/, '')}`.replace(/\/$/, '') || '/';
  const achado = await carregarPaginaPublicada(site, caminho);
  if (!achado) return res.status(404).send('Página não encontrada ou despublicada.');

  if (achado.pagina.senha_hash && req.query.senha !== achado.pagina.senha_hash) {
    return res.status(401).send('Página protegida por senha.');
  }
  if (cssMatch) return res.type('css').send(achado.versao.css || '');
  res.type('html').send(achado.versao.html || '');
}

// Middleware de nível de app (monte ANTES do fallback estático do painel): intercepta qualquer
// requisição cujo host seja um subdomínio ou "domínio próprio" de um site — ex.: minhaempresa.seusistema.com.
export function siteHostMiddleware() {
  return async (req, res, next) => {
    const host = req.hostname;
    const panelHost = (process.env.PUBLIC_URL || '').replace(/^https?:\/\//, '').split(':')[0];
    if (!host || host === panelHost || host === 'localhost' || host === '127.0.0.1') return next();
    try {
      const site = await resolverSitePorHost(host);
      if (!site) return next();
      await servir(req, res, site, '', req.path.replace(/^\//, '') || 'index.html');
    } catch (e) { next(e); }
  };
}

const r = Router();

// Rota no sistema: /s/<slug>/ e /s/<slug>/<pagina>.html
r.get('/:slug', (req, res, next) => {
  if (req.originalUrl.split('?')[0].endsWith('/')) return next();
  res.redirect(301, `/s/${req.params.slug}/`);
});

r.get('/:slug/:file?', async (req, res, next) => {
  try {
    const { rows: [site] } = await pool.query('SELECT * FROM sites WHERE slug=$1', [req.params.slug]);
    await servir(req, res, site, `/s/${req.params.slug}`, req.params.file || 'index.html');
  } catch (e) { next(e); }
});

export default r;

// Pré-visualização por link secreto (rascunho não publicado, token calculado em routes/paginas.js)
export const previewRouter = Router();
previewRouter.get('/:token', async (req, res, next) => {
  try {
    const crypto = await import('node:crypto');
    const { rows: paginas } = await pool.query('SELECT p.*, s.nome AS site_nome, s.idioma, s.tema_id FROM paginas p JOIN sites s ON s.id=p.site_id');
    const pagina = paginas.find((p) => crypto.createHash('sha256').update(`${p.id}:${process.env.JWT_SECRET}`).digest('hex').slice(0, 24) === req.params.token);
    if (!pagina) return res.status(404).send('Link de pré-visualização inválido.');
    const { renderPage } = await import('../render.js');
    const { rows: [tema] } = await pool.query('SELECT * FROM temas WHERE id=$1', [pagina.tema_id]);
    const { html, css } = renderPage({
      site: { nome: pagina.site_nome, idioma: pagina.idioma }, pagina: { ...pagina, conteudo: pagina.rascunho }, tema,
      cssHref: 'about:blank', formEndpoint: '#', analyticsEndpoint: '#',
    });
    res.type('html').send(html.replace('<link rel="stylesheet" href="about:blank">', `<style>${css}</style>`));
  } catch (e) { next(e); }
});
