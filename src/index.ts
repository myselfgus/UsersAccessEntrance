/**
 * UAE — Users Access Entrance.
 *
 * Entrada dos pacientes na página do dr-clientes (paciente.exemplo.com). Não tem endereço público próprio:
 * o dr-clientes repassa /entrar, /entrar/* e /sair para cá pelo service binding e, em cada pedido da página do
 * paciente, pergunta pelo RPC `sessao(cookie)` de quem é a sessão.
 *
 * Médico (doctor.exemplo.com, pelo dr-doctor): entrada com a conta Cloudflare, ver src/medico.ts.
 *
 * Ambiance (ambiance.exemplo.org, pelo dr-ambiance): o mesmo fluxo do médico, com o OAuth client e as sessões próprios.
 *
 * Founder (exemplo.dev, o único endereço público do UAE): entrada com a conta Cloudflare pelo app do Access
 * "exemplo.dev" (OIDC), ver src/founder.ts. A sessão vale em exemplo.dev e subdomínios; não fecha nenhum worker.
 *
 * Entrar: e-mail do cadastro → código de 6 dígitos mandado para esse e-mail (vale 10 min, 5 tentativas) → sessão
 * de 30 dias no cookie "uae". O e-mail de cada pessoa vem do cadastro do dr-clientes (só leitura); a tabela
 * `acessos` tem um acesso por usuário (id = user_id do dr-clientes) e pode bloquear a entrada (ativo = 0).
 */
import { WorkerEntrypoint } from "cloudflare:workers";

import CSS from "./settlerui.css";
import { paginaCodigo, paginaEmail, paginaEscolha } from "./paginas";
import { fetchAmbiance, fetchMedico, MEDICO_SESSAO_MS, sessaoAmbianceValida, sessaoMedicoValida, type SessaoMedico } from "./medico";
import { fetchFounder, FOUNDER_SESSAO_MS, sessaoFounderValida, type SessaoFounder } from "./founder";
import { CODIGOS_POR_HORA, CODIGO_TENTATIVAS, CODIGO_VALIDADE_MS, COOKIE_ESCOLHA, COOKIE_PENDENTE, COOKIE_SESSAO, ESCOLHA_MS, SESSAO_MS, apagar, cookie, emailMascarado, esc, gerarCodigo, gerarId, gerarToken, hashCodigo, hashToken, igual, lerCookie, limparCodigo, normalizarEmail } from "./util";

interface Acesso {
  id: string;
  slug: string;
  nome: string;
  email: string;
  ativo: number;
}

/** O que o dr-clientes recebe de uma sessão válida. id = user_id do cadastro. */
export interface SessaoUae {
  id: string;
  slug: string;
  nome: string;
  email: string;
}

export interface AcessoListado extends Acesso {
  criado_em: string;
  ultimo_acesso: string | null;
}

const PATH_ENTRAR = "/entrar";

function redirect(para: string, cookies: string[] = []): Response {
  const h = new Headers({ Location: para, "Cache-Control": "no-store" });
  for (const c of cookies) h.append("Set-Cookie", c);
  return new Response(null, { status: 303, headers: h });
}

/**
 * Cadastros do dr-clientes com este e-mail, copiados para `acessos` (cria o acesso de quem ainda não tem e atualiza
 * nome, slug e e-mail de quem tem). Acessos que tinham este e-mail mas não têm mais no cadastro recebem o e-mail novo.
 * Devolve só os acessos ativos com este e-mail.
 */
async function acessosDoEmail(env: Env, email: string): Promise<Acesso[]> {
  const { results: cadastros } = await env.CLIENTES_DB.prepare(
    "SELECT user_id, slug, nome, email FROM clientes WHERE lower(trim(email)) = ?1",
  )
    .bind(email)
    .all<{ user_id: string; slug: string; nome: string; email: string }>();
  const agora = new Date().toISOString();
  const ids = new Set(cadastros.map((c) => c.user_id));

  const { results: antigos } = await env.DB.prepare("SELECT id FROM acessos WHERE email = ?1").bind(email).all<{ id: string }>();
  const sairam = antigos.filter((a) => !ids.has(a.id));
  const atualizar: D1PreparedStatement[] = [];
  for (const a of sairam) {
    const atual = await env.CLIENTES_DB.prepare("SELECT lower(trim(email)) AS email FROM clientes WHERE user_id = ?1")
      .bind(a.id)
      .first<{ email: string }>();
    atualizar.push(env.DB.prepare("UPDATE acessos SET email = ?2, atualizado_em = ?3 WHERE id = ?1").bind(a.id, atual?.email ?? "", agora));
  }
  for (const c of cadastros) {
    atualizar.push(
      env.DB.prepare(
        `INSERT INTO acessos (id, slug, nome, email, ativo, criado_em, atualizado_em) VALUES (?1, ?2, ?3, ?4, 1, ?5, ?5)
         ON CONFLICT(id) DO UPDATE SET slug = excluded.slug, nome = excluded.nome, email = excluded.email, atualizado_em = excluded.atualizado_em`,
      ).bind(c.user_id, c.slug, c.nome, email, agora),
    );
  }
  if (atualizar.length) await env.DB.batch(atualizar);
  if (!ids.size) return [];
  const { results } = await env.DB.prepare(
    `SELECT id, slug, nome, email, ativo FROM acessos WHERE email = ?1 AND ativo = 1 ORDER BY nome`,
  )
    .bind(email)
    .all<Acesso>();
  return results.filter((a) => ids.has(a.id));
}

async function mandarCodigo(env: Env, email: string, codigo: string): Promise<void> {
  const text = `Seu código para entrar na página do paciente é ${codigo}.

Ele vale por 10 minutos. Se não foi você que pediu, ignore este e-mail.

Dr. Gustavo Mendes e Silva`;
  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;padding:32px 16px;background:#f5f5f7;font-family:Helvetica,Arial,sans-serif;color:#18181b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" style="max-width:440px;background:#ffffff;border:1px solid #e4e4e7;border-radius:20px" cellpadding="0" cellspacing="0"><tr><td style="padding:36px 32px;text-align:center">
<p style="margin:0 0 20px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#71717a">Dr. Gustavo Mendes e Silva</p>
<p style="margin:0 0 8px;font-family:Georgia,serif;font-size:22px">Seu código de acesso</p>
<p style="margin:0 0 24px;font-size:14px;color:#52525b">Para entrar na página do paciente.</p>
<p style="margin:0 0 24px;font-family:'Courier New',monospace;font-size:34px;letter-spacing:10px;font-weight:bold">${esc(codigo)}</p>
<p style="margin:0;font-size:13px;line-height:1.5;color:#71717a">Vale por 10 minutos. Se não foi você que pediu, ignore este e-mail.</p>
</td></tr></table>
</td></tr></table></body></html>`;
  await env.EMAIL.send({
    to: email,
    from: { email: env.EMAIL_FROM, name: env.EMAIL_NOME },
    subject: `${codigo} é o seu código de acesso`,
    html,
    text,
  });
}

async function abrirSessao(env: Env, request: Request, acesso: Acesso): Promise<string> {
  const token = gerarToken();
  const agora = Date.now();
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO sessoes (hash, acesso_id, criado_em, expira_em, visto_em, ip, agente) VALUES (?1, ?2, ?3, ?4, ?3, ?5, ?6)",
    ).bind(
      await hashToken(token),
      acesso.id,
      agora,
      agora + SESSAO_MS,
      request.headers.get("CF-Connecting-IP") ?? "",
      (request.headers.get("User-Agent") ?? "").slice(0, 300),
    ),
    env.DB.prepare("UPDATE acessos SET ultimo_acesso = ?2 WHERE id = ?1").bind(acesso.id, new Date(agora).toISOString()),
  ]);
  console.log("uae_entrou", JSON.stringify({ slug: acesso.slug }));
  return cookie(COOKIE_SESSAO, token, Math.floor(SESSAO_MS / 1000));
}

async function sessaoValida(env: Env, cabecalho: string | null): Promise<(SessaoUae & { hash: string; visto: number }) | null> {
  const token = lerCookie(cabecalho, COOKIE_SESSAO);
  if (!token || token.length < 20 || token.length > 100) return null;
  const hash = await hashToken(token);
  const r = await env.DB.prepare(
    `SELECT a.id, a.slug, a.nome, a.email, s.expira_em, s.visto_em FROM sessoes s JOIN acessos a ON a.id = s.acesso_id
     WHERE s.hash = ?1 AND s.encerrada = 0 AND a.ativo = 1`,
  )
    .bind(hash)
    .first<SessaoUae & { expira_em: number; visto_em: number }>();
  if (!r || r.expira_em <= Date.now()) return null;
  return { id: r.id, slug: r.slug, nome: r.nome, email: r.email, hash, visto: r.visto_em };
}

/** Pedidos POST só da própria página. */
function mesmaOrigem(request: Request, url: URL): boolean {
  const o = request.headers.get("Origin");
  return !o || o === url.origin;
}

/** Founder: páginas em subdomínios de exemplo.dev (ex.: wls.exemplo.dev) mandam o botão de entrar e o de sair para cá.
 *  Só esses dois endereços e só origens https do próprio domínio do cookie. */
function origemFounder(env: Env, request: Request, url: URL): boolean {
  if (url.hostname !== env.HOST_FOUNDER) return false;
  if (url.pathname !== "/entrar/access" && url.pathname !== "/sair") return false;
  const o = request.headers.get("Origin");
  if (!o) return false;
  // Começar o login não muda nada para quem ainda não entrou: aceita também Origin "null" (página com Referrer-Policy same-origin).
  if (o === "null") return url.pathname === "/entrar/access";
  try {
    const u = new URL(o);
    const d = String(env.FOUNDER_COOKIE_DOMINIO || "");
    return !!d && u.protocol === "https:" && !u.port && (u.hostname === d || u.hostname.endsWith("." + d));
  } catch {
    return false;
  }
}

async function limiteOk(env: Env, request: Request): Promise<boolean> {
  return (await env.LIMITE.limit({ key: request.headers.get("CF-Connecting-IP") ?? "sem-ip" })).success;
}

async function pedirCodigo(env: Env, request: Request): Promise<Response> {
  const fd = await request.formData();
  const digitado = String(fd.get("email") ?? "").slice(0, 300);
  if (!(await limiteOk(env, request))) {
    return paginaEmail({ email: digitado, erro: "Muitas tentativas. Espere um minuto e tente de novo.", status: 429 });
  }
  const email = normalizarEmail(digitado);
  if (!email) return paginaEmail({ email: digitado, erro: "Digite um e-mail válido.", status: 400 });
  const pendente = cookie(COOKIE_PENDENTE, email, 30 * 60, PATH_ENTRAR);

  const agora = Date.now();
  const recentes = await env.DB.prepare("SELECT COUNT(*) AS n FROM codigos WHERE email = ?1 AND criado_em > ?2")
    .bind(email, agora - 60 * 60 * 1000)
    .first<{ n: number }>();
  if ((recentes?.n ?? 0) >= CODIGOS_POR_HORA) {
    return paginaCodigo({
      email,
      mascarado: emailMascarado(email),
      whatsapp: env.WHATSAPP,
      erro: "Já mandamos vários códigos para este e-mail. Use o último que chegou ou espere um pouco para pedir outro.",
      status: 429,
      cookies: [pendente],
    });
  }

  const acessos = await acessosDoEmail(env, email);
  if (acessos.length) {
    const id = gerarId();
    const codigo = gerarCodigo();
    await env.DB.batch([
      env.DB.prepare("UPDATE codigos SET usado = 1 WHERE email = ?1 AND usado = 0").bind(email),
      env.DB.prepare("INSERT INTO codigos (id, email, hash, criado_em, expira_em) VALUES (?1, ?2, ?3, ?4, ?5)").bind(
        id,
        email,
        await hashCodigo(id, email, codigo),
        agora,
        agora + CODIGO_VALIDADE_MS,
      ),
    ]);
    try {
      await mandarCodigo(env, email, codigo);
    } catch (e) {
      console.error("uae_email", String(e));
      await env.DB.prepare("UPDATE codigos SET usado = 1 WHERE id = ?1").bind(id).run();
      return paginaEmail({ email: digitado, erro: "Não consegui mandar o e-mail agora. Tente de novo em instantes.", status: 502 });
    }
    console.log("uae_codigo", JSON.stringify({ acessos: acessos.length }));
  } else {
    // Mesma resposta para e-mail fora do cadastro: a página não diz quem tem cadastro.
    console.log("uae_codigo_sem_cadastro");
  }
  return redirect(`${PATH_ENTRAR}/codigo`, [pendente]);
}

async function conferirCodigo(env: Env, request: Request): Promise<Response> {
  const email = normalizarEmail(lerCookie(request.headers.get("Cookie"), COOKIE_PENDENTE));
  if (!email) return redirect(PATH_ENTRAR);
  const volta = (erro: string, status = 400) =>
    paginaCodigo({ email, mascarado: emailMascarado(email), whatsapp: env.WHATSAPP, erro, status });
  if (!(await limiteOk(env, request))) return volta("Muitas tentativas. Espere um minuto e tente de novo.", 429);

  const codigo = limparCodigo((await request.formData()).get("codigo"));
  if (codigo.length !== 6) return volta("Digite os 6 números do código.");

  const r = await env.DB.prepare(
    "SELECT id, hash, expira_em, tentativas FROM codigos WHERE email = ?1 AND usado = 0 ORDER BY criado_em DESC LIMIT 1",
  )
    .bind(email)
    .first<{ id: string; hash: string; expira_em: number; tentativas: number }>();
  if (!r || r.expira_em <= Date.now()) return volta("Este código venceu ou não existe. Peça outro.");
  if (r.tentativas >= CODIGO_TENTATIVAS) return volta("Muitas tentativas com este código. Peça outro.");

  if (!igual(await hashCodigo(r.id, email, codigo), r.hash)) {
    const t = r.tentativas + 1;
    await env.DB.prepare("UPDATE codigos SET tentativas = ?2, usado = CASE WHEN ?2 >= ?3 THEN 1 ELSE 0 END WHERE id = ?1")
      .bind(r.id, t, CODIGO_TENTATIVAS)
      .run();
    const restam = CODIGO_TENTATIVAS - t;
    return volta(restam > 0 ? `Código errado. ${restam === 1 ? "Resta 1 tentativa" : `Restam ${restam} tentativas`}.` : "Código errado. Peça outro código.");
  }
  await env.DB.prepare("UPDATE codigos SET usado = 1 WHERE id = ?1").bind(r.id).run();

  const acessos = await acessosDoEmail(env, email);
  const sairPendente = apagar(COOKIE_PENDENTE, PATH_ENTRAR);
  if (!acessos.length) return paginaEmail({ erro: "Este e-mail não está liberado para entrar.", status: 403, cookies: [sairPendente] });
  if (acessos.length === 1) return redirect(env.DESTINO, [await abrirSessao(env, request, acessos[0]!), sairPendente]);

  const token = gerarToken();
  await env.DB.prepare("INSERT INTO escolhas (hash, email, expira_em) VALUES (?1, ?2, ?3)")
    .bind(await hashToken(token), email, Date.now() + ESCOLHA_MS)
    .run();
  return redirect(`${PATH_ENTRAR}/escolher`, [cookie(COOKIE_ESCOLHA, token, Math.floor(ESCOLHA_MS / 1000), PATH_ENTRAR), sairPendente]);
}

async function escolhaPendente(env: Env, request: Request): Promise<{ hash: string; email: string } | null> {
  const token = lerCookie(request.headers.get("Cookie"), COOKIE_ESCOLHA);
  if (!token) return null;
  const hash = await hashToken(token);
  const r = await env.DB.prepare("SELECT email, expira_em FROM escolhas WHERE hash = ?1").bind(hash).first<{ email: string; expira_em: number }>();
  return r && r.expira_em > Date.now() ? { hash, email: r.email } : null;
}

async function escolher(env: Env, request: Request): Promise<Response> {
  const e = await escolhaPendente(env, request);
  if (!e) return redirect(PATH_ENTRAR, [apagar(COOKIE_ESCOLHA, PATH_ENTRAR)]);
  const acessos = await acessosDoEmail(env, e.email);
  if (request.method === "GET") return paginaEscolha({ opcoes: acessos.map((a) => ({ id: a.id, nome: a.nome })) });
  const id = String((await request.formData()).get("id") ?? "");
  const acesso = acessos.find((a) => a.id === id);
  if (!acesso) return paginaEscolha({ opcoes: acessos.map((a) => ({ id: a.id, nome: a.nome })), erro: "Escolha um dos cadastros." });
  await env.DB.prepare("DELETE FROM escolhas WHERE hash = ?1").bind(e.hash).run();
  return redirect(env.DESTINO, [await abrirSessao(env, request, acesso), apagar(COOKIE_ESCOLHA, PATH_ENTRAR)]);
}

async function sair(env: Env, request: Request): Promise<Response> {
  const token = lerCookie(request.headers.get("Cookie"), COOKIE_SESSAO);
  if (token) await env.DB.prepare("UPDATE sessoes SET encerrada = 1 WHERE hash = ?1").bind(await hashToken(token)).run();
  return redirect(PATH_ENTRAR, [apagar(COOKIE_SESSAO)]);
}

export default class Uae extends WorkerEntrypoint<Env> {
  /** Páginas da entrada (chegam pelo dr-clientes, no endereço da página do paciente). */
  override async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    const env = this.env;

    if (pathname === `${PATH_ENTRAR}/settlerui.css` && request.method === "GET") {
      return new Response(CSS, {
        headers: { "Content-Type": "text/css; charset=utf-8", "Cache-Control": "public, max-age=31536000, immutable" },
      });
    }
    if (request.method === "POST" && !mesmaOrigem(request, url) && !origemFounder(env, request, url)) return new Response("Origem não permitida", { status: 403 });

    // Página do médico (doctor.exemplo.com): entrada com a conta Cloudflare (src/medico.ts).
    if (url.hostname === env.HOST_MEDICO) return fetchMedico(env, this.ctx, request, url, () => limiteOk(env, request));

    // Ambiance (ambiance.exemplo.org): mesma entrada do médico, outra configuração (src/medico.ts).
    if (url.hostname === env.HOST_AMBIANCE) return fetchAmbiance(env, this.ctx, request, url, () => limiteOk(env, request));

    // Founder (exemplo.dev): entrada com a conta Cloudflare pelo Access (src/founder.ts).
    if (url.hostname === env.HOST_FOUNDER) return fetchFounder(env, request, url, () => limiteOk(env, request));

    if (pathname === PATH_ENTRAR) {
      if (request.method === "POST") return pedirCodigo(env, request);
      if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405 });
      if (url.searchParams.get("trocar") === "1") return paginaEmail({ cookies: [apagar(COOKIE_PENDENTE, PATH_ENTRAR)] });
      if (await sessaoValida(env, request.headers.get("Cookie"))) return redirect(env.DESTINO);
      return paginaEmail({ email: lerCookie(request.headers.get("Cookie"), COOKIE_PENDENTE) ?? "" });
    }
    if (pathname === `${PATH_ENTRAR}/codigo`) {
      if (request.method === "POST") return conferirCodigo(env, request);
      const email = normalizarEmail(lerCookie(request.headers.get("Cookie"), COOKIE_PENDENTE));
      if (!email) return redirect(PATH_ENTRAR);
      return paginaCodigo({ email, mascarado: emailMascarado(email), whatsapp: env.WHATSAPP });
    }
    if (pathname === `${PATH_ENTRAR}/escolher` && (request.method === "GET" || request.method === "POST")) return escolher(env, request);
    if (pathname === "/sair" && request.method === "POST") return sair(env, request);
    return new Response("Não encontrado", { status: 404 });
  }

  /** Limpeza diária: códigos com mais de um dia, escolhas e pedidos vencidos, sessões vencidas ou encerradas. */
  override async scheduled(): Promise<void> {
    const agora = Date.now();
    await this.env.DB.batch([
      this.env.DB.prepare("DELETE FROM codigos WHERE criado_em < ?1").bind(agora - 24 * 60 * 60 * 1000),
      this.env.DB.prepare("DELETE FROM escolhas WHERE expira_em < ?1").bind(agora),
      this.env.DB.prepare("DELETE FROM sessoes WHERE expira_em < ?1 OR (encerrada = 1 AND visto_em < ?1)").bind(agora - SESSAO_MS),
      this.env.DB.prepare("DELETE FROM medico_estados WHERE expira_em < ?1").bind(agora),
      this.env.DB.prepare("DELETE FROM medico_sessoes WHERE expira_em < ?1 OR (encerrada = 1 AND visto_em < ?1)").bind(agora - MEDICO_SESSAO_MS),
      this.env.DB.prepare("DELETE FROM founder_estados WHERE expira_em < ?1").bind(agora),
      this.env.DB.prepare("DELETE FROM founder_sessoes WHERE expira_em < ?1 OR (encerrada = 1 AND visto_em < ?1)").bind(agora - FOUNDER_SESSAO_MS),
    ]);
  }

  // ── RPC (dr-clientes) ──────────────────────────────────────────────────────

  /** De quem é a sessão deste cabeçalho Cookie; null se não há sessão válida. */
  async sessao(cabecalhoCookie: string | null): Promise<SessaoUae | null> {
    const s = await sessaoValida(this.env, cabecalhoCookie);
    if (!s) return null;
    const agora = Date.now();
    if (agora - s.visto > 5 * 60 * 1000) {
      this.ctx.waitUntil(this.env.DB.prepare("UPDATE sessoes SET visto_em = ?2 WHERE hash = ?1").bind(s.hash, agora).run());
    }
    return { id: s.id, slug: s.slug, nome: s.nome, email: s.email };
  }

  /** Sessão do médico (dr-doctor) deste cabeçalho Cookie; null se não há sessão válida. */
  async sessaoMedico(cabecalhoCookie: string | null): Promise<SessaoMedico | null> {
    const s = await sessaoMedicoValida(this.env, cabecalhoCookie);
    if (!s) return null;
    const agora = Date.now();
    if (agora - s.visto > 5 * 60 * 1000) {
      this.ctx.waitUntil(this.env.DB.prepare("UPDATE medico_sessoes SET visto_em = ?2 WHERE hash = ?1").bind(s.hash, agora).run());
    }
    return { email: s.email };
  }

  /** Sessão do Ambiance (dr-ambiance) deste cabeçalho Cookie; null se não há sessão válida. */
  async sessaoAmbiance(cabecalhoCookie: string | null): Promise<SessaoMedico | null> {
    const s = await sessaoAmbianceValida(this.env, cabecalhoCookie);
    if (!s) return null;
    const agora = Date.now();
    if (agora - s.visto > 5 * 60 * 1000) {
      this.ctx.waitUntil(this.env.DB.prepare("UPDATE medico_sessoes SET visto_em = ?2 WHERE hash = ?1").bind(s.hash, agora).run());
    }
    return { email: s.email };
  }

  /** Sessão do founder (cookie do domínio exemplo.dev) deste cabeçalho Cookie; null se não há sessão válida. */
  async sessaoFounder(cabecalhoCookie: string | null): Promise<SessaoFounder | null> {
    const s = await sessaoFounderValida(this.env, cabecalhoCookie);
    if (!s) return null;
    const agora = Date.now();
    if (agora - s.visto > 5 * 60 * 1000) {
      this.ctx.waitUntil(this.env.DB.prepare("UPDATE founder_sessoes SET visto_em = ?2 WHERE hash = ?1").bind(s.hash, agora).run());
    }
    return { email: s.email };
  }

  /** Cria ou atualiza o acesso de todo cadastro do dr-clientes que tem e-mail. */
  async sincronizar(): Promise<{ cadastrosComEmail: number; acessos: number }> {
    const { results } = await this.env.CLIENTES_DB.prepare(
      "SELECT user_id, slug, nome, lower(trim(email)) AS email FROM clientes WHERE trim(email) != ''",
    ).all<{ user_id: string; slug: string; nome: string; email: string }>();
    const agora = new Date().toISOString();
    const validos = results.filter((c) => normalizarEmail(c.email));
    const stmts = validos.map((c) =>
      this.env.DB.prepare(
        `INSERT INTO acessos (id, slug, nome, email, ativo, criado_em, atualizado_em) VALUES (?1, ?2, ?3, ?4, 1, ?5, ?5)
         ON CONFLICT(id) DO UPDATE SET slug = excluded.slug, nome = excluded.nome, email = excluded.email, atualizado_em = excluded.atualizado_em`,
      ).bind(c.user_id, c.slug, c.nome, c.email, agora),
    );
    for (let i = 0; i < stmts.length; i += 50) await this.env.DB.batch(stmts.slice(i, i + 50));
    const n = await this.env.DB.prepare("SELECT COUNT(*) AS n FROM acessos").first<{ n: number }>();
    return { cadastrosComEmail: validos.length, acessos: n?.n ?? 0 };
  }

  /** Todos os acessos. */
  async listar(): Promise<AcessoListado[]> {
    const { results } = await this.env.DB.prepare(
      "SELECT id, slug, nome, email, ativo, criado_em, ultimo_acesso FROM acessos ORDER BY nome",
    ).all<AcessoListado>();
    return results;
  }

  /** Libera (true) ou bloqueia (false) a entrada de um usuário. Bloquear encerra as sessões dele. */
  async definirAtivo(id: string, ativo: boolean): Promise<boolean> {
    const r = await this.env.DB.prepare("UPDATE acessos SET ativo = ?2, atualizado_em = ?3 WHERE id = ?1")
      .bind(id, ativo ? 1 : 0, new Date().toISOString())
      .run();
    if (!ativo) await this.env.DB.prepare("UPDATE sessoes SET encerrada = 1 WHERE acesso_id = ?1").bind(id).run();
    return (r.meta.changes ?? 0) > 0;
  }
}
