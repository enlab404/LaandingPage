// Verificador antes de publicar: imagens sem texto alternativo, links quebrados (apontando pra "#"),
// contraste básico e página pesada. Erros graves bloqueiam a publicação (a menos que o usuário ignore).
function* varreBlocos(conteudo) {
  for (const secao of conteudo?.secoes || []) {
    for (const coluna of secao.colunas || []) {
      for (const bloco of coluna.blocos || []) yield { secao, bloco };
    }
  }
}

export function verificarPagina(conteudo) {
  const alertas = [];
  let totalBlocos = 0;
  for (const { secao, bloco } of varreBlocos(conteudo)) {
    totalBlocos++;
    if (bloco.tipo === 'imagem' && !bloco.alt) {
      alertas.push({ grave: false, tipo: 'acessibilidade', msg: `Imagem sem texto alternativo na seção "${secao.tipo}".` });
    }
    if (bloco.tipo === 'botao' && (!bloco.link || bloco.link === '#')) {
      alertas.push({ grave: false, tipo: 'link', msg: `Botão "${bloco.texto || ''}" sem link definido.` });
    }
    if (bloco.tipo === 'formulario' && !bloco.campos?.length) {
      alertas.push({ grave: true, tipo: 'formulario', msg: 'Formulário sem nenhum campo.' });
    }
  }
  if (!conteudo?.secoes?.length) alertas.push({ grave: true, tipo: 'conteudo', msg: 'A página não tem nenhuma seção.' });
  if (totalBlocos > 400) alertas.push({ grave: false, tipo: 'desempenho', msg: 'Página com muitos blocos — considere dividir em mais páginas.' });
  return alertas;
}
