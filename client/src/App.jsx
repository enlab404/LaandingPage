import { useEffect, useState } from 'react';
import Shell from './components/Shell.jsx';
import Sites from './components/Sites.jsx';
import Media from './components/Media.jsx';
import Inbox from './components/Inbox.jsx';
import Login from './components/Login.jsx';
import Editor from './Editor.jsx';
import { api, getToken, setToken } from './api.js';
import { getWorkspaceId, setWorkspaceId } from './session.js';

const parse = () => {
  const h = window.location.hash;
  const m = h.match(/^#\/editor\/(\d+)/);
  if (m) return { page: 'editor', id: m[1] };
  if (h.startsWith('#/midia')) return { page: 'media' };
  if (h.startsWith('#/mensagens')) return { page: 'inbox' };
  return { page: 'sites' };
};

export default function App() {
  const [route, setRoute] = useState(parse);
  const [logado, setLogado] = useState(!!getToken());

  useEffect(() => {
    const on = () => setRoute(parse());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  useEffect(() => {
    if (!logado) return;
    if (getWorkspaceId()) return;
    api.me().then((me) => setWorkspaceId(me.workspaces[0]?.id || null)).catch(() => { setToken(null); setLogado(false); });
  }, [logado]);

  if (!logado) return <Login onEntrar={() => setLogado(true)} />;

  if (route.page === 'editor') return <Editor key={route.id} siteId={route.id} />;
  return (
    <Shell active={route.page} onSair={() => { setToken(null); setWorkspaceId(null); setLogado(false); }}>
      {route.page === 'media' && <Media />}
      {route.page === 'inbox' && <Inbox />}
      {route.page === 'sites' && <Sites />}
    </Shell>
  );
}
