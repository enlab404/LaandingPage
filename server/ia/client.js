import OpenAI from 'openai';

let client;
export function getOpenAI() {
  if (!process.env.OPENAI_API_KEY) {
    const e = new Error('Configure OPENAI_API_KEY no arquivo server/.env para usar o assistente de IA.');
    e.status = 503; e.expose = true;
    throw e;
  }
  return (client ??= new OpenAI());
}

// Moderação de entrada: bloqueia pedidos com conteúdo proibido antes de gastar créditos de IA.
export async function moderar(texto) {
  if (!texto?.trim()) return { bloqueado: false };
  const resp = await getOpenAI().moderations.create({ input: texto });
  const r = resp.results[0];
  return { bloqueado: r.flagged, categorias: r.categories };
}
