-- Schema PostgreSQL alinhado à seção 9 da documentação.
-- Sem billing real (assinaturas fica sem gateway) e sem DNS/SSL externos (dominio = host do próprio sistema).

CREATE TABLE IF NOT EXISTS workspaces (
  id SERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  plano TEXT NOT NULL DEFAULT 'gratuito',
  white_label BOOLEAN NOT NULL DEFAULT FALSE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  senha_hash TEXT NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS membros (
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  papel TEXT NOT NULL DEFAULT 'dono' CHECK (papel IN ('dono','admin','editor','autor','visualizador')),
  PRIMARY KEY (workspace_id, usuario_id)
);

CREATE TABLE IF NOT EXISTS temas (
  id SERIAL PRIMARY KEY,
  workspace_id INTEGER REFERENCES workspaces(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  tokens JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS sites (
  id SERIAL PRIMARY KEY,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  subdominio TEXT UNIQUE,
  tema_id INTEGER REFERENCES temas(id) ON DELETE SET NULL,
  idioma TEXT NOT NULL DEFAULT 'pt-BR',
  configuracoes JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho','publicado','despublicado')),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- "Domínio próprio": aqui só registra o host pelo qual o site responde (sempre o host do próprio sistema
-- rodando, ex. um path ou subdomínio); não há verificação DNS nem emissão de SSL reais.
CREATE TABLE IF NOT EXISTS dominios (
  id SERIAL PRIMARY KEY,
  site_id INTEGER NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  host TEXT UNIQUE NOT NULL,
  verificado BOOLEAN NOT NULL DEFAULT TRUE,
  ssl_status TEXT NOT NULL DEFAULT 'nao_aplicavel',
  principal BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS paginas (
  id SERIAL PRIMARY KEY,
  site_id INTEGER NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  caminho TEXT NOT NULL,
  titulo TEXT NOT NULL DEFAULT '',
  rascunho JSONB NOT NULL DEFAULT '{"secoes":[]}'::jsonb,
  seo JSONB NOT NULL DEFAULT '{}'::jsonb,
  publicada_versao_id INTEGER,
  senha_hash TEXT,
  expira_em TIMESTAMPTZ,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (site_id, caminho)
);

CREATE TABLE IF NOT EXISTS versoes (
  id SERIAL PRIMARY KEY,
  pagina_id INTEGER NOT NULL REFERENCES paginas(id) ON DELETE CASCADE,
  numero INTEGER NOT NULL,
  conteudo JSONB NOT NULL,
  html TEXT,
  css TEXT,
  publicado_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (pagina_id, numero)
);

DO $$ BEGIN
  ALTER TABLE paginas
    ADD CONSTRAINT fk_paginas_versao
    FOREIGN KEY (publicada_versao_id) REFERENCES versoes(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS blocos_salvos (
  id SERIAL PRIMARY KEY,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL,
  conteudo JSONB NOT NULL,
  global BOOLEAN NOT NULL DEFAULT FALSE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS midias (
  id SERIAL PRIMARY KEY,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL,
  url TEXT NOT NULL,
  tamanhos JSONB NOT NULL DEFAULT '{}'::jsonb,
  alt TEXT NOT NULL DEFAULT '',
  pasta TEXT NOT NULL DEFAULT '',
  origem TEXT NOT NULL DEFAULT 'upload' CHECK (origem IN ('upload','ia','banco')),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS formularios (
  id SERIAL PRIMARY KEY,
  pagina_id INTEGER NOT NULL REFERENCES paginas(id) ON DELETE CASCADE,
  campos JSONB NOT NULL DEFAULT '[]'::jsonb,
  destinos JSONB NOT NULL DEFAULT '{}'::jsonb,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS leads (
  id SERIAL PRIMARY KEY,
  formulario_id INTEGER NOT NULL REFERENCES formularios(id) ON DELETE CASCADE,
  dados JSONB NOT NULL,
  utm JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'novo' CHECK (status IN ('novo','contatado','cliente','descartado')),
  lido BOOLEAN NOT NULL DEFAULT FALSE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS eventos_analytics (
  id BIGSERIAL PRIMARY KEY,
  site_id INTEGER NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  pagina_id INTEGER REFERENCES paginas(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL,
  variante TEXT,
  pais TEXT,
  dispositivo TEXT,
  referenciador TEXT,
  ts TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS eventos_analytics_site_idx ON eventos_analytics(site_id, ts);

CREATE TABLE IF NOT EXISTS testes_ab (
  id SERIAL PRIMARY KEY,
  pagina_id INTEGER NOT NULL REFERENCES paginas(id) ON DELETE CASCADE,
  variantes JSONB NOT NULL DEFAULT '[]'::jsonb,
  divisao JSONB NOT NULL DEFAULT '{}'::jsonb,
  meta TEXT,
  vencedor TEXT,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS modulos_site (
  site_id INTEGER NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  modulo TEXT NOT NULL,
  ativo BOOLEAN NOT NULL DEFAULT FALSE,
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  PRIMARY KEY (site_id, modulo)
);

CREATE TABLE IF NOT EXISTS ia_conversas (
  id SERIAL PRIMARY KEY,
  pagina_id INTEGER NOT NULL REFERENCES paginas(id) ON DELETE CASCADE,
  mensagens JSONB NOT NULL DEFAULT '[]'::jsonb,
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
DO $$ BEGIN
  ALTER TABLE ia_conversas ADD CONSTRAINT ia_conversas_pagina_unica UNIQUE (pagina_id);
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;

-- Registrado para visibilidade de custo/uso; sem cobrança real associada.
CREATE TABLE IF NOT EXISTS ia_uso (
  id BIGSERIAL PRIMARY KEY,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL,
  modelo TEXT,
  tokens INTEGER NOT NULL DEFAULT 0,
  creditos INTEGER NOT NULL DEFAULT 0,
  ts TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Mantida apenas para compatibilidade com o modelo de dados do documento; sem gateway de pagamento.
CREATE TABLE IF NOT EXISTS assinaturas (
  workspace_id INTEGER PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
  plano TEXT NOT NULL DEFAULT 'gratuito',
  status TEXT NOT NULL DEFAULT 'ativa',
  renova_em TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS paginas_site_idx ON paginas(site_id);
CREATE INDEX IF NOT EXISTS versoes_pagina_idx ON versoes(pagina_id);
CREATE INDEX IF NOT EXISTS leads_formulario_idx ON leads(formulario_id);
CREATE INDEX IF NOT EXISTS midias_workspace_idx ON midias(workspace_id);
