import { test } from "node:test";
import assert from "node:assert/strict";

import {
  apagar,
  cookie,
  desafioPkce,
  emailMascarado,
  esc,
  gerarCodigo,
  gerarToken,
  hashCodigo,
  hashToken,
  igual,
  lerCookie,
  limparCodigo,
  normalizarEmail,
} from "../src/util.ts";

test("código tem sempre 6 dígitos", () => {
  for (let i = 0; i < 2000; i++) assert.match(gerarCodigo(), /^\d{6}$/);
});

test("tokens são diferentes e longos", () => {
  const a = gerarToken();
  const b = gerarToken();
  assert.notEqual(a, b);
  assert.ok(a.length >= 40);
  assert.match(a, /^[A-Za-z0-9_-]+$/);
});

test("hash do código depende do id, do e-mail e do código", async () => {
  const h = await hashCodigo("id1", "a@b.com", "123456");
  assert.equal(h, await hashCodigo("id1", "a@b.com", "123456"));
  assert.notEqual(h, await hashCodigo("id2", "a@b.com", "123456"));
  assert.notEqual(h, await hashCodigo("id1", "c@b.com", "123456"));
  assert.notEqual(h, await hashCodigo("id1", "a@b.com", "123457"));
  assert.notEqual(h, await hashToken("123456"));
});

test("igual compara textos", () => {
  assert.ok(igual("abc", "abc"));
  assert.ok(!igual("abc", "abd"));
  assert.ok(!igual("abc", "abcd"));
});

test("normalizarEmail", () => {
  assert.equal(normalizarEmail("  Maria.Silva@Gmail.com "), "maria.silva@gmail.com");
  assert.equal(normalizarEmail("sem-arroba.com"), null);
  assert.equal(normalizarEmail("a@b"), null);
  assert.equal(normalizarEmail("a b@c.com"), null);
  assert.equal(normalizarEmail(null), null);
});

test("limparCodigo aceita espaço e traço", () => {
  assert.equal(limparCodigo("123 456"), "123456");
  assert.equal(limparCodigo("123-456"), "123456");
  assert.equal(limparCodigo("12345678"), "123456");
  assert.equal(limparCodigo(undefined), "");
});

test("cookies", () => {
  const c = cookie("uae_pendente", "maria@gmail.com", 60, "/entrar");
  assert.match(c, /^uae_pendente=maria%40gmail\.com; Max-Age=60; Path=\/entrar; HttpOnly; Secure; SameSite=Lax$/);
  assert.equal(lerCookie("x=1; uae_pendente=maria%40gmail.com; uae=tok", "uae_pendente"), "maria@gmail.com");
  assert.equal(lerCookie("x=1; uae=tok", "uae"), "tok");
  assert.equal(lerCookie("uae_x=1", "uae"), null);
  assert.equal(lerCookie(null, "uae"), null);
  assert.match(apagar("uae"), /^uae=; Max-Age=0; Path=\/;/);
});

test("emailMascarado e esc", () => {
  assert.equal(emailMascarado("maria@gmail.com"), "ma•••@gmail.com");
  assert.equal(emailMascarado("a@b.com"), "a•••@b.com");
  assert.equal(esc(`<a href="x">'&`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;");
});

test("desafio PKCE S256 (exemplo da RFC 7636)", async () => {
  assert.equal(await desafioPkce("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"), "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
});
