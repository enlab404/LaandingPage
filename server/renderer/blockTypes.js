// Renderiza um bloco (nível mais interno da árvore tema → seções → colunas → blocos) em HTML.
// Cada função recebe o bloco (JSON) e devolve uma string HTML. Mantém paridade com os ~20
// tipos que existiam como blocos do GrapesJS em client/src/blocks.js (ver BlockRegistry no editor).

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const attr = (href) => esc(href || '#');

export const blockTypes = {
  titulo: (b) => {
    const nivel = Math.min(6, Math.max(1, b.nivel || 1));
    return `<h${nivel} class="bl-titulo">${b.texto || 'Escreva um título'}</h${nivel}>`;
  },
  paragrafo: (b) => `<p class="bl-paragrafo">${b.texto || 'Escreva seu texto aqui.'}</p>`,
  citacao: (b) => `<blockquote class="bl-citacao"><p>“${esc(b.texto || '')}”</p>${b.autor ? `<footer>${esc(b.autor)}</footer>` : ''}</blockquote>`,
  lista: (b) => `<ul class="bl-lista">${(b.itens || ['Primeiro item', 'Segundo item']).map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`,
  botao: (b) => `<a class="bl-botao" href="${attr(b.link)}">${b.texto || 'Clique aqui'}</a>`,
  espacador: (b) => `<div class="bl-espacador" style="height:${Number(b.altura) || 64}px"></div>`,
  divisor: () => '<hr class="bl-divisor">',
  imagem: (b) => `<img class="bl-imagem" src="${attr(b.src || 'https://placehold.co/800x500')}" alt="${esc(b.alt || '')}" loading="lazy">`,
  galeria: (b) => `<div class="bl-galeria">${(b.imagens?.length ? b.imagens : Array.from({ length: 4 }, () => ({ src: 'https://placehold.co/600x600' })))
    .map((i) => `<img src="${attr(i.src)}" alt="${esc(i.alt || '')}" loading="lazy">`).join('')}</div>`,
  video: (b) => `<div class="bl-video">${b.embedHtml || '<p>Vídeo sem link configurado.</p>'}</div>`,
  audio: (b) => `<audio class="bl-audio" controls src="${attr(b.src)}"></audio>`,
  mapa: (b) => `<iframe class="bl-mapa" loading="lazy" src="https://maps.google.com/maps?q=${encodeURIComponent(b.endereco || '')}&output=embed"></iframe>`,
  tabela: (b) => {
    const cols = b.colunas || ['Coluna 1', 'Coluna 2'];
    const linhas = b.linhas || [['Valor', 'Valor'], ['Valor', 'Valor']];
    return `<table class="bl-tabela"><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>
      <tbody>${linhas.map((l) => `<tr>${l.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  },
  tabela_precos: (b) => `<div class="bl-precos">${(b.planos || []).map((p) => `
      <div class="plano${p.destaque ? ' destaque' : ''}">
        <h3>${esc(p.nome)}</h3>
        <p class="preco">${esc(p.preco)}<small>${esc(p.periodo || '/mês')}</small></p>
        <ul>${(p.itens || []).map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
        <a class="bl-botao" href="${attr(p.link)}">${esc(p.botao || 'Assinar')}</a>
      </div>`).join('')}</div>`,
  depoimentos: (b) => `<div class="bl-depoimentos">${(b.itens || []).map((d) => `
      <blockquote><p>“${esc(d.texto)}”</p><footer>${d.foto ? `<img src="${attr(d.foto)}" alt="">` : ''}<strong>${esc(d.nome)}</strong></footer></blockquote>`).join('')}</div>`,
  faq: (b) => `<div class="bl-faq">${(b.itens || []).map((f) => `
      <details><summary>${esc(f.pergunta)}</summary><p>${esc(f.resposta)}</p></details>`).join('')}</div>`,
  numeros: (b) => `<div class="bl-numeros">${(b.itens || []).map((n) => `<div><strong>${esc(n.valor)}</strong><span>${esc(n.rotulo)}</span></div>`).join('')}</div>`,
  icone_texto: (b) => `<div class="bl-icone-texto"><span class="icone">${b.icone || '★'}</span><div><h4>${esc(b.titulo || '')}</h4><p>${esc(b.texto || '')}</p></div></div>`,
  formulario: (b) => `<form class="bl-formulario" data-form-id="${b.formularioId || ''}">
      ${(b.campos || [{ nome: 'nome', tipo: 'text', rotulo: 'Seu nome' }, { nome: 'email', tipo: 'email', rotulo: 'Seu e-mail' }])
      .map((c) => c.tipo === 'textarea'
        ? `<textarea name="${esc(c.nome)}" placeholder="${esc(c.rotulo)}" rows="5" ${c.obrigatorio ? 'required' : ''}></textarea>`
        : `<input type="${esc(c.tipo || 'text')}" name="${esc(c.nome)}" placeholder="${esc(c.rotulo)}" ${c.obrigatorio ? 'required' : ''}>`).join('')}
      <button type="submit">${esc(b.textoBotao || 'Enviar')}</button>
      <input type="text" name="_honeypot" class="bl-honeypot" tabindex="-1" autocomplete="off">
    </form>`,
  botao_whatsapp: (b) => `<a class="bl-whatsapp" target="_blank" rel="noopener" href="https://wa.me/${(b.numero || '').replace(/\D/g, '')}?text=${encodeURIComponent(b.mensagem || '')}">${esc(b.texto || 'Falar no WhatsApp')}</a>`,
  contagem_regressiva: (b) => `<div class="bl-contagem" data-ate="${esc(b.ate || '')}"></div>`,
  html: (b) => b.conteudo || '',
};

export function renderBloco(bloco) {
  const fn = blockTypes[bloco.tipo];
  return fn ? fn(bloco) : `<!-- bloco desconhecido: ${esc(bloco.tipo)} -->`;
}
