-- Entrada do founder (exemplo.dev) pelo app do Access "exemplo.dev" (Access for SaaS, OIDC).

-- Pedido de entrada em andamento: hash do "state" (também no cookie uae_founder_estado), o nonce do id_token e o
-- endereço de volta (só https em exemplo.dev ou subdomínio). 10 minutos.
CREATE TABLE IF NOT EXISTS founder_estados (
  hash TEXT PRIMARY KEY,
  nonce TEXT NOT NULL,
  voltar TEXT NOT NULL DEFAULT '',
  expira_em INTEGER NOT NULL
);

-- Sessões do founder (cookie "uae_founder", válido em exemplo.dev e subdomínios). Guarda só o hash do token.
-- email e sub vêm do id_token do Access.
CREATE TABLE IF NOT EXISTS founder_sessoes (
  hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  sub TEXT NOT NULL,
  criado_em INTEGER NOT NULL,
  expira_em INTEGER NOT NULL,
  visto_em INTEGER NOT NULL,
  encerrada INTEGER NOT NULL DEFAULT 0,
  ip TEXT NOT NULL DEFAULT '',
  agente TEXT NOT NULL DEFAULT ''
);
