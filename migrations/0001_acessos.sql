-- Um acesso por usuário. id = user_id do cadastro do dr-clientes; slug, nome e e-mail vêm de lá
-- (atualizados a cada pedido de código). ativo = 0 bloqueia a entrada desse usuário.
CREATE TABLE IF NOT EXISTS acessos (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  nome TEXT NOT NULL,
  email TEXT NOT NULL,
  ativo INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL,
  atualizado_em TEXT NOT NULL,
  ultimo_acesso TEXT
);
CREATE INDEX IF NOT EXISTS idx_acessos_email ON acessos(email);

-- Códigos de 6 dígitos mandados por e-mail. Guarda só o hash. Vale 10 minutos, 5 tentativas.
CREATE TABLE IF NOT EXISTS codigos (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  hash TEXT NOT NULL,
  criado_em INTEGER NOT NULL,
  expira_em INTEGER NOT NULL,
  tentativas INTEGER NOT NULL DEFAULT 0,
  usado INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_codigos_email ON codigos(email, criado_em);

-- Sessões (cookie "uae"). Guarda só o hash do token. Encerrar = sair ou bloquear o acesso.
CREATE TABLE IF NOT EXISTS sessoes (
  hash TEXT PRIMARY KEY,
  acesso_id TEXT NOT NULL,
  criado_em INTEGER NOT NULL,
  expira_em INTEGER NOT NULL,
  visto_em INTEGER NOT NULL,
  encerrada INTEGER NOT NULL DEFAULT 0,
  ip TEXT NOT NULL DEFAULT '',
  agente TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_sessoes_acesso ON sessoes(acesso_id);

-- E-mail confirmado que pertence a mais de um cadastro: a pessoa escolhe por qual entrar.
CREATE TABLE IF NOT EXISTS escolhas (
  hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  expira_em INTEGER NOT NULL
);
