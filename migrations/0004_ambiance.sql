-- Entrada do Ambiance (ambiance.exemplo.org): mesmo fluxo OAuth do médico, nas mesmas tabelas.
-- A coluna `pagina` separa as entradas: a sessão ou o state de uma não vale na outra. Linhas que já existem são do médico.
ALTER TABLE medico_estados ADD COLUMN pagina TEXT NOT NULL DEFAULT 'medico';
ALTER TABLE medico_sessoes ADD COLUMN pagina TEXT NOT NULL DEFAULT 'medico';
