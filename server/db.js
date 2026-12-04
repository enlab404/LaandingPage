import pg from 'pg';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL
    || 'postgres://pagebuilder:pagebuilder@localhost:5432/pagebuilder',
});

export async function initDb() {
  const schema = fs.readFileSync(path.join(here, 'schema.sql'), 'utf8');
  await pool.query(schema);

  // Workspace e tema padrão para uso sem autenticação (modo single-tenant local).
  const { rows: [ws] } = await pool.query(
    `INSERT INTO workspaces (id, nome) VALUES (1, 'Minha agência')
     ON CONFLICT (id) DO UPDATE SET nome = workspaces.nome RETURNING id`);
  await pool.query(
    `INSERT INTO temas (id, workspace_id, nome, tokens) VALUES (1, $1, 'Padrão', $2)
     ON CONFLICT (id) DO NOTHING`,
    [ws.id, JSON.stringify({
      cores: { primaria: '#4f46e5', secundaria: '#0ea5e9', fundo: '#ffffff', texto: '#111827', destaque: '#f59e0b' },
      fontes: { titulo: 'Poppins', corpo: 'Inter' },
      raio: 12, sombra: '0 10px 30px rgba(0,0,0,.08)', estiloBotao: 'solido',
    })]);
  // Como os ids 1 acima foram inseridos "à mão", ajusta as sequences para não colidir com o próximo INSERT.
  await pool.query(`SELECT setval(pg_get_serial_sequence('workspaces','id'), (SELECT MAX(id) FROM workspaces))`);
  await pool.query(`SELECT setval(pg_get_serial_sequence('temas','id'), (SELECT MAX(id) FROM temas))`);
  console.log('Banco PostgreSQL pronto.');
}

export const slugify = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();

export async function uniqueSlug(base, ignoreId = 0) {
  const root = slugify(base) || 'site';
  let slug = root, n = 1;
  while ((await pool.query('SELECT 1 FROM sites WHERE slug=$1 AND id<>$2', [slug, ignoreId])).rowCount) {
    slug = `${root}-${++n}`;
  }
  return slug;
}
