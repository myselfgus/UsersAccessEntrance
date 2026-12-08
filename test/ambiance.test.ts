import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";

import { fetchAmbiance, fetchMedico, sessaoAmbianceValida, sessaoMedicoValida } from "../src/medico.ts";
import { hashToken } from "../src/util.ts";

/** D1 mínimo sobre node:sqlite, com as migrations de verdade. */
function bancoD1() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  const prepare = (sql: string) => {
    let args: unknown[] = [];
    const st = {
      bind(...a: unknown[]) {
        args = a;
        return st;
      },
      async first() {
        return (db.prepare(sql).get(...(args as never[])) as unknown) ?? null;
      },
      async run() {
        db.prepare(sql).run(...(args as never[]));
        return { meta: { changes: 1 } };
      },
    };
    return st;
  };
  return { db, prepare };
}

function criarEnv(extra: Record<string, unknown> = {}) {
  const banco = bancoD1();
  const env = {
    DB: { prepare: banco.prepare },
    DESTINO: "/area",
    HOST_MEDICO: "doctor.exemplo.com",
    MEDICO_OAUTH_CLIENT_ID: "client-medico",
    MEDICOS_EMAILS: "medico@x.com",
    HOST_AMBIANCE: "ambiance.exemplo.org",
    AMBIANCE_OAUTH_CLIENT_ID: "client-ambiance",
    AMBIANCE_EMAILS: "1@exemplo.org, Outro@exemplo.org",
    AMBIANCE_DESTINO: "/",
    ...extra,
  } as unknown as Env;
  return { env, banco };
}

const ctx = { waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined) } as unknown as ExecutionContext;
const sempreOk = async () => true;

function pedido(host: string, caminho: string, init: RequestInit = {}) {
  const url = new URL(`https://${host}${caminho}`);
  return { request: new Request(url, init), url };
}
const ambiance = (env: Env, caminho: string, init?: RequestInit) => {
  const { request, url } = pedido("ambiance.exemplo.org", caminho, init);
  return fetchAmbiance(env, ctx, request, url, sempreOk);
};
const medico = (env: Env, caminho: string, init?: RequestInit) => {
  const { request, url } = pedido("doctor.exemplo.com", caminho, init);
  return fetchMedico(env, ctx, request, url, sempreOk);
};

test("GET /entrar do Ambiance: página rubi com selo, marca e prévia", async () => {
  const { env } = criarEnv();
  const r = await ambiance(env, "/entrar");
  assert.equal(r.status, 200);
  const h = await r.text();
  assert.match(h, /data-tema="dr" data-accent="rubi"/);
  assert.match(h, /<title>Ambiance<\/title>/);
  assert.match(h, /uae-c-ic uae-c-ic-linha uae-c-ic-som/);
  assert.match(h, /uae-c-nome">Ambiance</);
  assert.match(h, /uae-c-selo">Documentação clínica</);
  assert.match(h, /Com a sua conta Cloudflare\./);
  assert.match(h, /action="\/entrar\/cloudflare"/);
  assert.match(h, /data-carregando="Abrindo o Cloudflare…"/);
  assert.match(h, /og:image" content="https:\/\/ambiance\.voither\.com\/previa\.png"/);
  assert.match(h, /data-accent="rubi"\] \{ --accent: oklch\(50% 0\.17 15\)/);
  assert.doesNotMatch(h, /uae-c-selo">Médico/);
});

test("a entrada do médico continua verde, com selo Médico", async () => {
  const { env } = criarEnv();
  const h = await (await medico(env, "/entrar")).text();
  assert.match(h, /data-accent="verde"/);
  assert.match(h, /uae-c-selo">Médico</);
});

test("POST /entrar/cloudflare sem secret ou sem client id → 503", async () => {
  const { env } = criarEnv();
  const r = await ambiance(env, "/entrar/cloudflare", { method: "POST" });
  assert.equal(r.status, 503);
  assert.match(await r.text(), /Entrada indisponível: falta configurar o acesso à Cloudflare\./);
  const sem = criarEnv({ AMBIANCE_OAUTH_SECRET: "s", AMBIANCE_OAUTH_CLIENT_ID: "" });
  assert.equal((await ambiance(sem.env, "/entrar/cloudflare", { method: "POST" })).status, 503);
});

test("POST /entrar/cloudflare configurado → 303 para a Cloudflare com PKCE e cookie de state próprio", async () => {
  const { env, banco } = criarEnv({ AMBIANCE_OAUTH_SECRET: "segredo" });
  const r = await ambiance(env, "/entrar/cloudflare", { method: "POST" });
  assert.equal(r.status, 303);
  const loc = new URL(r.headers.get("Location")!);
  assert.equal(loc.origin + loc.pathname, "https://dash.cloudflare.com/oauth2/auth");
  assert.equal(loc.searchParams.get("client_id"), "client-ambiance");
  assert.equal(loc.searchParams.get("redirect_uri"), "https://ambiance.exemplo.org/entrar/cloudflare/retorno");
  assert.equal(loc.searchParams.get("code_challenge_method"), "S256");
  assert.equal(loc.searchParams.get("scope"), "user-details.read");
  const c = r.headers.get("Set-Cookie")!;
  assert.match(c, /^uae_estado_ambiance=/);
  assert.equal(c.split(";")[0], `uae_estado_ambiance=${loc.searchParams.get("state")}`);
  const linha = banco.db.prepare("SELECT pagina FROM medico_estados").get() as { pagina: string };
  assert.equal(linha.pagina, "ambiance");
});

test("retorno da Cloudflare: abre a sessão uae_ambiance e vai para /; sessão não vale no médico (nem a do médico aqui)", async () => {
  const { env, banco } = criarEnv({ AMBIANCE_OAUTH_SECRET: "segredo", MEDICO_OAUTH_SECRET: "m" });
  const inicio = await ambiance(env, "/entrar/cloudflare", { method: "POST" });
  const estado = new URL(inicio.headers.get("Location")!).searchParams.get("state")!;

  const chamadas: string[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const u = String(entrada instanceof Request ? entrada.url : entrada);
    chamadas.push(u);
    if (u.endsWith("/oauth2/token")) {
      assert.equal((init!.headers as Record<string, string>).Authorization, "Basic " + btoa("client-ambiance:segredo"));
      const corpo = init!.body as URLSearchParams;
      assert.equal(corpo.get("redirect_uri"), "https://ambiance.exemplo.org/entrar/cloudflare/retorno");
      assert.ok(corpo.get("code_verifier"));
      return Response.json({ access_token: "tok-cf" });
    }
    if (u.endsWith("/client/v4/user")) return Response.json({ success: true, result: { id: "u1", email: "1@Voither.com" } });
    return new Response("{}");
  }) as typeof fetch;
  try {
    const r = await ambiance(env, `/entrar/cloudflare/retorno?code=abc&state=${estado}`, {
      headers: { Cookie: `uae_estado_ambiance=${estado}` },
    });
    assert.equal(r.status, 303);
    assert.equal(r.headers.get("Location"), "/");
    const cookies = r.headers.getSetCookie();
    const sessao = cookies.find((c) => c.startsWith("uae_ambiance="))!;
    assert.ok(sessao);
    assert.match(sessao, /HttpOnly/);
    assert.doesNotMatch(sessao, /Domain=/);
    assert.ok(chamadas.some((u) => u.endsWith("/oauth2/revoke")));
    const token = sessao.split(";")[0]!.split("=")[1]!;
    const linha = banco.db.prepare("SELECT hash, pagina, email FROM medico_sessoes").get() as { hash: string; pagina: string; email: string };
    assert.equal(linha.hash, await hashToken(token));
    assert.notEqual(linha.hash, token);
    assert.equal(linha.pagina, "ambiance");
    assert.equal(linha.email, "1@exemplo.org");

    // Com sessão, GET /entrar redireciona para "/"; o state foi consumido.
    const dentro = await ambiance(env, "/entrar", { headers: { Cookie: `uae_ambiance=${token}` } });
    assert.equal(dentro.headers.get("Location"), "/");
    assert.equal((banco.db.prepare("SELECT COUNT(*) AS n FROM medico_estados").get() as { n: number }).n, 0);

    // A sessão do Ambiance não vale como sessão do médico, mesmo com o cookie do médico forjado com o mesmo token.
    assert.equal((await sessaoAmbianceValida(env, `uae_ambiance=${token}`))?.email, "1@exemplo.org");
    assert.equal(await sessaoMedicoValida(env, `uae_medico=${token}`), null);

    // Sair encerra.
    const fora = await ambiance(env, "/sair", { method: "POST", headers: { Cookie: `uae_ambiance=${token}` } });
    assert.equal(fora.headers.get("Location"), "/entrar");
    assert.equal(await sessaoAmbianceValida(env, `uae_ambiance=${token}`), null);
  } finally {
    globalThis.fetch = original;
  }
});

test("conta fora de AMBIANCE_EMAILS é recusada com a mensagem do Ambiance", async () => {
  const { env, banco } = criarEnv({ AMBIANCE_OAUTH_SECRET: "segredo" });
  const inicio = await ambiance(env, "/entrar/cloudflare", { method: "POST" });
  const estado = new URL(inicio.headers.get("Location")!).searchParams.get("state")!;
  const original = globalThis.fetch;
  globalThis.fetch = (async (entrada: RequestInfo | URL) => {
    const u = String(entrada);
    if (u.endsWith("/oauth2/token")) return Response.json({ access_token: "t" });
    if (u.endsWith("/client/v4/user")) return Response.json({ success: true, result: { id: "u2", email: "intruso@x.com" } });
    return new Response("{}");
  }) as typeof fetch;
  try {
    const r = await ambiance(env, `/entrar/cloudflare/retorno?code=abc&state=${estado}`, { headers: { Cookie: `uae_estado_ambiance=${estado}` } });
    assert.equal(r.status, 403);
    assert.match(await r.text(), /Esta conta Cloudflare não tem acesso ao Ambiance\./);
    assert.equal((banco.db.prepare("SELECT COUNT(*) AS n FROM medico_sessoes").get() as { n: number }).n, 0);
  } finally {
    globalThis.fetch = original;
  }
});

test("state do médico não serve no retorno do Ambiance e sessão do médico não vale no Ambiance", async () => {
  const { env, banco } = criarEnv({ AMBIANCE_OAUTH_SECRET: "a", MEDICO_OAUTH_SECRET: "m" });
  const inicio = await medico(env, "/entrar/cloudflare", { method: "POST" });
  assert.match(inicio.headers.get("Set-Cookie")!, /^uae_estado=/);
  const estado = new URL(inicio.headers.get("Location")!).searchParams.get("state")!;
  const r = await ambiance(env, `/entrar/cloudflare/retorno?code=abc&state=${estado}`, {
    headers: { Cookie: `uae_estado_ambiance=${estado}` },
  });
  assert.equal(r.status, 400);
  assert.match(await r.text(), /não vale mais|venceu/);

  const token = "t".repeat(40);
  const agora = Date.now();
  banco.db
    .prepare("INSERT INTO medico_sessoes (hash, email, cf_user_id, criado_em, expira_em, visto_em, pagina) VALUES (?, ?, 'u', ?, ?, ?, 'medico')")
    .run(await hashToken(token), "1@exemplo.org", agora, agora + 1e6, agora);
  assert.equal((await sessaoMedicoValida({ ...env, MEDICOS_EMAILS: "1@exemplo.org" } as Env, `uae_medico=${token}`))?.email, "1@exemplo.org");
  assert.equal(await sessaoAmbianceValida(env, `uae_ambiance=${token}`), null);
  assert.equal(await sessaoAmbianceValida(env, `uae_medico=${token}`), null);
});
