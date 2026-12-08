/**
 * Entradas com a conta Cloudflare: o médico (doctor.exemplo.com) e o Ambiance (ambiance.exemplo.org).
 *
 * OAuth client privado da conta (Manage Account → OAuth clients): só membros da conta conseguem autorizar. Fluxo
 * Authorization Code com segredo (client_secret_basic) e PKCE S256; escopo user-details.read, só para ler o e-mail da
 * conta em GET /client/v4/user. O e-mail ainda precisa estar na lista da entrada (MEDICOS_EMAILS, AMBIANCE_EMAILS). O
 * token da Cloudflare é revogado logo depois: a sessão é do UAE (12 horas, só o hash do token fica guardado).
 *
 * A lógica é uma só; cada entrada é uma `Entrada` (cookies, página, client id, secret, e-mails, destino). Estados e
 * sessões dividem as tabelas medico_estados e medico_sessoes, separados pela coluna `pagina`: a sessão de uma
 * entrada não vale na outra.
 */
import { paginaAmbiance, paginaMedico } from "./paginas";
import { apagar, assinaturaValida, claimsInvalidas, cookie, gerarToken, hashToken, lerCookie, lerJwt, desafioPkce } from "./util";

export const COOKIE_MEDICO = "uae_medico";
export const COOKIE_ESTADO = "uae_estado";
export const COOKIE_AMBIANCE = "uae_ambiance";
export const COOKIE_ESTADO_AMBIANCE = "uae_estado_ambiance";
export const MEDICO_SESSAO_MS = 12 * 60 * 60 * 1000;
const ESTADO_MS = 10 * 60 * 1000;
const PATH_ENTRAR = "/entrar";
const RETORNO = "/entrar/cloudflare/retorno";

const OAUTH_AUTH = "https://dash.cloudflare.com/oauth2/auth";
const OAUTH_TOKEN = "https://dash.cloudflare.com/oauth2/token";
const OAUTH_REVOKE = "https://dash.cloudflare.com/oauth2/revoke";
const API_USER = "https://api.cloudflare.com/client/v4/user";
const ESCOPO = "user-details.read";

export interface SessaoMedico {
  email: string;
}

/** O que muda de uma entrada para outra. */
interface Entrada {
  /** Valor da coluna `pagina` nas tabelas de estados e sessões. */
  pagina: "medico" | "ambiance";
  /** Prefixo dos registros no log. */
  log: string;
  cookieSessao: string;
  cookieEstado: string;
  clientId: (env: Env) => string;
  secret: (env: Env) => string | undefined;
  emails: (env: Env) => string;
  destino: (env: Env) => string;
  recusada: string;
  paginaHtml: (o?: { erro?: string; status?: number; cookies?: string[] }) => Response;
}

const MEDICO: Entrada = {
  pagina: "medico",
  log: "uae_medico",
  cookieSessao: COOKIE_MEDICO,
  cookieEstado: COOKIE_ESTADO,
  clientId: (env) => env.MEDICO_OAUTH_CLIENT_ID,
  secret: (env) => env.MEDICO_OAUTH_SECRET,
  emails: (env) => env.MEDICOS_EMAILS,
  destino: (env) => env.DESTINO,
  recusada: "Esta conta Cloudflare não tem acesso à página do médico.",
  paginaHtml: paginaMedico,
};

const AMBIANCE: Entrada = {
  pagina: "ambiance",
  log: "uae_ambiance",
  cookieSessao: COOKIE_AMBIANCE,
  cookieEstado: COOKIE_ESTADO_AMBIANCE,
  clientId: (env) => env.AMBIANCE_OAUTH_CLIENT_ID,
  secret: (env) => env.AMBIANCE_OAUTH_SECRET,
  emails: (env) => env.AMBIANCE_EMAILS,
  destino: (env) => env.AMBIANCE_DESTINO,
  recusada: "Esta conta Cloudflare não tem acesso ao Ambiance.",
  paginaHtml: paginaAmbiance,
};

function redirect(para: string, cookies: string[] = []): Response {
  const h = new Headers({ Location: para, "Cache-Control": "no-store" });
  for (const c of cookies) h.append("Set-Cookie", c);
  return new Response(null, { status: 303, headers: h });
}

function emailsPermitidos(e: Entrada, env: Env): Set<string> {
  return new Set(
    String(e.emails(env) ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}

function basic(e: Entrada, env: Env): string {
  return "Basic " + btoa(`${e.clientId(env)}:${e.secret(env) ?? ""}`);
}

type SessaoValida = SessaoMedico & { hash: string; visto: number };

async function sessaoValida(e: Entrada, env: Env, cabecalho: string | null): Promise<SessaoValida | null> {
  const token = lerCookie(cabecalho, e.cookieSessao);
  if (!token || token.length < 20 || token.length > 100) return null;
  const hash = await hashToken(token);
  const r = await env.DB.prepare("SELECT email, expira_em, visto_em FROM medico_sessoes WHERE hash = ?1 AND pagina = ?2 AND encerrada = 0")
    .bind(hash, e.pagina)
    .first<{ email: string; expira_em: number; visto_em: number }>();
  if (!r || r.expira_em <= Date.now()) return null;
  if (!emailsPermitidos(e, env).has(r.email)) return null;
  return { email: r.email, hash, visto: r.visto_em };
}

export const sessaoMedicoValida = (env: Env, cabecalho: string | null) => sessaoValida(MEDICO, env, cabecalho);
export const sessaoAmbianceValida = (env: Env, cabecalho: string | null) => sessaoValida(AMBIANCE, env, cabecalho);

/** Botão "Entrar com Cloudflare": guarda state + verificador PKCE e manda para a autorização da Cloudflare. */
async function comecar(e: Entrada, env: Env, url: URL): Promise<Response> {
  if (!e.secret(env) || !e.clientId(env)) return e.paginaHtml({ erro: "Entrada indisponível: falta configurar o acesso à Cloudflare.", status: 503 });
  const estado = gerarToken();
  const verificador = gerarToken();
  await env.DB.prepare("INSERT INTO medico_estados (hash, verificador, expira_em, pagina) VALUES (?1, ?2, ?3, ?4)")
    .bind(await hashToken(estado), verificador, Date.now() + ESTADO_MS, e.pagina)
    .run();
  const auth = new URL(OAUTH_AUTH);
  auth.search = new URLSearchParams({
    response_type: "code",
    client_id: e.clientId(env),
    redirect_uri: `${url.origin}${RETORNO}`,
    scope: ESCOPO,
    state: estado,
    code_challenge: await desafioPkce(verificador),
    code_challenge_method: "S256",
  }).toString();
  return redirect(auth.toString(), [cookie(e.cookieEstado, estado, Math.floor(ESTADO_MS / 1000), PATH_ENTRAR)]);
}

/** Volta da Cloudflare: confere o state, troca o código, lê o e-mail da conta, revoga o token e abre a sessão. */
async function retorno(e: Entrada, env: Env, ctx: ExecutionContext, request: Request, url: URL): Promise<Response> {
  const sairEstado = apagar(e.cookieEstado, PATH_ENTRAR);
  const falha = (erro: string, status = 400) => e.paginaHtml({ erro, status, cookies: [sairEstado] });

  if (url.searchParams.get("error")) {
    console.log(`${e.log}_negado`, JSON.stringify({ erro: url.searchParams.get("error") }));
    return falha("A Cloudflare não autorizou a entrada.", 403);
  }
  const estado = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") ?? "";
  const doCookie = lerCookie(request.headers.get("Cookie"), e.cookieEstado);
  if (!estado || !code || !doCookie || doCookie !== estado) return falha("Este pedido de entrada não vale mais. Tente de novo.");
  const hashEstado = await hashToken(estado);
  const r = await env.DB.prepare("SELECT verificador, expira_em FROM medico_estados WHERE hash = ?1 AND pagina = ?2")
    .bind(hashEstado, e.pagina)
    .first<{ verificador: string; expira_em: number }>();
  await env.DB.prepare("DELETE FROM medico_estados WHERE hash = ?1").bind(hashEstado).run();
  if (!r || r.expira_em <= Date.now()) return falha("Este pedido de entrada venceu. Tente de novo.");

  const t = await fetch(OAUTH_TOKEN, {
    method: "POST",
    headers: { Authorization: basic(e, env), "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: `${url.origin}${RETORNO}`,
      code_verifier: r.verificador,
    }),
  });
  const tj = (await t.json().catch(() => ({}))) as { access_token?: string; error?: string; error_description?: string };
  if (!t.ok || !tj.access_token) {
    console.error(`${e.log}_token`, JSON.stringify({ status: t.status, erro: tj.error, descricao: tj.error_description }));
    return falha("Não consegui confirmar a entrada com a Cloudflare. Tente de novo.", 502);
  }
  const acesso = tj.access_token;
  // Lê a conta ANTES de revogar: revogar em paralelo fazia /user responder 403 quando a revogação chegava primeiro.
  const u = await fetch(API_USER, { headers: { Authorization: `Bearer ${acesso}` } });
  const uj = (await u.json().catch(() => ({}))) as { success?: boolean; result?: { id?: string; email?: string } };
  ctx.waitUntil(
    fetch(OAUTH_REVOKE, {
      method: "POST",
      headers: { Authorization: basic(e, env), "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: acesso, token_type_hint: "access_token" }),
    }).catch(() => undefined),
  );
  const email = uj.result?.email?.trim().toLowerCase() ?? "";
  if (!u.ok || !uj.success || !email || !uj.result?.id) {
    console.error(`${e.log}_usuario`, JSON.stringify({ status: u.status }));
    return falha("Não consegui ler a sua conta Cloudflare. Tente de novo.", 502);
  }
  if (!emailsPermitidos(e, env).has(email)) {
    console.log(`${e.log}_recusado`);
    return falha(e.recusada, 403);
  }

  const token = gerarToken();
  const agora = Date.now();
  await env.DB.prepare(
    "INSERT INTO medico_sessoes (hash, email, cf_user_id, criado_em, expira_em, visto_em, ip, agente, pagina) VALUES (?1, ?2, ?3, ?4, ?5, ?4, ?6, ?7, ?8)",
  )
    .bind(
      await hashToken(token),
      email,
      uj.result.id,
      agora,
      agora + MEDICO_SESSAO_MS,
      request.headers.get("CF-Connecting-IP") ?? "",
      (request.headers.get("User-Agent") ?? "").slice(0, 300),
      e.pagina,
    )
    .run();
  console.log(`${e.log}_entrou`);
  return redirect(e.destino(env), [cookie(e.cookieSessao, token, Math.floor(MEDICO_SESSAO_MS / 1000)), sairEstado]);
}

/*
 * Entrada do médico pelo app do Access "Página do médico — doctor.exemplo.com" (Access for SaaS, OIDC), o mesmo
 * padrão do founder (src/founder.ts) que o WLS usa: o Access faz o login com a conta Cloudflare e aplica a política do
 * app; o UAE troca o código pelo id_token, confere assinatura (JWKS), emissor, audiência, validade e nonce, confere o
 * e-mail em MEDICOS_EMAILS e abre a mesma sessão uae_medico (medico_sessoes, pagina = 'medico', cf_user_id = sub).
 * O nonce fica na coluna `verificador` de medico_estados.
 */
const ACCESS_INICIO = "/entrar/access";
const ACCESS_RETORNO = "/entrar/access/retorno";
const COOKIE_ESTADO_ACCESS = "uae_estado_access";
const JWKS_MS = 10 * 60 * 1000;

let jwksMedico: { em: number; chaves: JsonWebKey[] } | null = null;
async function chavesMedico(env: Env, forcar = false): Promise<JsonWebKey[]> {
  if (!forcar && jwksMedico && Date.now() - jwksMedico.em < JWKS_MS) return jwksMedico.chaves;
  const r = await fetch(`${env.MEDICO_OIDC_EMISSOR}/jwks`, { headers: { Accept: "application/json" } });
  const j = (await r.json().catch(() => ({}))) as { keys?: JsonWebKey[] };
  if (!r.ok || !Array.isArray(j.keys)) throw new Error(`jwks ${r.status}`);
  jwksMedico = { em: Date.now(), chaves: j.keys };
  return j.keys;
}

async function comecarAccess(env: Env, url: URL): Promise<Response> {
  if (!env.MEDICO_OIDC_CLIENT_ID || !env.MEDICO_OIDC_EMISSOR) return paginaMedico({ erro: "Entrada indisponível: falta configurar o app do Access.", status: 503 });
  const estado = gerarToken();
  const nonce = gerarToken();
  await env.DB.prepare("INSERT INTO medico_estados (hash, verificador, expira_em, pagina) VALUES (?1, ?2, ?3, ?4)")
    .bind(await hashToken(estado), nonce, Date.now() + ESTADO_MS, MEDICO.pagina)
    .run();
  const auth = new URL(`${env.MEDICO_OIDC_EMISSOR}/authorization`);
  auth.search = new URLSearchParams({
    response_type: "code",
    client_id: env.MEDICO_OIDC_CLIENT_ID,
    redirect_uri: `${url.origin}${ACCESS_RETORNO}`,
    scope: "openid email profile",
    state: estado,
    nonce,
  }).toString();
  return redirect(auth.toString(), [cookie(COOKIE_ESTADO_ACCESS, estado, Math.floor(ESTADO_MS / 1000), PATH_ENTRAR)]);
}

async function retornoAccess(env: Env, request: Request, url: URL): Promise<Response> {
  const sairEstado = apagar(COOKIE_ESTADO_ACCESS, PATH_ENTRAR);
  const falha = (erro: string, status = 400) => paginaMedico({ erro, status, cookies: [sairEstado] });

  if (url.searchParams.get("error")) {
    console.log("uae_medico_access_negado", JSON.stringify({ erro: url.searchParams.get("error") }));
    return falha("O Access não autorizou a entrada.", 403);
  }
  const estado = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") ?? "";
  const doCookie = lerCookie(request.headers.get("Cookie"), COOKIE_ESTADO_ACCESS);
  if (!estado || !code || !doCookie || doCookie !== estado) return falha("Este pedido de entrada não vale mais. Tente de novo.");
  const hashEstado = await hashToken(estado);
  const r = await env.DB.prepare("SELECT verificador, expira_em FROM medico_estados WHERE hash = ?1 AND pagina = ?2")
    .bind(hashEstado, MEDICO.pagina)
    .first<{ verificador: string; expira_em: number }>();
  await env.DB.prepare("DELETE FROM medico_estados WHERE hash = ?1").bind(hashEstado).run();
  if (!r || r.expira_em <= Date.now()) return falha("Este pedido de entrada venceu. Tente de novo.");

  let segredo = "";
  try {
    segredo = await env.MEDICO_OIDC_SECRET.get();
  } catch (e) {
    console.error("uae_medico_access_segredo", String(e));
  }
  if (!segredo) return falha("Entrada indisponível: falta o segredo do app no Secrets Store.", 503);

  const t = await fetch(`${env.MEDICO_OIDC_EMISSOR}/token`, {
    method: "POST",
    headers: {
      Authorization: "Basic " + btoa(`${encodeURIComponent(env.MEDICO_OIDC_CLIENT_ID)}:${encodeURIComponent(segredo)}`),
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: `${url.origin}${ACCESS_RETORNO}` }),
  });
  const tj = (await t.json().catch(() => ({}))) as { id_token?: string; error?: string; error_description?: string };
  if (!t.ok || !tj.id_token) {
    console.error("uae_medico_access_token", JSON.stringify({ status: t.status, erro: tj.error, descricao: tj.error_description }));
    return falha("Não consegui confirmar a entrada com o Access. Tente de novo.", 502);
  }
  const jwt = lerJwt(tj.id_token);
  if (!jwt) return falha("O Access devolveu um token que não consegui ler. Tente de novo.", 502);
  let assinado = false;
  try {
    assinado = (await assinaturaValida(jwt, await chavesMedico(env))) || (await assinaturaValida(jwt, await chavesMedico(env, true)));
  } catch (e) {
    console.error("uae_medico_access_jwks", String(e));
  }
  if (!assinado) return falha("Não consegui conferir o token do Access. Tente de novo.", 502);
  const motivo = claimsInvalidas(jwt.dados, {
    emissor: env.MEDICO_OIDC_EMISSOR,
    clientId: env.MEDICO_OIDC_CLIENT_ID,
    nonce: r.verificador,
    agoraS: Math.floor(Date.now() / 1000),
  });
  if (motivo) {
    console.error("uae_medico_access_claims", JSON.stringify({ motivo }));
    return falha("O token do Access não vale para esta entrada. Tente de novo.", 400);
  }
  const email = String(jwt.dados.email ?? "").trim().toLowerCase();
  if (!email || !emailsPermitidos(MEDICO, env).has(email)) {
    console.log("uae_medico_access_recusado");
    return falha(MEDICO.recusada, 403);
  }

  const token = gerarToken();
  const agora = Date.now();
  await env.DB.prepare(
    "INSERT INTO medico_sessoes (hash, email, cf_user_id, criado_em, expira_em, visto_em, ip, agente, pagina) VALUES (?1, ?2, ?3, ?4, ?5, ?4, ?6, ?7, ?8)",
  )
    .bind(
      await hashToken(token),
      email,
      String(jwt.dados.sub ?? ""),
      agora,
      agora + MEDICO_SESSAO_MS,
      request.headers.get("CF-Connecting-IP") ?? "",
      (request.headers.get("User-Agent") ?? "").slice(0, 300),
      MEDICO.pagina,
    )
    .run();
  console.log("uae_medico_access_entrou");
  return redirect(MEDICO.destino(env), [cookie(MEDICO.cookieSessao, token, Math.floor(MEDICO_SESSAO_MS / 1000)), sairEstado]);
}

async function sair(e: Entrada, env: Env, request: Request): Promise<Response> {
  const token = lerCookie(request.headers.get("Cookie"), e.cookieSessao);
  if (token) await env.DB.prepare("UPDATE medico_sessoes SET encerrada = 1 WHERE hash = ?1 AND pagina = ?2").bind(await hashToken(token), e.pagina).run();
  return redirect(PATH_ENTRAR, [apagar(e.cookieSessao)]);
}

async function fetchEntrada(e: Entrada, env: Env, ctx: ExecutionContext, request: Request, url: URL, limiteOk: () => Promise<boolean>): Promise<Response> {
  const { pathname } = url;
  if (pathname === PATH_ENTRAR && request.method === "GET") {
    if (await sessaoValida(e, env, request.headers.get("Cookie"))) return redirect(e.destino(env));
    return e.paginaHtml();
  }
  if (e.pagina === "medico" && pathname === ACCESS_INICIO && request.method === "POST") {
    if (!(await limiteOk())) return e.paginaHtml({ erro: "Muitas tentativas. Espere um minuto e tente de novo.", status: 429 });
    return comecarAccess(env, url);
  }
  if (e.pagina === "medico" && pathname === ACCESS_RETORNO && request.method === "GET") {
    if (!(await limiteOk())) return e.paginaHtml({ erro: "Muitas tentativas. Espere um minuto e tente de novo.", status: 429 });
    return retornoAccess(env, request, url);
  }
  if (pathname === "/entrar/cloudflare" && request.method === "POST") {
    if (!(await limiteOk())) return e.paginaHtml({ erro: "Muitas tentativas. Espere um minuto e tente de novo.", status: 429 });
    return comecar(e, env, url);
  }
  if (pathname === RETORNO && request.method === "GET") {
    if (!(await limiteOk())) return e.paginaHtml({ erro: "Muitas tentativas. Espere um minuto e tente de novo.", status: 429 });
    return retorno(e, env, ctx, request, url);
  }
  if (pathname === "/sair" && request.method === "POST") return sair(e, env, request);
  return new Response("Não encontrado", { status: 404 });
}

/** Pedidos que chegam pelo dr-doctor (endereço doctor.exemplo.com). */
export const fetchMedico = (env: Env, ctx: ExecutionContext, request: Request, url: URL, limiteOk: () => Promise<boolean>) =>
  fetchEntrada(MEDICO, env, ctx, request, url, limiteOk);

/** Pedidos que chegam pelo dr-ambiance (endereço ambiance.exemplo.org). */
export const fetchAmbiance = (env: Env, ctx: ExecutionContext, request: Request, url: URL, limiteOk: () => Promise<boolean>) =>
  fetchEntrada(AMBIANCE, env, ctx, request, url, limiteOk);
