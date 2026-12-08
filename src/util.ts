/**
 * Funções puras do UAE (sem binding): código de 6 dígitos, tokens, hashes, cookies, e-mail e HTML.
 * Usam só Web Crypto e TextEncoder, então rodam igual no Worker e nos testes (node --test).
 */

export const CODIGO_VALIDADE_MS = 10 * 60 * 1000;
export const CODIGO_TENTATIVAS = 5;
/** Códigos por e-mail por hora. */
export const CODIGOS_POR_HORA = 5;
export const SESSAO_DIAS = 30;
export const SESSAO_MS = SESSAO_DIAS * 24 * 60 * 60 * 1000;
export const ESCOLHA_MS = 10 * 60 * 1000;

export const COOKIE_SESSAO = "uae";
export const COOKIE_PENDENTE = "uae_pendente";
export const COOKIE_ESCOLHA = "uae_escolha";

/** Código de 6 dígitos, uniforme (descarta valores que dariam viés no módulo). */
export function gerarCodigo(): string {
  const limite = Math.floor(0x1_0000_0000 / 1_000_000) * 1_000_000;
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    const v = buf[0]!;
    if (v < limite) return String(v % 1_000_000).padStart(6, "0");
  }
}

function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Token aleatório de 32 bytes (sessão, escolha). */
export function gerarToken(): string {
  return b64url(crypto.getRandomValues(new Uint8Array(32)));
}

/** Identificador curto aleatório. */
export function gerarId(): string {
  return b64url(crypto.getRandomValues(new Uint8Array(12)));
}

export async function sha256(texto: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto)));
  return Array.from(d, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Hash do código: amarrado ao id do registro e ao e-mail. */
export function hashCodigo(id: string, email: string, codigo: string): Promise<string> {
  return sha256(`codigo:${id}:${email}:${codigo}`);
}

/** code_challenge do PKCE (S256): base64url do SHA-256 do verificador. */
export async function desafioPkce(verificador: string): Promise<string> {
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verificador))));
}

export function hashToken(token: string): Promise<string> {
  return sha256(`token:${token}`);
}

/** Comparação em tempo constante para textos do mesmo tamanho. */
export function igual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** E-mail como fica guardado: sem espaços e em minúsculas. Devolve null se não parece e-mail. */
export function normalizarEmail(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const e = v.trim().toLowerCase();
  if (e.length < 5 || e.length > 254) return null;
  if (!/^[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[^\s@<>()"',;:]{2,}$/.test(e)) return null;
  return e;
}

/** Só os dígitos do código digitado (aceita "123 456", "123-456"). */
export function limparCodigo(v: unknown): string {
  return typeof v === "string" ? v.replace(/\D+/g, "").slice(0, 6) : "";
}

export function lerCookie(cabecalho: string | null | undefined, nome: string): string | null {
  for (const parte of (cabecalho ?? "").split(/;\s*/)) {
    const i = parte.indexOf("=");
    if (i > 0 && parte.slice(0, i) === nome) {
      try {
        return decodeURIComponent(parte.slice(i + 1));
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function cookie(nome: string, valor: string, maxAgeS: number, path = "/"): string {
  return `${nome}=${encodeURIComponent(valor)}; Max-Age=${maxAgeS}; Path=${path}; HttpOnly; Secure; SameSite=Lax`;
}

export function apagar(nome: string, path = "/"): string {
  return `${nome}=; Max-Age=0; Path=${path}; HttpOnly; Secure; SameSite=Lax`;
}

/** E-mail mostrado na tela sem expor tudo: ma•••@gmail.com */
export function emailMascarado(email: string): string {
  const [u = "", d = ""] = email.split("@");
  const vis = u.length <= 2 ? u.slice(0, 1) : u.slice(0, 2);
  return `${vis}•••@${d}`;
}

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

// ── Entrada do founder (exemplo.dev): id_token do Access, endereço de volta e cookie do domínio ─────────────────

/** Bytes de um texto base64url (com ou sem padding). */
export function deB64url(s: string): Uint8Array {
  const b = s.replace(/-/g, "+").replace(/_/g, "/");
  const pad = b.length % 4 === 0 ? "" : "=".repeat(4 - (b.length % 4));
  const bin = atob(b + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export interface Jwt {
  cabecalho: Record<string, unknown>;
  dados: Record<string, unknown>;
  assinado: Uint8Array;
  assinatura: Uint8Array;
}

/** Separa um JWT em cabeçalho, dados e assinatura. null se não tiver o formato. */
export function lerJwt(token: string): Jwt | null {
  const partes = token.split(".");
  if (partes.length !== 3) return null;
  try {
    const dec = new TextDecoder();
    return {
      cabecalho: JSON.parse(dec.decode(deB64url(partes[0]!))) as Record<string, unknown>,
      dados: JSON.parse(dec.decode(deB64url(partes[1]!))) as Record<string, unknown>,
      assinado: new TextEncoder().encode(`${partes[0]}.${partes[1]}`),
      assinatura: deB64url(partes[2]!),
    };
  } catch {
    return null;
  }
}

/** Confere a assinatura RS256 de um JWT com as chaves públicas (JWKS) do emissor. */
export async function assinaturaValida(jwt: Jwt, chaves: JsonWebKey[]): Promise<boolean> {
  if (jwt.cabecalho.alg !== "RS256") return false;
  const kid = jwt.cabecalho.kid;
  const candidatas = chaves.filter((k) => k.kty === "RSA" && (!kid || (k as JsonWebKey & { kid?: string }).kid === kid));
  for (const jwk of candidatas) {
    try {
      const chave = await crypto.subtle.importKey(
        "jwk",
        { kty: "RSA", n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
        false,
        ["verify"],
      );
      if (await crypto.subtle.verify("RSASSA-PKCS1-v1_5", chave, jwt.assinatura, jwt.assinado)) return true;
    } catch {
      // chave que não importa: tenta a próxima
    }
  }
  return false;
}

/** Confere emissor, audiência, validade e nonce do id_token. Devolve o motivo da recusa ou null. */
export function claimsInvalidas(d: Record<string, unknown>, o: { emissor: string; clientId: string; nonce: string; agoraS: number }): string | null {
  if (d.iss !== o.emissor) return "emissor";
  const aud = Array.isArray(d.aud) ? (d.aud as unknown[]) : [d.aud];
  if (!aud.includes(o.clientId)) return "audiencia";
  if (typeof d.exp !== "number" || d.exp < o.agoraS - 60) return "vencido";
  if (typeof d.nbf === "number" && d.nbf > o.agoraS + 60) return "ainda nao vale";
  if (d.nonce !== o.nonce) return "nonce";
  return null;
}

/** Endereço de volta depois de entrar: só https, sem porta nem credenciais, no próprio domínio ou num subdomínio dele. */
export function destinoSeguro(v: unknown, dominio: string): string | null {
  if (typeof v !== "string" || !v || v.length > 2000) return null;
  let u: URL;
  try {
    u = new URL(v);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
  const h = u.hostname.toLowerCase();
  if (h !== dominio && !h.endsWith(`.${dominio}`)) return null;
  return u.toString();
}

/** Cookie válido no domínio e em todos os subdomínios dele. */
export function cookieDominio(nome: string, valor: string, maxAgeS: number, dominio: string): string {
  return `${nome}=${encodeURIComponent(valor)}; Max-Age=${maxAgeS}; Path=/; Domain=${dominio}; HttpOnly; Secure; SameSite=Lax`;
}

export function apagarDominio(nome: string, dominio: string): string {
  return `${nome}=; Max-Age=0; Path=/; Domain=${dominio}; HttpOnly; Secure; SameSite=Lax`;
}
