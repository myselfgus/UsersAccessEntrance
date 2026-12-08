/**
 * Entrada do founder em exemplo.dev, pelo app do Access "exemplo.dev" (Access for SaaS, OIDC).
 *
 * O Access faz o login com a conta Cloudflare e aplica a política do app (Founder — 1@exemplo.org). O UAE troca o código
 * pelo id_token (client_secret_basic; o secret fica no Secrets Store, MYSELFGUS_DEV_OIDC_CLIENT_SECRET), confere a
 * assinatura com as chaves públicas do app (JWKS), o emissor, a audiência, a validade e o nonce, confere o e-mail em
 * FOUNDER_EMAILS e abre a sessão própria: cookie "uae_founder" com Domain=exemplo.dev (vale em todos os subdomínios),
 * 12 horas. Nenhum worker passa a exigir login por causa disto; quem quiser exigir pergunta ao UAE pelo RPC sessaoFounder.
 */
import { paginaFounder, paginaFounderConectado } from "./paginas";
import {
  apagar,
  apagarDominio,
  assinaturaValida,
  claimsInvalidas,
  cookie,
  cookieDominio,
  destinoSeguro,
  gerarToken,
  hashToken,
  lerCookie,
  lerJwt,
} from "./util";

export const COOKIE_FOUNDER = "uae_founder";
const COOKIE_ESTADO = "uae_founder_estado";
export const FOUNDER_SESSAO_MS = 12 * 60 * 60 * 1000;
const ESTADO_MS = 10 * 60 * 1000;
const JWKS_MS = 10 * 60 * 1000;
const PATH_ENTRAR = "/entrar";
const RETORNO = "/entrar/retorno";

export interface SessaoFounder {
  email: string;
}

function redirect(para: string, cookies: string[] = []): Response {
  const h = new Headers({ Location: para, "Cache-Control": "no-store" });
  for (const c of cookies) h.append("Set-Cookie", c);
  return new Response(null, { status: 303, headers: h });
}

function emailsPermitidos(env: Env): Set<string> {
  return new Set(
    String(env.FOUNDER_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}

/** Chaves públicas do app no Access (guardadas por 10 minutos; forcar=true busca de novo, para chave trocada). */
let jwks: { em: number; chaves: JsonWebKey[] } | null = null;
async function chavesPublicas(env: Env, forcar = false): Promise<JsonWebKey[]> {
  if (!forcar && jwks && Date.now() - jwks.em < JWKS_MS) return jwks.chaves;
  const r = await fetch(`${env.FOUNDER_OIDC_EMISSOR}/jwks`, { headers: { Accept: "application/json" } });
  const j = (await r.json().catch(() => ({}))) as { keys?: JsonWebKey[] };
  if (!r.ok || !Array.isArray(j.keys)) throw new Error(`jwks ${r.status}`);
  jwks = { em: Date.now(), chaves: j.keys };
  return j.keys;
}

export async function sessaoFounderValida(env: Env, cabecalho: string | null): Promise<(SessaoFounder & { hash: string; visto: number }) | null> {
  const token = lerCookie(cabecalho, COOKIE_FOUNDER);
  if (!token || token.length < 20 || token.length > 100) return null;
  const hash = await hashToken(token);
  const r = await env.DB.prepare("SELECT email, expira_em, visto_em FROM founder_sessoes WHERE hash = ?1 AND encerrada = 0")
    .bind(hash)
    .first<{ email: string; expira_em: number; visto_em: number }>();
  if (!r || r.expira_em <= Date.now()) return null;
  if (!emailsPermitidos(env).has(r.email)) return null;
  return { email: r.email, hash, visto: r.visto_em };
}

/** Botão "Entrar com Cloudflare": guarda state, nonce e endereço de volta e manda para a autorização do Access. */
async function comecar(env: Env, request: Request, url: URL): Promise<Response> {
  const fd = await request.formData().catch(() => null);
  const voltar = destinoSeguro(fd?.get("voltar"), env.FOUNDER_COOKIE_DOMINIO) ?? "";
  const estado = gerarToken();
  const nonce = gerarToken();
  await env.DB.prepare("INSERT INTO founder_estados (hash, nonce, voltar, expira_em) VALUES (?1, ?2, ?3, ?4)")
    .bind(await hashToken(estado), nonce, voltar, Date.now() + ESTADO_MS)
    .run();
  const auth = new URL(`${env.FOUNDER_OIDC_EMISSOR}/authorization`);
  auth.search = new URLSearchParams({
    response_type: "code",
    client_id: env.FOUNDER_OIDC_CLIENT_ID,
    redirect_uri: `${url.origin}${RETORNO}`,
    scope: "openid email profile",
    state: estado,
    nonce,
  }).toString();
  return redirect(auth.toString(), [cookie(COOKIE_ESTADO, estado, Math.floor(ESTADO_MS / 1000), PATH_ENTRAR)]);
}

/** Volta do Access: confere o state, troca o código pelo id_token, confere o token e o e-mail e abre a sessão. */
async function retorno(env: Env, request: Request, url: URL): Promise<Response> {
  const sairEstado = apagar(COOKIE_ESTADO, PATH_ENTRAR);
  const falha = (erro: string, status = 400) => paginaFounder({ erro, status, cookies: [sairEstado] });

  if (url.searchParams.get("error")) {
    console.log("uae_founder_negado", JSON.stringify({ erro: url.searchParams.get("error") }));
    return falha("O Access não autorizou a entrada.", 403);
  }
  const estado = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") ?? "";
  const doCookie = lerCookie(request.headers.get("Cookie"), COOKIE_ESTADO);
  if (!estado || !code || !doCookie || doCookie !== estado) return falha("Este pedido de entrada não vale mais. Tente de novo.");
  const hashEstado = await hashToken(estado);
  const r = await env.DB.prepare("SELECT nonce, voltar, expira_em FROM founder_estados WHERE hash = ?1")
    .bind(hashEstado)
    .first<{ nonce: string; voltar: string; expira_em: number }>();
  await env.DB.prepare("DELETE FROM founder_estados WHERE hash = ?1").bind(hashEstado).run();
  if (!r || r.expira_em <= Date.now()) return falha("Este pedido de entrada venceu. Tente de novo.");

  let segredo = "";
  try {
    segredo = await env.FOUNDER_OIDC_SECRET.get();
  } catch (e) {
    console.error("uae_founder_segredo", String(e));
  }
  if (!segredo) return falha("Entrada indisponível: falta o segredo do app no Secrets Store.", 503);

  const t = await fetch(`${env.FOUNDER_OIDC_EMISSOR}/token`, {
    method: "POST",
    headers: {
      Authorization: "Basic " + btoa(`${encodeURIComponent(env.FOUNDER_OIDC_CLIENT_ID)}:${encodeURIComponent(segredo)}`),
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: `${url.origin}${RETORNO}` }),
  });
  const tj = (await t.json().catch(() => ({}))) as { id_token?: string; error?: string; error_description?: string };
  if (!t.ok || !tj.id_token) {
    console.error("uae_founder_token", JSON.stringify({ status: t.status, erro: tj.error, descricao: tj.error_description }));
    return falha("Não consegui confirmar a entrada com o Access. Tente de novo.", 502);
  }

  const jwt = lerJwt(tj.id_token);
  if (!jwt) return falha("O Access devolveu um token que não consegui ler. Tente de novo.", 502);
  let assinado = false;
  try {
    assinado = (await assinaturaValida(jwt, await chavesPublicas(env))) || (await assinaturaValida(jwt, await chavesPublicas(env, true)));
  } catch (e) {
    console.error("uae_founder_jwks", String(e));
  }
  if (!assinado) return falha("Não consegui conferir o token do Access. Tente de novo.", 502);
  const motivo = claimsInvalidas(jwt.dados, {
    emissor: env.FOUNDER_OIDC_EMISSOR,
    clientId: env.FOUNDER_OIDC_CLIENT_ID,
    nonce: r.nonce,
    agoraS: Math.floor(Date.now() / 1000),
  });
  if (motivo) {
    console.error("uae_founder_claims", JSON.stringify({ motivo }));
    return falha("O token do Access não vale para esta entrada. Tente de novo.", 400);
  }

  const email = String(jwt.dados.email ?? "").trim().toLowerCase();
  const sub = String(jwt.dados.sub ?? "");
  if (!email || !emailsPermitidos(env).has(email)) {
    console.log("uae_founder_recusado");
    return falha("Esta conta não tem acesso ao exemplo.dev.", 403);
  }

  const token = gerarToken();
  const agora = Date.now();
  await env.DB.prepare(
    "INSERT INTO founder_sessoes (hash, email, sub, criado_em, expira_em, visto_em, ip, agente) VALUES (?1, ?2, ?3, ?4, ?5, ?4, ?6, ?7)",
  )
    .bind(
      await hashToken(token),
      email,
      sub,
      agora,
      agora + FOUNDER_SESSAO_MS,
      request.headers.get("CF-Connecting-IP") ?? "",
      (request.headers.get("User-Agent") ?? "").slice(0, 300),
    )
    .run();
  console.log("uae_founder_entrou");
  const destino = destinoSeguro(r.voltar, env.FOUNDER_COOKIE_DOMINIO) ?? "/";
  return redirect(destino, [cookieDominio(COOKIE_FOUNDER, token, Math.floor(FOUNDER_SESSAO_MS / 1000), env.FOUNDER_COOKIE_DOMINIO), sairEstado]);
}

async function sair(env: Env, request: Request): Promise<Response> {
  const token = lerCookie(request.headers.get("Cookie"), COOKIE_FOUNDER);
  if (token) await env.DB.prepare("UPDATE founder_sessoes SET encerrada = 1 WHERE hash = ?1").bind(await hashToken(token)).run();
  // Quem sai de uma página de subdomínio (ex.: wls.exemplo.dev) volta para a entrada dela.
  const fd = await request.formData().catch(() => null);
  const voltar = destinoSeguro(fd?.get("voltar"), env.FOUNDER_COOKIE_DOMINIO);
  return redirect(voltar ?? PATH_ENTRAR, [apagarDominio(COOKIE_FOUNDER, env.FOUNDER_COOKIE_DOMINIO)]);
}

/** Pedidos que chegam em exemplo.dev (domínio próprio do UAE). */
export async function fetchFounder(env: Env, request: Request, url: URL, limiteOk: () => Promise<boolean>): Promise<Response> {
  const { pathname } = url;
  if (pathname === "/" && request.method === "GET") {
    const s = await sessaoFounderValida(env, request.headers.get("Cookie"));
    return s ? paginaFounderConectado({ email: s.email }) : redirect(PATH_ENTRAR);
  }
  if (pathname === PATH_ENTRAR && request.method === "GET") {
    const voltar = destinoSeguro(url.searchParams.get("voltar"), env.FOUNDER_COOKIE_DOMINIO);
    if (await sessaoFounderValida(env, request.headers.get("Cookie"))) return redirect(voltar ?? "/");
    return paginaFounder({ voltar: voltar ?? undefined });
  }
  if (pathname === "/entrar/access" && request.method === "POST") {
    if (!(await limiteOk())) return paginaFounder({ erro: "Muitas tentativas. Espere um minuto e tente de novo.", status: 429 });
    return comecar(env, request, url);
  }
  if (pathname === RETORNO && request.method === "GET") {
    if (!(await limiteOk())) return paginaFounder({ erro: "Muitas tentativas. Espere um minuto e tente de novo.", status: 429 });
    return retorno(env, request, url);
  }
  if (pathname === "/sair" && request.method === "POST") return sair(env, request);
  return new Response("Não encontrado", { status: 404 });
}
