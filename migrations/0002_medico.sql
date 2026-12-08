-- Entrada do médico (doctor.exemplo.com) com a conta Cloudflare (OAuth client privado da conta).

-- Pedido de entrada em andamento: hash do "state" (também no cookie uae_estado) e o verificador PKCE. 10 minutos.
CREATE TABLE IF NOT EXISTS medico_estados (
  hash TEXT PRIMARY KEY,
  verificador TEXT NOT NULL,
  expira_em INTEGER NOT NULL
);

-- Sessões do médico (cookie "uae_medico"). Guarda só o hash do token. email e cf_user_id vêm da conta Cloudflare.
CREATE TABLE IF NOT EXISTS medico_sessoes (
  hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  cf_user_id TEXT NOT NULL,
  criado_em INTEGER NOT NULL,
  expira_em INTEGER NOT NULL,
  visto_em INTEGER NOT NULL,
  encerrada INTEGER NOT NULL DEFAULT 0,
  ip TEXT NOT NULL DEFAULT '',
  agente TEXT NOT NULL DEFAULT ''
);
