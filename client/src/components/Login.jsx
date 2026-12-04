import { useState } from 'react';
import { api, setToken } from '../api.js';
import { setWorkspaceId } from '../session.js';

export default function Login({ onEntrar }) {
  const [modo, setModo] = useState('login');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [busy, setBusy] = useState(false);

  const enviar = async (e) => {
    e.preventDefault();
    setBusy(true); setErro('');
    try {
      const out = modo === 'login' ? await api.login(email, senha) : await api.registrar(nome, email, senha);
      setToken(out.token);
      const me = await api.me();
      setWorkspaceId(me.workspaces[0]?.id || out.workspaceId || null);
      onEntrar();
    } catch (err) { setErro(err.message); } finally { setBusy(false); }
  };

  return (
    <section className="page" style={{ maxWidth: 420, margin: '80px auto' }}>
      <header className="page-head">
        <h1>{modo === 'login' ? 'Entrar' : 'Criar conta'}</h1>
        <p>Construtor de landing pages com IA.</p>
      </header>
      <form className="create" onSubmit={enviar}>
        {modo === 'registro' && <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Seu nome" required />}
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-mail" required />
        <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="Senha" required minLength={6} />
        {erro && <p className="error">{erro}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Enviando…' : modo === 'login' ? 'Entrar' : 'Criar conta'}</button>
      </form>
      <button className="ghost" onClick={() => setModo(modo === 'login' ? 'registro' : 'login')}>
        {modo === 'login' ? 'Ainda não tem conta? Criar uma' : 'Já tem conta? Entrar'}
      </button>
    </section>
  );
}
