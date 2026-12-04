let token = localStorage.getItem('token') || null;
export const setToken = (t) => { token = t; t ? localStorage.setItem('token', t) : localStorage.removeItem('token'); };
export const getToken = () => token;

async function req(url, opts = {}) {
  const isForm = opts.body instanceof FormData;
  const headers = { ...(isForm ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const res = await fetch(url, { headers, ...opts });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Erro ${res.status}`);
  }
  return res.status === 204 ? null : res;
}
const j = (r) => r.json();
const send = (method, body) => ({ method, body: JSON.stringify(body ?? {}) });

export const api = {
  registrar: (nome, email, senha) => req('/api/auth/registrar', send('POST', { nome, email, senha })).then(j),
  login: (email, senha) => req('/api/auth/login', send('POST', { email, senha })).then(j),
  me: () => req('/api/auth/me').then(j),

  sites: () => req('/api/sites').then(j),
  site: (id) => req(`/api/sites/${id}`).then(j),
  criarSite: (nome) => req('/api/sites', send('POST', { nome })).then(j),
  atualizarSite: (id, patch) => req(`/api/sites/${id}`, send('PATCH', patch)).then(j),
  duplicarSite: (id) => req(`/api/sites/${id}/duplicate`, send('POST')).then(j),
  removerSite: (id) => req(`/api/sites/${id}`, { method: 'DELETE' }),
  dominios: (siteId) => req(`/api/sites/${siteId}/dominios`).then(j),
  addDominio: (siteId, host) => req(`/api/sites/${siteId}/dominios`, send('POST', { host })).then(j),
  removerDominio: (siteId, id) => req(`/api/sites/${siteId}/dominios/${id}`, { method: 'DELETE' }),

  paginas: (siteId) => req(`/api/sites/${siteId}/paginas`).then(j),
  pagina: (siteId, id) => req(`/api/sites/${siteId}/paginas/${id}`).then(j),
  criarPagina: (siteId, caminho, titulo) => req(`/api/sites/${siteId}/paginas`, send('POST', { caminho, titulo })).then(j),
  atualizarPagina: (siteId, id, patch) => req(`/api/sites/${siteId}/paginas/${id}`, send('PATCH', patch)).then(j),
  salvarRascunho: (siteId, id, rascunho) => req(`/api/sites/${siteId}/paginas/${id}/rascunho`, send('PATCH', { rascunho })).then(j),
  removerPagina: (siteId, id) => req(`/api/sites/${siteId}/paginas/${id}`, { method: 'DELETE' }),
  publicar: (siteId, id, ignorarAlertas) => req(`/api/sites/${siteId}/paginas/${id}/publicar`, send('POST', { ignorarAlertas })).then(j),
  despublicar: (siteId, id) => req(`/api/sites/${siteId}/paginas/${id}/publicar`, { method: 'DELETE' }),
  versoes: (siteId, id) => req(`/api/sites/${siteId}/paginas/${id}/versoes`).then(j),
  restaurarVersao: (siteId, id, versaoId) => req(`/api/sites/${siteId}/paginas/${id}/versoes/${versaoId}/restaurar`, send('POST')).then(j),
  linkPreview: (siteId, id) => req(`/api/sites/${siteId}/paginas/${id}/preview-token`).then(j),

  conversaIa: (siteId, paginaId) => req(`/api/sites/${siteId}/paginas/${paginaId}/conversa`).then(j),
  limparConversaIa: (siteId, paginaId) => req(`/api/sites/${siteId}/paginas/${paginaId}/conversa`, { method: 'DELETE' }),

  tema: (siteId) => req(`/api/sites/${siteId}/tema`).then(j),

  exportarZip: (siteId) => req(`/api/export/${siteId}`, { method: 'POST' }).then((r) => r.blob()),

  midias: (workspaceId) => req(`/api/midias/${workspaceId}`).then(j),
  upload: (workspaceId, files) => {
    const fd = new FormData();
    [...files].forEach((f) => fd.append('files', f));
    return req(`/api/midias/${workspaceId}`, { method: 'POST', body: fd }).then(j);
  },
  removerMidia: (id) => req(`/api/midias/item/${id}`, { method: 'DELETE' }),

  leads: (siteId, status) => req(`/api/leads/site/${siteId}${status ? `?status=${status}` : ''}`).then(j),
  marcarLead: (id, patch) => req(`/api/leads/item/${id}`, send('PATCH', patch)),
  removerLead: (id) => req(`/api/leads/item/${id}`, { method: 'DELETE' }),
  exportarLeadsCsv: (siteId) => `/api/leads/site/${siteId}/export.csv`,
};
