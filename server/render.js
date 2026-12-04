// Monta o HTML final de uma página a partir do JSON (tema → seções → colunas → blocos).
// Usado na publicação, na pré-visualização e na exportação.
import { renderPagina } from './renderer/index.js';

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

const runtimeScript = (formEndpoint, analyticsEndpoint, pagina) => `
<script>
(function(){
  // Animação de entrada ao rolar (IntersectionObserver, respeita "reduzir movimento")
  var obs = new IntersectionObserver(function(entries){
    entries.forEach(function(e){ if (e.isIntersecting) e.target.classList.add('na-tela'); });
  }, { threshold: .15 });
  document.querySelectorAll('.secao').forEach(function(s){ obs.observe(s); });

  // Envio de formulários -> vira lead
  document.querySelectorAll('.bl-formulario').forEach(function(f){
    f.addEventListener('submit', function(e){
      e.preventDefault();
      if (f.querySelector('.bl-honeypot') && f.querySelector('.bl-honeypot').value) return;
      var data = {};
      new FormData(f).forEach(function(v,k){ if (k !== '_honeypot') data[k] = v; });
      fetch(${JSON.stringify(formEndpoint)}, {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({ formularioId: f.dataset.formId || null, pagina: ${JSON.stringify(pagina)}, dados: data })
      }).then(function(r){
        if(!r.ok) throw 0;
        f.innerHTML = '<p style="padding:16px;border-radius:8px;background:#e8f7ee;color:#14532d">Mensagem enviada. Obrigado!</p>';
      }).catch(function(){ alert('Não foi possível enviar agora. Tente novamente.'); });
    });
  });

  // Analytics próprio, sem cookies: 1 evento de visita por carregamento
  try {
    navigator.sendBeacon(${JSON.stringify(analyticsEndpoint)}, JSON.stringify({
      tipo: 'visita', pagina: ${JSON.stringify(pagina)}, dispositivo: window.innerWidth < 768 ? 'mobile' : 'desktop',
    }));
  } catch (e) {}
})();
</script>`;

export function renderPage({ site, pagina, tema, cssHref, formEndpoint, analyticsEndpoint }) {
  const { html: corpo, css } = renderPagina(pagina.conteudo || pagina.rascunho, tema);
  const seo = pagina.seo || {};
  const title = seo.titulo || (pagina.caminho === '/' ? site.nome : `${pagina.titulo} | ${site.nome}`);
  const settings = site.configuracoes || {};

  const body = `<body>\n${corpo}\n${runtimeScript(formEndpoint, analyticsEndpoint, pagina.caminho)}\n</body>`;

  return {
    html: `<!DOCTYPE html>
<html lang="${esc(site.idioma || 'pt-BR')}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(title)}</title>
  ${seo.descricao ? `<meta name="description" content="${esc(seo.descricao)}">` : ''}
  <meta property="og:title" content="${esc(title)}">
  ${seo.descricao ? `<meta property="og:description" content="${esc(seo.descricao)}">` : ''}
  ${seo.imagem ? `<meta property="og:image" content="${esc(seo.imagem)}">` : ''}
  ${seo.noindex ? '<meta name="robots" content="noindex">' : '<meta name="robots" content="index,follow">'}
  ${seo.dadosEstruturados ? `<script type="application/ld+json">${JSON.stringify(seo.dadosEstruturados)}</script>` : ''}
  ${settings.favicon ? `<link rel="icon" href="${esc(settings.favicon)}">` : ''}
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&family=Poppins:wght@400;600;700;800&display=swap">
  <link rel="stylesheet" href="${cssHref}">
  ${settings.headCode || ''}
</head>
${body}
</html>`,
    css,
  };
}

export function renderSitemap(site, paginas) {
  const base = site.url || '';
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  ${paginas.map((p) => `<url><loc>${esc(base + p.caminho)}</loc></url>`).join('\n  ')}
</urlset>`;
}

export function renderRobots(site) {
  return `User-agent: *\nAllow: /\nSitemap: ${site.url || ''}/sitemap.xml\n`;
}
