import { Router } from 'express';
import { pool } from '../db.js';
import { hashSenha, conferirSenha, assinarToken, requireAuth } from '../auth.js';

const r = Router();
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);

// Sem provedor de e-mail/SMS configurado: registro é direto (sem verificação por e-mail nem 2FA).
r.post('/registrar', wrap(async (req, res) => {
  const { nome, email, senha, workspaceNome } = req.body || {};
  if (!nome || !email || !senha || senha.length < 6) {
    return res.status(400).json({ error: 'Informe nome, e-mail e senha (mínimo 6 caracteres).' });
  }
  const existe = await pool.query('SELECT 1 FROM usuarios WHERE email=$1', [email]);
  if (existe.rowCount) return res.status(409).json({ error: 'Já existe uma conta com este e-mail.' });

  const { rows: [usuario] } = await pool.query(
    'INSERT INTO usuarios (nome, email, senha_hash) VALUES ($1,$2,$3) RETURNING id, nome, email',
    [nome.trim(), email.trim().toLowerCase(), await hashSenha(senha)]);
  const { rows: [ws] } = await pool.query(
    'INSERT INTO workspaces (nome) VALUES ($1) RETURNING id', [workspaceNome?.trim() || `Workspace de ${nome}`]);
  await pool.query('INSERT INTO membros (workspace_id, usuario_id, papel) VALUES ($1,$2,\'dono\')', [ws.id, usuario.id]);

  res.status(201).json({ usuario, token: assinarToken(usuario), workspaceId: ws.id });
}));

r.post('/login', wrap(async (req, res) => {
  const { email, senha } = req.body || {};
  const { rows: [usuario] } = await pool.query('SELECT * FROM usuarios WHERE email=$1', [(email || '').trim().toLowerCase()]);
  if (!usuario || !(await conferirSenha(senha || '', usuario.senha_hash))) {
    return res.status(401).json({ error: 'E-mail ou senha incorretos.' });
  }
  res.json({ usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email }, token: assinarToken(usuario) });
}));

r.get('/me', requireAuth, wrap(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT w.id, w.nome, w.plano, m.papel FROM membros m JOIN workspaces w ON w.id=m.workspace_id WHERE m.usuario_id=$1`,
    [req.usuario.id]);
  res.json({ usuario: req.usuario, workspaces: rows });
}));

export default r;
