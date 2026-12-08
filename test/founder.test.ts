import { test } from "node:test";
import assert from "node:assert/strict";

import { apagarDominio, assinaturaValida, claimsInvalidas, cookieDominio, destinoSeguro, lerJwt } from "../src/util.ts";

function b64url(bytes: Uint8Array | string): string {
  const b = typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes;
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function chaveEJwt(dados: Record<string, unknown>, kid = "k1") {
  const par = (await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  const jwk = { ...((await crypto.subtle.exportKey("jwk", par.publicKey)) as JsonWebKey), kid };
  const cab = b64url(JSON.stringify({ alg: "RS256", kid, typ: "JWT" }));
  const corpo = b64url(JSON.stringify(dados));
  const ass = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", par.privateKey, new TextEncoder().encode(`${cab}.${corpo}`)));
  return { jwk, token: `${cab}.${corpo}.${b64url(ass)}` };
}

const EMISSOR = "https://voither.cloudflareaccess.com/cdn-cgi/access/sso/oidc/abc";

test("id_token assinado com a chave do emissor passa; alterado ou com outra chave não passa", async () => {
  const { jwk, token } = await chaveEJwt({ iss: EMISSOR, aud: "abc", exp: 2_000_000_000, nonce: "n1", email: "1@exemplo.org" });
  const jwt = lerJwt(token);
  assert.ok(jwt);
  assert.equal(jwt.dados.email, "1@exemplo.org");
  assert.equal(await assinaturaValida(jwt, [jwk]), true);

  const [c, , s] = token.split(".");
  const alterado = lerJwt(`${c}.${b64url(JSON.stringify({ iss: EMISSOR, aud: "abc", exp: 2_000_000_000, nonce: "n1", email: "outro@x.com" }))}.${s}`);
  assert.ok(alterado);
  assert.equal(await assinaturaValida(alterado, [jwk]), false);

  const outra = await chaveEJwt({ iss: EMISSOR }, "k1");
  assert.equal(await assinaturaValida(jwt, [outra.jwk]), false);
  assert.equal(await assinaturaValida(jwt, [{ ...jwk, kid: "k2" } as JsonWebKey]), false);
  assert.equal(lerJwt("nao.e.jwt"), null);
  assert.equal(lerJwt("so-uma-parte"), null);
});

test("claims: emissor, audiência, validade e nonce", () => {
  const ok = { iss: EMISSOR, aud: "abc", exp: 1000, nonce: "n1" };
  const o = { emissor: EMISSOR, clientId: "abc", nonce: "n1", agoraS: 990 };
  assert.equal(claimsInvalidas(ok, o), null);
  assert.equal(claimsInvalidas({ ...ok, aud: ["x", "abc"] }, o), null);
  assert.equal(claimsInvalidas({ ...ok, iss: "https://outro" }, o), "emissor");
  assert.equal(claimsInvalidas({ ...ok, aud: "x" }, o), "audiencia");
  assert.equal(claimsInvalidas({ ...ok, exp: 900 }, o), "vencido");
  assert.equal(claimsInvalidas({ ...ok, nbf: 2000 }, o), "ainda nao vale");
  assert.equal(claimsInvalidas({ ...ok, nonce: "n2" }, o), "nonce");
});

test("destino de volta só em https no domínio ou subdomínio", () => {
  assert.equal(destinoSeguro("https://wls.exemplo.dev/painel?x=1", "exemplo.dev"), "https://wls.exemplo.dev/painel?x=1");
  assert.equal(destinoSeguro("https://exemplo.dev/", "exemplo.dev"), "https://exemplo.dev/");
  assert.equal(destinoSeguro("http://wls.exemplo.dev/", "exemplo.dev"), null);
  assert.equal(destinoSeguro("https://exemplo.dev.evil.com/", "exemplo.dev"), null);
  assert.equal(destinoSeguro("https://evilexemplo.dev/", "exemplo.dev"), null);
  assert.equal(destinoSeguro("https://u:p@wls.exemplo.dev/", "exemplo.dev"), null);
  assert.equal(destinoSeguro("https://wls.exemplo.dev:8443/", "exemplo.dev"), null);
  assert.equal(destinoSeguro("/relativo", "exemplo.dev"), null);
  assert.equal(destinoSeguro(null, "exemplo.dev"), null);
});

test("cookie do domínio", () => {
  assert.equal(
    cookieDominio("uae_founder", "tok", 60, "exemplo.dev"),
    "uae_founder=tok; Max-Age=60; Path=/; Domain=exemplo.dev; HttpOnly; Secure; SameSite=Lax",
  );
  assert.match(apagarDominio("uae_founder", "exemplo.dev"), /^uae_founder=; Max-Age=0; Path=\/; Domain=myselfgus\.dev;/);
});
