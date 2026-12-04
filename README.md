# Page Builder 2.0 (Vite + React + GrapesJS + Express + SQLite)

## Rodando
```bash
cd server && cp .env.example .env && npm install && npm run dev   # API em :3001
cd ../client && npm install && npm run dev                        # painel em :5173
```
O banco é um arquivo SQLite em `server/data/page-builder.db`, criado sozinho na primeira execução (sem Docker nem servidor de banco). Para fazer backup, copie esse arquivo e a pasta `server/uploads`.

## Funcionalidades
- **Sites com várias páginas**, modelos iniciais (em branco, landing, institucional) e modelos de página (sobre, blog, post, contato).
- **Alinhamento de blocos** na barra do elemento selecionado: esquerda, centro, direita e largura total.
- **Biblioteca de mídia**: upload de imagens, vídeos, áudios, PDFs e fontes (até 200 MB), arrastando ou escolhendo.
- **Vídeo por link**: YouTube (inclusive Shorts), Vimeo, Dailymotion, TikTok, Instagram, Facebook, Twitch, Google Drive, arquivos .mp4/.webm ou qualquer página incorporável. O link pode ser trocado depois nas configurações do bloco.
- **Mais de 30 blocos**: hero, hero com imagem, recursos, preços, depoimentos, FAQ, galeria, CTA, menu, abas, contagem regressiva, tooltip, mapa, tabela, formulários, código HTML/JS e colunas flexíveis.
- **Painel de estilos completo**: posição, flex/grid, espaçamento, tipografia com Google Fonts, fundos com gradiente e imagem, bordas, sombras, filtros e transformações. Estilos separados por desktop, tablet e celular.
- **Formulários** com caixa de **Mensagens** no painel e exportação CSV.
- **Versões** (salvar e restaurar), **SEO por página** (título, descrição, imagem de compartilhamento, noindex), **favicon**, **idioma** e **código no `<head>`** (Analytics, Pixel).
- **Publicar** em `/s/<endereço>/` direto pelo servidor, ou **exportar .zip** com todas as páginas, CSS e arquivos de mídia usados.
- Desfazer/refazer, pré-visualização, ver código, importar HTML, duplicar sites e páginas, Ctrl+S para salvar.

## Assistente de IA
Coloque sua chave em `server/.env` (`ANTHROPIC_API_KEY=...`). O modelo pode ser trocado em `AI_MODEL`.
- **Gerar site:** na tela Sites, descreva a ideia e/ou anexe imagens (print de referência, rascunho, logo). O sistema cria as páginas e abre o editor com o chat.
- **Ajustar:** no editor, o botão **Assistente** abre o chat. Escolha o alcance (esta página, site inteiro ou elemento selecionado), escreva a mudança e, se quiser, anexe ou cole imagens. Antes de cada mudança é salva uma versão "Antes do assistente", e Ctrl+Z também desfaz.

## Produção
`cd client && npm run build` gera `client/dist`, que o Express serve. Defina `PUBLIC_URL` no `.env` com o endereço público da API para que os formulários dos sites exportados funcionem.
