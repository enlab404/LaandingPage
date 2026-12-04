import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from './db.js';

const SECRET = process.env.JWT_SECRET || 'dev-secret-troque-em-producao';

export const hashSenha = (senha) => bcrypt.hash(senha, 10);
export const conferirSenha = (senha, hash) => bcrypt.compare(senha, hash);

export function assinarToken(usuario) {
  return jwt.sign({ sub: usuario.id, email: usuario.email }, SECRET, { expiresIn: '30d' });
}

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Faça login para continuar.' });
    const payload = jwt.verify(token, SECRET);
    const { rows } = await pool.query('SELECT id, nome, email FROM usuarios WHERE id=$1', [payload.sub]);
    if (!rows[0]) return res.status(401).json({ error: 'Sessão inválida.' });
    req.usuario = rows[0];
    next();
  } catch {
    res.status(401).json({ error: 'Sessão inválida ou expirada.' });
  }
}

// Confere que o usuário é membro do workspace dono do site (qualquer papel) e anexa req.papel.
export async function requireSiteAccess(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT m.papel FROM sites s
       JOIN membros m ON m.workspace_id = s.workspace_id
       WHERE s.id=$1 AND m.usuario_id=$2`,
      [req.params.siteId || req.params.id, req.usuario.id]);
    if (!rows[0]) return res.status(403).json({ error: 'Você não tem acesso a este site.' });
    req.papel = rows[0].papel;
    next();
  } catch (e) { next(e); }
}

export const PAPEIS_EDITORES = ['dono', 'admin', 'editor', 'autor'];
export function requirePapel(papeisPermitidos) {
  return (req, res, next) => {
    if (!papeisPermitidos.includes(req.papel)) return res.status(403).json({ error: 'Seu papel não permite esta ação.' });
    next();
  };
}
