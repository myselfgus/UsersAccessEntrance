// Secrets do UAE (wrangler secret put), fora do wrangler.jsonc.
declare namespace Cloudflare {
  interface Env {
    /** Segredo do OAuth client "Página do médico" (Manage Account → OAuth clients). */
    MEDICO_OAUTH_SECRET?: string;
    /** Segredo do OAuth client do Ambiance (Manage Account → OAuth clients). */
    AMBIANCE_OAUTH_SECRET?: string;
  }
}
interface Env {
  MEDICO_OAUTH_SECRET?: string;
  AMBIANCE_OAUTH_SECRET?: string;
}
