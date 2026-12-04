import fs from 'node:fs/promises';
import path from 'node:path';
import { pool } from '../db.js';
import { getOpenAI } from './client.js';
import { UPLOAD_DIR } from '../routes/uploads.js';

const TAMANHOS = { quadrada: '1024x1024', paisagem: '1536x1024', retrato: '1024x1536' };

export async function gerarImagem({ workspaceId, prompt, proporcao = 'paisagem' }) {
  const openai = getOpenAI();
  const resp = await openai.images.generate({ model: 'gpt-image-1', prompt, size: TAMANHOS[proporcao] || TAMANHOS.paisagem, n: 1 });
  const b64 = resp.data[0].b64_json;
  const nome = `${Date.now()}-ia.png`;
  await fs.writeFile(path.join(UPLOAD_DIR, nome), Buffer.from(b64, 'base64'));
  const url = `/uploads/${nome}`;
  const { rows: [midia] } = await pool.query(
    `INSERT INTO midias (workspace_id, tipo, url, alt, origem) VALUES ($1,'image',$2,$3,'ia') RETURNING *`,
    [workspaceId, url, prompt.slice(0, 200)]);
  return midia;
}
