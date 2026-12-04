import { renderBloco } from './blockTypes.js';

const px = (v) => (typeof v === 'number' ? `${v}px` : v);

function fundoCss(fundo) {
  if (!fundo) return '';
  if (typeof fundo === 'string') return `background-color:${fundo};`;
  if (fundo.tipo === 'cor') return `background-color:${fundo.valor};`;
  if (fundo.tipo === 'gradiente') return `background-image:${fundo.valor};`;
  if (fundo.tipo === 'imagem') {
    const overlay = fundo.sobreposicao ? `linear-gradient(${fundo.sobreposicao}),` : '';
    return `background-image:${overlay}url(${fundo.url});background-size:cover;background-position:center;`;
  }
  return '';
}

function estiloResponsivo(estilo = {}, classe) {
  const regra = (padding) => padding != null ? `padding:${px(padding)} 24px;` : '';
  const base = `
    .${classe}{
      ${fundoCss(estilo.fundo)}
      ${estilo.texto ? `color:${estilo.texto};` : ''}
      ${estilo.alinhamento ? `text-align:${estilo.alinhamento};` : ''}
      ${regra(estilo.padding?.desktop ?? estilo.padding)}
    }
    .${classe} > .colunas{
      max-width:${px(estilo.largura || 1120)};margin:0 auto;
      display:grid;gap:24px;
      grid-template-columns:repeat(${estilo.colunasGrade || 'auto-fit'},minmax(240px,1fr));
    }
  `;
  const tablet = estilo.padding?.tablet != null ? `@media(max-width:1024px){.${classe}{${regra(estilo.padding.tablet)}}}` : '';
  const mobile = estilo.padding?.mobile != null ? `@media(max-width:768px){.${classe}{${regra(estilo.padding.mobile)}}}` : '';
  return base + tablet + mobile;
}

function animacaoCss(animacao, classe) {
  if (!animacao?.entrada) return '';
  const transforms = {
    'fade-up': 'translateY(24px)', 'fade-down': 'translateY(-24px)',
    'slide-left': 'translateX(40px)', 'slide-right': 'translateX(-40px)',
    zoom: 'scale(.92)', rotacao: 'rotate(-4deg)',
  };
  return `
    .${classe}{opacity:0;transform:${transforms[animacao.entrada] || 'none'};
      transition:opacity ${animacao.duracao || 600}ms ease,transform ${animacao.duracao || 600}ms ease;
      transition-delay:${animacao.atraso || 0}ms;}
    .${classe}.na-tela{opacity:1;transform:none;}
    @media (prefers-reduced-motion: reduce){.${classe}{opacity:1;transform:none;transition:none;}}
  `;
}

function visivel(secao) {
  const v = secao.visibilidade;
  if (!v) return true;
  if (v.de && new Date() < new Date(v.de)) return false;
  if (v.ate && new Date() > new Date(v.ate)) return false;
  return true;
}

function renderColuna(coluna) {
  return `<div class="coluna">${(coluna.blocos || []).map(renderBloco).join('\n')}</div>`;
}

export function renderSecao(secao) {
  if (!visivel(secao)) return { html: '', css: '' };
  const classe = `sec_${secao.id}`;
  const tag = secao.tipo === 'rodape' ? 'footer' : secao.tipo === 'cabecalho' ? 'header' : 'section';
  const html = `<${tag} class="secao ${classe}" data-secao-id="${secao.id}" data-secao-tipo="${secao.tipo}">
    <div class="colunas">${(secao.colunas || []).map(renderColuna).join('\n')}</div>
  </${tag}>`;
  const css = estiloResponsivo(secao.estilo, classe) + animacaoCss(secao.animacao, classe);
  return { html, css };
}

export function renderPagina(conteudo, tema) {
  const secoes = conteudo?.secoes || [];
  const partes = secoes.map(renderSecao);
  const html = partes.map((p) => p.html).join('\n');
  const css = temaCss(tema) + partes.map((p) => p.css).join('\n') + baseCss();
  return { html, css };
}

export function temaCss(tema) {
  const t = tema?.tokens || {};
  const cores = t.cores || {};
  return `:root{
    --cor-primaria:${cores.primaria || '#4f46e5'};
    --cor-secundaria:${cores.secundaria || '#0ea5e9'};
    --cor-fundo:${cores.fundo || '#fff'};
    --cor-texto:${cores.texto || '#111827'};
    --cor-destaque:${cores.destaque || '#f59e0b'};
    --raio:${t.raio ?? 12}px;
    --sombra:${t.sombra || '0 10px 30px rgba(0,0,0,.08)'};
    --fonte-titulo:'${t.fontes?.titulo || 'Poppins'}',sans-serif;
    --fonte-corpo:'${t.fontes?.corpo || 'Inter'}',sans-serif;
  }`;
}

function baseCss() {
  return `
    *{box-sizing:border-box}
    body{margin:0;font-family:var(--fonte-corpo);color:var(--cor-texto);background:var(--cor-fundo);line-height:1.5}
    h1,h2,h3,h4,h5,h6{font-family:var(--fonte-titulo);margin:0 0 .5em}
    img{max-width:100%;height:auto;display:block}
    .bl-botao{display:inline-block;padding:14px 28px;background:var(--cor-primaria);color:#fff;text-decoration:none;font-weight:600;border-radius:var(--raio)}
    .bl-whatsapp{display:inline-flex;align-items:center;gap:8px;padding:12px 20px;background:#25D366;color:#fff;text-decoration:none;border-radius:999px;font-weight:600}
    .bl-galeria{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}
    .bl-galeria img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:var(--raio)}
    .bl-precos{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:24px}
    .bl-precos .plano{padding:32px;border:1px solid #e1e5ee;border-radius:var(--raio);text-align:center}
    .bl-precos .plano.destaque{border-color:var(--cor-primaria);box-shadow:var(--sombra)}
    .bl-precos .preco{font-size:40px;font-weight:800;margin:12px 0}
    .bl-depoimentos{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:24px}
    .bl-depoimentos blockquote{margin:0;padding:32px;background:#fff;border-radius:var(--raio);box-shadow:var(--sombra)}
    .bl-faq details{padding:18px 0;border-bottom:1px solid #e1e5ee}
    .bl-faq summary{font-weight:600;cursor:pointer}
    .bl-formulario{display:grid;gap:14px}
    .bl-formulario input,.bl-formulario textarea{padding:12px 14px;border:1px solid #d5dae4;border-radius:10px;font:inherit}
    .bl-formulario button{padding:14px;border:0;border-radius:10px;background:var(--cor-primaria);color:#fff;font:inherit;font-weight:600;cursor:pointer}
    .bl-honeypot{position:absolute!important;left:-9999px!important;width:1px;height:1px;opacity:0}
    .bl-mapa{width:100%;height:360px;border:0;border-radius:var(--raio)}
    .bl-numeros{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:16px;text-align:center}
    .bl-numeros strong{display:block;font-size:40px;color:var(--cor-primaria)}
    .bl-icone-texto{display:flex;gap:16px;align-items:flex-start}
    .bl-icone-texto .icone{font-size:28px;color:var(--cor-primaria)}
  `;
}
