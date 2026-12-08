/**
 * Páginas da entrada (paciente, médico e founder), todas com a mesma disposição: cabeçalho de vidro com a marca, cartão
 * no centro da tela com o texto centralizado, botões com estado de cursor, toque, foco e carregando, sobre a superfície
 * de login do SettlerUI (fg-auth-page: fundo com véu e grão).
 *
 * Dois temas:
 * - "dr" (paciente e médico, exemplo.com): monocromático em zinco, igual às outras páginas (superficie.css), com o
 *   fundo também em zinco, sem cor.
 * - "founder" (exemplo.dev): paleta do SettlerUI (tinta 258, fundo com a aurora fria) e acento índigo.
 * Entrada do Ambiance (ambiance.exemplo.org): mesma página do médico com acento rubi, marca "Ambiance" e ícone de barras de som e linhas de texto.
 * Acento sobre o tema dr: índigo na entrada do paciente; esmeralda (oklch 50% 0.113 162, a cor da página do médico)
 * na entrada do médico. Mesma hierarquia nos dois: botão, selo, ícone e foco.
 * Fontes e papéis tipográficos iguais aos das outras páginas (fontes.css e tipografia.css, copiados do dr-clientes).
 * Nas páginas com campo (e-mail, código), no celular o cartão fica no alto da tela para o teclado não cobrir o botão.
 */
import { esc } from "./util";
import FONTES from "./fontes.css";
import TIPO from "./tipografia.css";
import SUPERFICIE from "./superficie.css";

export const SETTLER_V = "00533fae";

const WHATSAPP_LINK = "https://wa.me/5511987065632";

const CSS_CARTAO = `
body.uae-c { display: flex; flex-direction: column; place-items: stretch; min-height: var(--altura, 100dvh); margin: 0; padding: 0; overflow-x: hidden; overflow-y: auto; color: var(--foreground); font-family: var(--font-body); font-weight: 400; font-size: 14px; -webkit-font-smoothing: antialiased; }
.uae-c-topo { position: relative; z-index: 5; padding-top: env(safe-area-inset-top); background: rgb(255 255 255 / 0.5); -webkit-backdrop-filter: blur(12px) saturate(1.4); backdrop-filter: blur(12px) saturate(1.4); box-shadow: inset 0 -1px 0 rgb(255 255 255 / 0.7), 0 0.5px 0 rgb(17 17 27 / 0.10); }
.uae-c-topo-in { max-width: 420px; margin: 0 auto; padding: 0 22px; height: 64px; display: flex; align-items: center; gap: 12px; box-sizing: border-box; }
.uae-c-ic { flex: none; width: 36px; height: 36px; border-radius: 999px; display: inline-flex; align-items: center; justify-content: center; background: rgb(255 255 255 / 0.85); color: var(--accent); box-shadow: var(--rim), var(--rim-out), 0 1px 2px rgb(17 17 27 / 0.08); }
.uae-c-ic svg { width: 16px; height: 16px; }
/* Entradas do médico e do paciente (30/11/2026): o mesmo topo das páginas, no centro e maior — bastão ou pessoa sem círculo,
   nome na marca do site (Lexend Marca: nome 200, "Dr." 150 em cinza), sem a linha de baixo. O traço fica fino no tamanho maior (cerca de 1,5 px na tela). */
.uae-c-topo-in.uae-c-centro { justify-content: center; }
.uae-c-ic.uae-c-ic-linha { width: auto; height: auto; border-radius: 0; background: none; box-shadow: none; }
.uae-c-ic.uae-c-ic-linha svg { width: 9.5px; height: 27px; stroke-width: 1.1; }
.uae-c-ic.uae-c-ic-pessoa svg { width: 18.4px; height: 23px; stroke-width: 1.1; }
.uae-c-ic.uae-c-ic-linha.uae-c-ic-som svg { width: 30px; height: 20.5px; stroke-width: 1.1; }
.uae-c-marca.uae-c-nome { font-family: "Lexend Marca", "Lexend", ui-sans-serif, system-ui, sans-serif; font-weight: 200; font-size: 22px; letter-spacing: -0.065em; line-height: 1; color: #0a0a0a; -webkit-font-smoothing: antialiased; }
.uae-c-nome > span:first-child { font-weight: 150; color: #52525b; }
@media (min-width: 768px) { .uae-c-ic.uae-c-ic-linha.uae-c-ic-som svg { width: 35px; height: 24px; stroke-width: 0.95; } .uae-c-ic.uae-c-ic-linha svg { width: 11px; height: 31.5px; stroke-width: 0.95; } .uae-c-ic.uae-c-ic-pessoa svg { width: 21.5px; height: 27px; stroke-width: 1; } .uae-c-marca.uae-c-nome { font-size: 26px; } }
/* Título do cartão (Entrar, Seu código…) na mesma Lexend fina do nome no topo */
[data-tema="dr"] .uae-c-titulo { font-family: "Lexend Marca", "Lexend", ui-sans-serif, system-ui, sans-serif; font-weight: 200; font-size: 40px; letter-spacing: -0.065em; color: #0a0a0a; -webkit-font-smoothing: antialiased; }
.uae-c-topo-txt { display: grid; gap: 6px; min-width: 0; line-height: 1; }
html:not([data-icones="solar"]) .ic-so, html[data-icones="solar"] .ic-nu { display: none; }
.bt-icones { position: fixed; z-index: 6; right: 14px; bottom: calc(14px + env(safe-area-inset-bottom)); width: 32px; height: 32px; padding: 0; border: 0; border-radius: 999px; display: inline-flex; align-items: center; justify-content: center; background: rgb(255 255 255 / 0.6); color: rgb(17 17 27 / 0.45); box-shadow: var(--rim), 0 0.5px 0 rgb(17 17 27 / 0.08); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); cursor: pointer; transition: color .15s, background .15s; }
.bt-icones:hover { color: rgb(17 17 27 / 0.8); background: rgb(255 255 255 / 0.85); }
.bt-icones:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.bt-icones svg { width: 16px; height: 16px; }
.uae-c-marca { font-family: var(--font-display); font-weight: 200; font-size: clamp(15px, 4.6vw, 20px); letter-spacing: -0.065em; line-height: 1.1; white-space: nowrap; color: var(--foreground); }
.uae-c-rot { font-family: "Lexend", ui-sans-serif, system-ui, sans-serif; font-weight: 500; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted-foreground); }
/* Cartão no centro da tela nos dois eixos: o espaço de baixo soma a altura do cabeçalho (64 px e a área segura do topo),
   e o rodapé fica fora do fluxo. Com teclado aberto, a altura vem da parte visível da tela (--altura, script no fim). */
.uae-c-corpo { flex: 1; display: grid; place-items: center; padding: 24px 20px calc(88px + env(safe-area-inset-top)); box-sizing: border-box; }
.uae-c-card { width: min(380px, 100%); box-sizing: border-box; display: grid; justify-items: center; gap: 14px; padding: 34px 26px 26px; border-radius: var(--radius-3xl, 28px); text-align: center; background: rgb(255 255 255 / 0.72); -webkit-backdrop-filter: blur(18px) saturate(1.5); backdrop-filter: blur(18px) saturate(1.5); box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.82), inset 0 1px 0 #fff, 0 0 0 0.5px rgb(17 17 27 / 0.10), var(--shadow-overlay); animation: uae-c-entra 420ms cubic-bezier(0.2, 0.8, 0.2, 1) both; }
.uae-c-selo { display: inline-flex; align-items: center; padding: 5px 11px; border-radius: var(--radius-pill); background: var(--accent-soft); color: var(--accent); font-family: "Lexend", ui-sans-serif, system-ui, sans-serif; font-weight: 500; font-size: 10.5px; letter-spacing: 0.1em; text-transform: uppercase; line-height: 1; }
.uae-c-titulo { margin: 0; font-family: var(--font-serif); font-weight: 300; font-size: 40px; letter-spacing: -0.04em; line-height: 1; color: var(--foreground); }
.uae-c-sub { max-width: 30ch; margin: -4px 0 4px; color: #71717a; font-size: 13px; font-weight: 300; line-height: 1.55; letter-spacing: 0.005em; text-wrap: balance; }
.uae-c-form { width: 100%; display: grid; gap: 12px; margin: 4px 0 0; text-align: left; }
.uae-c-campo { display: grid; gap: 6px; }
.uae-c-campo label { padding-left: 4px; font-family: "Lexend", ui-sans-serif, system-ui, sans-serif; font-weight: 500; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted-foreground); }
.uae-c-inp { box-sizing: border-box; width: 100%; height: 48px; border: 0; border-radius: var(--radius-md, 12px); padding: 0 14px; background: var(--notch-fill); box-shadow: var(--notch); color: var(--foreground); font-family: var(--font-body); font-size: 16px; outline: none; transition: background-color 150ms ease, box-shadow 150ms ease; }
.uae-c-inp:hover { background: var(--notch-fill-hover); }
.uae-c-inp:focus { background: #fff; box-shadow: var(--notch), 0 0 0 2px #fff, 0 0 0 4px var(--ring); }
.uae-c-inp[aria-invalid="true"] { box-shadow: inset 0 0 0 1.5px var(--destructive), var(--notch-lip); }
.uae-c-inp[aria-invalid="true"]:focus { box-shadow: inset 0 0 0 1.5px var(--destructive), 0 0 0 2px #fff, 0 0 0 4px color-mix(in oklab, var(--destructive) 45%, transparent); }
.uae-c-inp.codigo { text-align: center; font-family: "Familjen Grotesk", ui-sans-serif, system-ui, sans-serif; font-size: 22px; letter-spacing: 0.45em; padding-left: calc(14px + 0.45em); }
.uae-c-btn { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 10px; width: 100%; min-height: 48px; padding: 0 20px; border: 0; border-radius: var(--radius-pill); cursor: pointer; font-family: var(--font-emphasis); font-size: 13px; font-weight: 500; letter-spacing: 0.01em; -webkit-tap-highlight-color: transparent; transition: background-color 150ms ease, box-shadow 150ms ease, transform 150ms ease, color 150ms ease; }
.uae-c-btn.pri { background: var(--primary); color: #fff; box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.10), inset 0 1px 0 rgb(255 255 255 / 0.22), 0 0 0 0.5px rgb(0 0 0 / 0.5), 0 1px 2px rgb(17 17 27 / 0.18); }
.uae-c-btn.pri:hover { background: var(--primary-hover); transform: translateY(-1px); box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.12), inset 0 1px 0 rgb(255 255 255 / 0.26), 0 0 0 0.5px rgb(0 0 0 / 0.5), 0 2px 4px rgb(17 17 27 / 0.16), 0 8px 18px -8px rgb(17 17 27 / 0.35); }
.uae-c-btn.pri:active { background: var(--primary-press, color-mix(in oklab, var(--primary) 86%, black)); transform: translateY(0); box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.38), 0 0 0 0.5px rgb(0 0 0 / 0.5); }
.uae-c-btn.sec { background: var(--notch-fill); color: var(--foreground); box-shadow: var(--notch); }
.uae-c-btn.sec:hover { background: var(--notch-fill-hover); box-shadow: var(--notch-hover); }
.uae-c-btn.sec:active { box-shadow: var(--notch-press); }
.uae-c-btn:focus-visible { outline: none; box-shadow: 0 0 0 2px #fff, 0 0 0 4px var(--ring); }
.uae-c-btn .seta { width: 16px; height: 16px; flex: none; transition: transform 180ms ease; }
.uae-c-btn:hover .seta { transform: translateX(3px); }
.uae-c-btn .gira { display: none; width: 16px; height: 16px; flex: none; box-sizing: border-box; border-radius: 999px; border: 2px solid color-mix(in oklab, currentColor 30%, transparent); border-top-color: currentColor; animation: uae-c-gira 0.7s linear infinite; }
.uae-c-btn[aria-busy="true"] { cursor: progress; pointer-events: none; transform: none; }
.uae-c-btn.pri[aria-busy="true"] { background: var(--primary-hover); }
.uae-c-btn.sec[aria-busy="true"] { background: var(--notch-fill-hover); }
.uae-c-btn[aria-busy="true"] .gira { display: inline-block; }
.uae-c-btn[aria-busy="true"] .seta { display: none; }
.uae-c-links { display: flex; flex-wrap: wrap; justify-content: center; gap: 2px 18px; }
.uae-c-links form { margin: 0; }
.uae-c-link { background: none; border: 0; padding: 6px 2px; color: var(--muted-foreground); font-family: var(--font-emphasis); font-size: 12px; text-decoration: underline; text-decoration-color: color-mix(in oklab, currentColor 40%, transparent); text-underline-offset: 3px; cursor: pointer; transition: color 150ms ease, opacity 150ms ease; }
.uae-c-link:hover { color: var(--foreground); text-decoration-color: currentColor; }
.uae-c-link:focus-visible { outline: none; border-radius: 6px; box-shadow: 0 0 0 2px #fff, 0 0 0 4px var(--ring); }
.uae-c-link[aria-busy="true"] { cursor: progress; pointer-events: none; opacity: 0.6; }
.uae-c-escolhas { width: 100%; display: grid; gap: 10px; }
.uae-c-escolhas form { margin: 0; }
.uae-c-erro { width: 100%; box-sizing: border-box; margin: 0; padding: 10px 14px; border-radius: var(--radius-md, 12px); background: color-mix(in oklab, var(--destructive) 7%, white); box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--destructive) 24%, transparent); color: var(--destructive); font-size: 13px; line-height: 1.45; text-align: center; animation: uae-c-aviso 260ms ease both; }
.uae-c-quem { display: inline-flex; align-items: center; gap: 8px; max-width: 100%; box-sizing: border-box; padding: 9px 14px; border-radius: var(--radius-pill); background: var(--notch-fill); box-shadow: var(--notch); font-size: 13px; color: var(--foreground); overflow-wrap: anywhere; }
.uae-c-quem .ponto { flex: none; width: 8px; height: 8px; border-radius: 999px; background: var(--fg-success); box-shadow: 0 0 0 3px color-mix(in oklab, var(--fg-success) 20%, transparent); }
.uae-c-pe { position: absolute; left: 0; right: 0; bottom: 0; z-index: 2; padding: 14px 14px calc(14px + env(safe-area-inset-bottom)); text-align: center; font-family: var(--font-emphasis); font-size: 12px; color: var(--muted-foreground); }
.uae-c-pe a { color: inherit; text-underline-offset: 3px; transition: color 150ms ease; }
.uae-c-pe a:hover { color: var(--foreground); }
@keyframes uae-c-entra { from { opacity: 0; transform: translateY(10px) scale(0.985); } to { opacity: 1; transform: none; } }
@keyframes uae-c-aviso { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
@keyframes uae-c-gira { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .uae-c-card, .uae-c-erro { animation: none; } .uae-c-btn, .uae-c-btn .seta { transition: none; } .uae-c-btn.pri:hover, .uae-c-btn:hover .seta { transform: none; } }

/* Tema dr (paciente e médico): zinco, como superficie.css, sobre fundo branco puro (sem véu nem grão) */
:root:root[data-tema="dr"] {
  --primary: var(--zinco-800); --primary-hover: var(--zinco-700); --primary-press: var(--zinco-900);
  --accent: var(--zinco-800); --accent-soft: var(--zinco-100); --ring: var(--zinco-400);
}
/* Paciente: o índigo da entrada do founder (data-accent="indigo") no botão, selo, ícone e foco, sobre o mesmo fundo branco */
:root:root[data-tema="dr"][data-accent="indigo"] {
  --accent: oklch(50% 0.17 268); --primary: var(--accent);
  --primary-hover: color-mix(in oklab, var(--accent) 86%, black); --primary-press: color-mix(in oklab, var(--accent) 74%, black);
  --accent-soft: color-mix(in oklab, var(--accent) 10%, white); --ring: var(--accent);
}
/* Ambiance: rubi (oklch 50% 0.17 15) */
:root:root[data-tema="dr"][data-accent="rubi"] { --accent: oklch(50% 0.17 15); --primary: var(--accent); --primary-hover: color-mix(in oklab, var(--accent) 86%, black); --primary-press: color-mix(in oklab, var(--accent) 74%, black); --accent-soft: color-mix(in oklab, var(--accent) 10%, white); --ring: var(--accent); }
/* Médico: esmeralda da página do médico (oklch 50% 0.113 162), contraparte do índigo do paciente */
:root:root[data-tema="dr"][data-accent="verde"] {
  --accent: oklch(50% 0.113 162); --primary: var(--accent);
  --primary-hover: color-mix(in oklab, var(--accent) 86%, black); --primary-press: color-mix(in oklab, var(--accent) 74%, black);
  --accent-soft: color-mix(in oklab, var(--accent) 10%, white); --ring: var(--accent);
}
[data-tema="dr"] body.uae-c { background: #fff; background-image: none; }
[data-tema="dr"] body.uae-c::before, [data-tema="dr"] body.uae-c::after { display: none; }
[data-tema="dr"] .uae-c-topo { background: rgb(255 255 255 / 0.85); }
[data-tema="dr"] .uae-c-card { background: #fff; -webkit-backdrop-filter: none; backdrop-filter: none; }
/* Vinheta (entradas do médico e do paciente), em código: o próprio cartão sobe de baixo e pousa no centro, o botão aparece e um brilho
   passa por ele, e o texto (e o campo, se houver) entra por último. Só enquanto <html> tem "vinheta-tocando". */
.uae-c-corpo.vinheta .uae-c-card { animation: none; }
.vinheta-tocando body.uae-c { overflow: hidden; }
.vinheta-tocando .uae-c-corpo.vinheta .uae-c-card { animation: uae-v-sobe 1600ms cubic-bezier(0.16, 1, 0.3, 1) 300ms both; }
.vinheta-tocando .uae-c-corpo.vinheta .uae-c-card > :not(form),
.vinheta-tocando .uae-c-corpo.vinheta .uae-c-card form > :not(.uae-c-btn) { animation: uae-v-texto 600ms ease 2300ms both; }
.vinheta-tocando .uae-c-corpo.vinheta .uae-c-card .uae-c-btn { animation: uae-v-botao 500ms cubic-bezier(0.2, 0.8, 0.2, 1) 1950ms both; }
.vinheta-tocando .uae-c-corpo.vinheta .uae-c-card .uae-c-btn::after { content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; background: linear-gradient(105deg, transparent 38%, rgb(255 255 255 / 0.38) 50%, transparent 62%) no-repeat; background-size: 260% 100%; animation: uae-v-brilho 800ms ease-in-out 2500ms both; }
@keyframes uae-v-sobe { 0% { opacity: 0; transform: translateY(min(52vh, 420px)); } 30% { opacity: 1; } 100% { opacity: 1; transform: none; } }
@keyframes uae-v-texto { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
@keyframes uae-v-botao { from { opacity: 0; transform: scale(0.96); } to { opacity: 1; transform: none; } }
@keyframes uae-v-brilho { from { background-position: 120% 0; } to { background-position: -20% 0; } }
/* Tema founder (exemplo.dev): paleta do SettlerUI com acento índigo (data-accent) e nome em Familjen Grotesk */
[data-tema="founder"] .uae-c-marca { font-family: "Familjen Grotesk", ui-sans-serif, system-ui, sans-serif; font-weight: 600; }
`;

function cabeca(comSuperficie: boolean): string {
  return `<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content" />
<meta name="robots" content="noindex" />
<meta name="color-scheme" content="light" />
<link rel="stylesheet" href="/entrar/settlerui.css?v=${SETTLER_V}" />
<style>
${FONTES}
${TIPO}
${comSuperficie ? SUPERFICIE : ""}
${CSS_CARTAO}
</style>`;
}
const CABECA_DR = cabeca(true);
const CABECA_FOUNDER = cabeca(false);

/** Botão em carregamento ao enviar (e de volta ao normal se o navegador voltar para a página pelo histórico). */
const SCRIPT = `<script>
for (const f of document.querySelectorAll("form[data-carrega]")) {
  f.addEventListener("submit", (e) => {
    const b = e.submitter || f.querySelector("[type=submit]");
    if (!b) return;
    if (b.getAttribute("aria-busy") === "true") { e.preventDefault(); return; }
    const t = b.querySelector(".txt") || b;
    b.dataset.texto = t.textContent;
    b.setAttribute("aria-busy", "true");
    if (b.dataset.carregando) t.textContent = b.dataset.carregando;
  });
}
if (window.visualViewport) {
  const vv = window.visualViewport;
  const altura = () => document.body.style.setProperty("--altura", Math.round(vv.height) + "px");
  vv.addEventListener("resize", altura);
  altura();
}
addEventListener("pageshow", (e) => {
  if (!e.persisted) return;
  for (const b of document.querySelectorAll('[aria-busy="true"]')) {
    b.removeAttribute("aria-busy");
    const t = b.querySelector(".txt") || b;
    if (b.dataset.texto) t.textContent = b.dataset.texto;
  }
});
</script>`;

/** Vinheta (médico e e-mail do paciente): toca toda vez que a página abre; não toca com "reduzir movimento" nem quando a página volta com erro.
 *  No cabeçalho, antes de desenhar a página, decide se vai tocar. */
const VINHETA_CABECA = `<script>try{if(!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("vinheta-tocando")}catch(e){}</script>`;
/** Termina a vinheta: quando a animação acaba, tira a classe (o botão volta a ter os estados normais). */
const VINHETA_SCRIPT = `<script>
(() => {
  const raiz = document.documentElement;
  if (!raiz.classList.contains("vinheta-tocando")) return;
  setTimeout(() => raiz.classList.remove("vinheta-tocando"), 3500);
})();
</script>`;

/** nucleo:password-2 · solar:key — os dois conjuntos das páginas no mesmo <svg> (Nucleo UI Essential Fill 18, nucleoapp.com,
 * licença nucleoapp.com/license; Solar Bold, 480 Design, CC BY 4.0); o CSS mostra um conforme <html data-icones>. */
const ICONE_ENTRAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><g class="ic-nu" transform="scale(1.33333)"><path d="M15.25,3c-.414,0-.75,.336-.75,.75V14.25c0,.414,.336,.75,.75,.75s.75-.336,.75-.75V3.75c0-.414-.336-.75-.75-.75Z" fill="currentColor"/><path d="M6.01,7.483l-1.01,.328v-1.062c0-.414-.336-.75-.75-.75s-.75,.336-.75,.75v1.062l-1.01-.328c-.394-.126-.816,.087-.944,.481s.087,.817,.481,.945l1.009,.328-.624,.858c-.244,.335-.17,.804,.166,1.048,.133,.097,.287,.143,.439,.143,.232,0,.461-.107,.607-.309l.624-.859,.624,.859c.146,.202,.375,.309,.607,.309,.152,0,.307-.046,.439-.143,.336-.244,.41-.712,.166-1.048l-.624-.858,1.009-.328c.395-.128,.609-.551,.481-.945-.127-.394-.545-.61-.944-.481Z" fill="currentColor"/><path d="M12.26,7.483l-1.01,.328v-1.062c0-.414-.336-.75-.75-.75s-.75,.336-.75,.75v1.062l-1.01-.328c-.392-.126-.816,.087-.944,.481s.087,.817,.481,.945l1.009,.328-.624,.858c-.244,.335-.17,.804,.166,1.048,.133,.097,.287,.143,.439,.143,.232,0,.461-.107,.607-.309l.624-.859,.624,.859c.146,.202,.375,.309,.607,.309,.152,0,.307-.046,.439-.143,.336-.244,.41-.712,.166-1.048l-.624-.858,1.009-.328c.395-.128,.609-.551,.481-.945-.127-.394-.547-.61-.944-.481Z" fill="currentColor"/></g><g class="ic-so"><path fill="currentColor" fill-rule="evenodd" d="M22 8.29344C22 11.7692 19.1708 14.5869 15.6807 14.5869C15.0439 14.5869 13.5939 14.4405 12.8885 13.8551L12.0067 14.7333C11.4883 15.2496 11.6283 15.4016 11.8589 15.652C11.9551 15.7565 12.0672 15.8781 12.1537 16.0505C12.1537 16.0505 12.8885 17.075 12.1537 18.0995C11.7128 18.6849 10.4783 19.5045 9.06754 18.0995L8.77362 18.3922C8.77362 18.3922 9.65538 19.4167 8.92058 20.4412C8.4797 21.0267 7.30403 21.6121 6.27531 20.5876L5.2466 21.6121C4.54119 22.3146 3.67905 21.9048 3.33616 21.6121L2.45441 20.7339C1.63143 19.9143 2.1115 19.0264 2.45441 18.6849L10.0963 11.0743C10.0963 11.0743 9.3615 9.90338 9.3615 8.29344C9.3615 4.81767 12.1907 2 15.6807 2C19.1708 2 22 4.81767 22 8.29344ZM15.681 10.4889C16.8984 10.4889 17.8853 9.50601 17.8853 8.29353C17.8853 7.08105 16.8984 6.09814 15.681 6.09814C14.4635 6.09814 13.4766 7.08105 13.4766 8.29353C13.4766 9.50601 14.4635 10.4889 15.681 10.4889Z" clip-rule="evenodd"/></g></svg>';
/** nucleo:gear-2 · solar:settings — o botão que troca os ícones (canto de baixo à direita de todas as páginas). */
const ICONE_CONFIG = '<svg viewBox="0 0 24 24" aria-hidden="true"><g class="ic-nu" transform="scale(1.33333)"><path d="M14.5,8.25h-5.067L6.899,3.862c-.207-.359-.667-.481-1.024-.274-.359,.207-.481,.666-.274,1.024l2.534,4.388-2.534,4.389c-.207,.359-.084,.817,.274,1.024,.118,.068,.247,.101,.375,.101,.259,0,.511-.134,.65-.375l2.534-4.389h5.067c.414,0,.75-.336,.75-.75s-.336-.75-.75-.75Z" fill="currentColor"/><path d="M16.25,8.25h-1.049c-.072-.597-.225-1.169-.453-1.702l.906-.523c.359-.207,.481-.666,.274-1.024-.207-.359-.666-.481-1.024-.274l-.913,.527c-.354-.471-.773-.889-1.243-1.243l.527-.914c.207-.359,.084-.817-.274-1.024-.358-.208-.817-.085-1.024,.274l-.523,.906c-.533-.229-1.105-.381-1.702-.453V1.75c0-.414-.336-.75-.75-.75s-.75,.336-.75,.75v1.049c-.597,.072-1.169,.225-1.702,.453l-.523-.906c-.208-.359-.667-.482-1.024-.274-.359,.207-.481,.666-.274,1.024l.527,.914c-.471,.354-.889,.772-1.243,1.243l-.913-.527c-.357-.207-.817-.085-1.024,.274-.207,.359-.084,.817,.274,1.024l.906,.523c-.228,.533-.381,1.105-.453,1.702H1.75c-.414,0-.75,.336-.75,.75s.336,.75,.75,.75h1.049c.072,.597,.225,1.169,.453,1.702l-.906,.523c-.359,.207-.481,.666-.274,1.024,.139,.241,.391,.375,.65,.375,.127,0,.256-.032,.375-.101l.913-.527c.354,.471,.773,.889,1.243,1.243l-.527,.914c-.207,.359-.084,.817,.274,1.024,.118,.068,.247,.101,.375,.101,.259,0,.511-.134,.65-.375l.523-.906c.533,.229,1.105,.381,1.702,.453v1.049c0,.414,.336,.75,.75,.75s.75-.336,.75-.75v-1.049c.597-.072,1.169-.225,1.702-.453l.523,.906c.139,.241,.391,.375,.65,.375,.127,0,.256-.032,.375-.101,.359-.207,.481-.666,.274-1.024l-.527-.914c.471-.354,.889-.772,1.243-1.243l.913,.527c.118,.068,.247,.101,.375,.101,.259,0,.511-.134,.65-.375,.207-.359,.084-.817-.274-1.024l-.906-.523c.228-.533,.381-1.105,.453-1.702h1.049c.414,0,.75-.336,.75-.75s-.336-.75-.75-.75Zm-7.25,5.5c-2.619,0-4.75-2.131-4.75-4.75s2.131-4.75,4.75-4.75,4.75,2.131,4.75,4.75-2.131,4.75-4.75,4.75Z" fill="currentColor"/></g><g class="ic-so"><path fill="currentColor" fill-rule="evenodd" d="M14.2788 2.15224C13.9085 2 13.439 2 12.5 2C11.561 2 11.0915 2 10.7212 2.15224C10.2274 2.35523 9.83509 2.74458 9.63056 3.23463C9.53719 3.45834 9.50065 3.7185 9.48635 4.09799C9.46534 4.65568 9.17716 5.17189 8.69017 5.45093C8.20318 5.72996 7.60864 5.71954 7.11149 5.45876C6.77318 5.2813 6.52789 5.18262 6.28599 5.15102C5.75609 5.08178 5.22018 5.22429 4.79616 5.5472C4.47814 5.78938 4.24339 6.1929 3.7739 6.99993C3.30441 7.80697 3.06967 8.21048 3.01735 8.60491C2.94758 9.1308 3.09118 9.66266 3.41655 10.0835C3.56506 10.2756 3.77377 10.437 4.0977 10.639C4.57391 10.936 4.88032 11.4419 4.88029 12C4.88026 12.5581 4.57386 13.0639 4.0977 13.3608C3.77372 13.5629 3.56497 13.7244 3.41645 13.9165C3.09108 14.3373 2.94749 14.8691 3.01725 15.395C3.06957 15.7894 3.30432 16.193 3.7738 17C4.24329 17.807 4.47804 18.2106 4.79606 18.4527C5.22008 18.7756 5.75599 18.9181 6.28589 18.8489C6.52778 18.8173 6.77305 18.7186 7.11133 18.5412C7.60852 18.2804 8.2031 18.27 8.69012 18.549C9.17714 18.8281 9.46533 19.3443 9.48635 19.9021C9.50065 20.2815 9.53719 20.5417 9.63056 20.7654C9.83509 21.2554 10.2274 21.6448 10.7212 21.8478C11.0915 22 11.561 22 12.5 22C13.439 22 13.9085 22 14.2788 21.8478C14.7726 21.6448 15.1649 21.2554 15.3694 20.7654C15.4628 20.5417 15.4994 20.2815 15.5137 19.902C15.5347 19.3443 15.8228 18.8281 16.3098 18.549C16.7968 18.2699 17.3914 18.2804 17.8886 18.5412C18.2269 18.7186 18.4721 18.8172 18.714 18.8488C19.2439 18.9181 19.7798 18.7756 20.2038 18.4527C20.5219 18.2105 20.7566 17.807 21.2261 16.9999C21.6956 16.1929 21.9303 15.7894 21.9827 15.395C22.0524 14.8691 21.9088 14.3372 21.5835 13.9164C21.4349 13.7243 21.2262 13.5628 20.9022 13.3608C20.4261 13.0639 20.1197 12.558 20.1197 11.9999C20.1197 11.4418 20.4261 10.9361 20.9022 10.6392C21.2263 10.4371 21.435 10.2757 21.5836 10.0835C21.9089 9.66273 22.0525 9.13087 21.9828 8.60497C21.9304 8.21055 21.6957 7.80703 21.2262 7C20.7567 6.19297 20.522 5.78945 20.2039 5.54727C19.7799 5.22436 19.244 5.08185 18.7141 5.15109C18.4722 5.18269 18.2269 5.28136 17.8887 5.4588C17.3915 5.71959 16.7969 5.73002 16.3099 5.45096C15.8229 5.17191 15.5347 4.65566 15.5136 4.09794C15.4993 3.71848 15.4628 3.45833 15.3694 3.23463C15.1649 2.74458 14.7726 2.35523 14.2788 2.15224ZM12.5 15C14.1695 15 15.5228 13.6569 15.5228 12C15.5228 10.3431 14.1695 9 12.5 9C10.8305 9 9.47716 10.3431 9.47716 12C9.47716 13.6569 10.8305 15 12.5 15Z" clip-rule="evenodd"/></g></svg>';
/** Aplica a escolha gravada no cookie "icones" antes de pintar (solar → <html data-icones="solar">). */
const ICONES_CABECA = `<script>try{if(/(?:^|;\\s*)icones=solar(?:;|$)/.test(document.cookie))document.documentElement.setAttribute("data-icones","solar")}catch(e){}</script>`;
/** O clique no botão alterna Nucleo e Solar e grava no cookie "icones" do domínio (vale nas outras páginas também). */
const ICONES_SCRIPT = `<script>document.addEventListener("click",function(e){var b=e.target&&e.target.closest?e.target.closest(".bt-icones"):null;if(!b)return;e.preventDefault();var h=document.documentElement,s=h.getAttribute("data-icones")==="solar"?"nucleo":"solar";if(s==="solar")h.setAttribute("data-icones","solar");else h.removeAttribute("data-icones");var p=location.hostname.split("."),d=p.length>1?";domain=."+p.slice(-2).join("."):"";document.cookie="icones="+s+";path=/;max-age=31536000;samesite=lax"+d;});</script>`;
const BOTAO_ICONES = `<button class="bt-icones" type="button" aria-label="Trocar os ícones (Nucleo UI ou Solar)" title="Trocar os ícones (Nucleo UI ou Solar)">${ICONE_CONFIG}</button>`;
/** lucide:arrow-right */
/** Bastão de Asclépio (o mesmo da página do médico, 30/11/2026): marca do topo da entrada do médico, sem círculo. */
const ICONE_ASCLEPIO = '<svg viewBox="8.5 2 7 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18"/><path d="M14.6 5.6c-.6-.7-1.5-1.1-2.6-1.1-1.4 0-2.5.9-2.5 2.1 0 2.7 5 2.3 5 5.1 0 1.3-1.1 2.2-2.5 2.2s-2.5.9-2.5 2.1c0 1 .8 1.8 1.9 2"/></svg>';
/** Pessoa em busto, numa linha só (30/11/2026; troca a pessoa de cabeça solta): marca do topo das entradas do paciente, sem círculo; a mesma da página do paciente. */
const ICONE_PESSOA = '<svg viewBox="5.3 4.8 13.4 16.8" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5.9 21c.4-3.3 2.1-5.4 4.2-6.2.6-.2.8-.7.5-1.2-1.2-.8-2-2.2-2-4 0-2.5 1.5-4.2 3.4-4.2s3.4 1.7 3.4 4.2c0 1.8-.8 3.2-2 4-.3.5-.1 1 .5 1.2 2.1.8 3.8 2.9 4.2 6.2"/></svg>';
const ICONE_SETA = '<svg class="seta" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M5 12h14m-6-6 6 6-6 6"/></svg>';

/**
 * Prévia do link nas páginas da entrada do paciente (02/12/2026): título, descrição e imagem que o WhatsApp e outros apps
 * mostram quando alguém compartilha paciente.exemplo.com, e o ícone da página. A imagem e os ícones são servidos
 * pelo dr-clientes (src/previa.ts de lá), no mesmo endereço.
 */
const PREVIA_PACIENTE = `<meta property="og:type" content="website" />
<meta property="og:site_name" content="Dr. Gustavo Mendes e Silva" />
<meta property="og:title" content="Página do paciente · Dr. Gustavo Mendes e Silva" />
<meta property="og:description" content="Entre com o e-mail do seu cadastro e um código que chega por e-mail." />
<meta property="og:url" content="https://paciente.exemplo.com/" />
<meta property="og:locale" content="pt_BR" />
<meta property="og:image" content="https://paciente.exemplo.com/previa.png" />
<meta property="og:image:type" content="image/png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="Dr. Gustavo Mendes e Silva · Paciente" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:image" content="https://paciente.exemplo.com/previa.png" />
<link rel="icon" href="/icone.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/icone-180.png" sizes="180x180" />`;

/** Prévia do link na entrada do médico (02/12/2026): imagem e ícones servidos pelo dr-doctor (src/previa.ts de lá). */
const PREVIA_MEDICO = `<meta property="og:type" content="website" />
<meta property="og:site_name" content="Dr. Gustavo Mendes e Silva" />
<meta property="og:title" content="Página do médico · Dr. Gustavo Mendes e Silva" />
<meta property="og:description" content="Entrar com a sua conta Cloudflare." />
<meta property="og:url" content="https://doctor.exemplo.com/" />
<meta property="og:locale" content="pt_BR" />
<meta property="og:image" content="https://doctor.exemplo.com/previa.png" />
<meta property="og:image:type" content="image/png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="Dr. Gustavo Mendes e Silva · Médico" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:image" content="https://doctor.exemplo.com/previa.png" />
<link rel="icon" href="/icone.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/icone-180.png" sizes="180x180" />`;

/** Ícone "som no ambiente" da marca do Ambiance (desenho próprio, não é de biblioteca). */
const ICONE_SOM = '<svg viewBox="2.5 5.5 19 13" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 10.5v3"/><path d="M6.5 8v8"/><path d="M9.5 6.5v11"/><path d="M12.5 9v6"/><path d="M15.5 9h5"/><path d="M15.5 12h5"/><path d="M15.5 15h3.5"/></svg>';

/** Prévia do link na entrada do Ambiance: imagem e ícones servidos pelo dr-ambiance. */
const PREVIA_AMBIANCE = `<meta property="og:type" content="website" />
<meta property="og:site_name" content="Ambiance" />
<meta property="og:title" content="Ambiance · Documentação clínica" />
<meta property="og:description" content="Entrar com a sua conta Cloudflare." />
<meta property="og:url" content="https://ambiance.exemplo.org/" />
<meta property="og:locale" content="pt_BR" />
<meta property="og:image" content="https://ambiance.exemplo.org/previa.png" />
<meta property="og:image:type" content="image/png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="Ambiance · Documentação clínica" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:image" content="https://ambiance.exemplo.org/previa.png" />
<link rel="icon" href="/icone.svg?v=20261206" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/icone-180.png?v=20261206" sizes="180x180" />`;

type Tema = "dr" | "founder";

interface Pagina {
  tema: Tema;
  titulo: string;
  rotulo: string;
  corpo: string;
  status?: number;
  cookies?: string[];
  /** Rodapé com o WhatsApp do consultório (páginas do paciente). */
  pe?: boolean;
  /** Página com campo de texto: no celular o cartão fica no alto da tela. */
  campo?: boolean;
  /** Vinheta atrás do cartão (entrada do médico). */
  vinheta?: boolean;
  /** Acento índigo do SettlerUI (páginas do paciente; o founder já usa). */
  indigo?: boolean;
  /** Acento verde (entrada do médico). */
  verde?: boolean;
  /** Entrada do Ambiance: acento rubi, marca "Ambiance" e ícone de barras de som e linhas de texto. */
  ambiance?: boolean;
}

function pagina(p: Pagina): Response {
  const marca = p.tema === "founder" ? "exemplo.dev" : p.ambiance ? "Ambiance" : "Dr. Gustavo Mendes e Silva";
  const html = `<!doctype html>
<html lang="pt-BR" data-tema="${p.tema}"${p.tema === "founder" || p.indigo ? ' data-accent="indigo"' : p.verde ? ' data-accent="verde"' : p.ambiance ? ' data-accent="rubi"' : ""}>
<head>
<title>${p.ambiance ? "Ambiance" : `${esc(p.titulo)} · ${marca}`}</title>
${p.tema === "founder" ? CABECA_FOUNDER : CABECA_DR}
${p.indigo ? PREVIA_PACIENTE : p.verde ? PREVIA_MEDICO : p.ambiance ? PREVIA_AMBIANCE : ""}
${p.vinheta ? VINHETA_CABECA : ""}
${ICONES_CABECA}
</head>
<body class="fg-auth-page uae-c">
<header class="uae-c-topo"><div class="uae-c-topo-in${p.tema === "dr" ? " uae-c-centro" : ""}">${p.ambiance ? `<span class="uae-c-ic uae-c-ic-linha uae-c-ic-som">${ICONE_SOM}</span><span class="uae-c-topo-txt"><span class="uae-c-marca uae-c-nome">Ambiance</span></span>` : p.tema === "dr" ? `<span class="uae-c-ic uae-c-ic-linha${p.verde ? "" : " uae-c-ic-pessoa"}">${p.verde ? ICONE_ASCLEPIO : ICONE_PESSOA}</span><span class="uae-c-topo-txt"><span class="uae-c-marca uae-c-nome"><span>Dr.</span> <span>Gustavo Mendes e Silva</span></span></span>` : `<span class="uae-c-ic">${ICONE_ENTRAR}</span><span class="uae-c-topo-txt"><span class="uae-c-marca">${marca}</span><span class="uae-c-rot">${esc(p.rotulo)}</span></span>`}</div></header>
<main class="uae-c-corpo${p.campo ? " campo" : ""}${p.vinheta ? " vinheta" : ""}">
<section class="uae-c-card" aria-labelledby="uae-c-t">
${p.corpo}
</section>
</main>
${p.pe ? `<footer class="uae-c-pe"><a href="${WHATSAPP_LINK}" target="_blank" rel="noopener">Dúvidas? WhatsApp do consultório</a></footer>` : ""}
${p.vinheta ? VINHETA_SCRIPT : ""}
${SCRIPT}
${BOTAO_ICONES}
${ICONES_SCRIPT}
</body>
</html>`;
  const h = new Headers({
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "Referrer-Policy": "same-origin",
    "X-Frame-Options": "DENY",
  });
  for (const c of p.cookies ?? []) h.append("Set-Cookie", c);
  return new Response(html, { status: p.status ?? 200, headers: h });
}

const selo = (t: string) => `<span class="uae-c-selo">${t}</span>`;
const titulo = (t: string) => `<h1 class="uae-c-titulo" id="uae-c-t">${t}</h1>`;
const sub = (t: string) => `<p class="uae-c-sub">${t}</p>`;
const erroHtml = (erro?: string) => (erro ? `<p class="uae-c-erro" role="alert">${esc(erro)}</p>` : "");
/** Botão de envio; texto já escapado. */
const botao = (tipo: "pri" | "sec", texto: string, carregando: string, seta = false) =>
  `<button class="uae-c-btn ${tipo}" type="submit" data-carregando="${carregando}"><span class="gira" aria-hidden="true"></span><span class="txt">${texto}</span>${seta ? ICONE_SETA : ""}</button>`;

/** Passo 1: e-mail do cadastro. */
export function paginaEmail(o: { erro?: string; email?: string; status?: number; cookies?: string[] } = {}): Response {
  return pagina({
    tema: "dr",
    titulo: "Entrar",
    rotulo: "Entrar · Página do paciente",
    indigo: true,
    vinheta: !o.erro,
    campo: true,
    pe: true,
    status: o.status,
    cookies: o.cookies,
    corpo: `${selo("Paciente")}
${titulo("Entrar")}
${sub("Enviamos um código para o e-mail do seu cadastro.")}
<form class="uae-c-form" method="post" action="/entrar" novalidate data-carrega>
  <div class="uae-c-campo">
    <label for="email">E-mail</label>
    <input class="uae-c-inp" id="email" name="email" type="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" required value="${esc(o.email ?? "")}" ${o.erro ? 'aria-invalid="true"' : ""} autofocus />
  </div>
  ${erroHtml(o.erro)}
  ${botao("pri", "Receber código", "Mandando o código…", true)}
</form>`,
  });
}

/** Passo 2: código de 6 dígitos. */
export function paginaCodigo(o: { mascarado: string; email: string; erro?: string; status?: number; cookies?: string[]; whatsapp: string }): Response {
  return pagina({
    tema: "dr",
    titulo: "Código",
    rotulo: "Entrar · Página do paciente",
    indigo: true,
    campo: true,
    pe: true,
    status: o.status,
    cookies: o.cookies,
    corpo: `${selo("Paciente")}
${titulo("Seu código")}
${sub(`Mandamos para ${esc(o.mascarado)}. Vale por 10 minutos.`)}
<form class="uae-c-form" method="post" action="/entrar/codigo" novalidate data-carrega>
  <div class="uae-c-campo">
    <label for="codigo">Código de 6 números</label>
    <input class="uae-c-inp codigo" id="codigo" name="codigo" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="7" required ${o.erro ? 'aria-invalid="true"' : ""} autofocus />
  </div>
  ${erroHtml(o.erro)}
  ${botao("pri", "Entrar", "Entrando…", true)}
</form>
<div class="uae-c-links">
  <form method="post" action="/entrar" data-carrega><input type="hidden" name="email" value="${esc(o.email)}" /><button class="uae-c-link" type="submit" data-carregando="Mandando…">Mandar outro código</button></form>
  <a class="uae-c-link" href="/entrar?trocar=1">Usar outro e-mail</a>
</div>`,
  });
}

/** E-mail com mais de um cadastro: por qual entrar. */
export function paginaEscolha(o: { opcoes: { id: string; nome: string }[]; erro?: string; cookies?: string[] }): Response {
  const botoes = o.opcoes
    .map(
      (p) =>
        `<form method="post" action="/entrar/escolher" data-carrega><input type="hidden" name="id" value="${esc(p.id)}" />${botao("sec", esc(p.nome), "Entrando…")}</form>`,
    )
    .join("\n");
  return pagina({
    tema: "dr",
    titulo: "Escolha o cadastro",
    rotulo: "Entrar · Página do paciente",
    indigo: true,
    pe: true,
    cookies: o.cookies,
    corpo: `${selo("Paciente")}
${titulo("Qual cadastro?")}
${sub("Este e-mail está em mais de um cadastro. Escolha por qual entrar.")}
${erroHtml(o.erro)}
<div class="uae-c-escolhas">${botoes}</div>`,
  });
}

type OpcoesEntrada = { erro?: string; status?: number; cookies?: string[] };

/** Corpo comum das entradas com a conta Cloudflare (médico e Ambiance). */
function corpoCloudflare(seloTexto: string, o: OpcoesEntrada, acao = "/entrar/cloudflare"): string {
  return `${selo(seloTexto)}
${titulo("Entrar")}
${sub("Com a sua conta Cloudflare.")}
<form class="uae-c-form" method="post" action="${acao}" data-carrega>
  ${erroHtml(o.erro)}
  ${botao("pri", "Entrar com Cloudflare", "Abrindo o Cloudflare…", true)}
</form>`;
}

/** Entrada do médico (doctor.exemplo.com): conta Cloudflare. */
export function paginaMedico(o: OpcoesEntrada = {}): Response {
  return pagina({
    tema: "dr",
    titulo: "Entrar",
    rotulo: "Entrar · Página do médico",
    verde: true,
    vinheta: !o.erro,
    status: o.status,
    cookies: o.cookies,
    corpo: corpoCloudflare("Médico", o, "/entrar/access"),
  });
}

/** Entrada do Ambiance (ambiance.exemplo.org): conta Cloudflare, mesma estrutura da do médico. */
export function paginaAmbiance(o: OpcoesEntrada = {}): Response {
  return pagina({
    tema: "dr",
    titulo: "Entrar",
    rotulo: "Entrar · Ambiance",
    ambiance: true,
    vinheta: !o.erro,
    status: o.status,
    cookies: o.cookies,
    corpo: corpoCloudflare("Documentação clínica", o),
  });
}

/** Entrada do founder (exemplo.dev): conta Cloudflare pelo app do Access "exemplo.dev". */
export function paginaFounder(o: { erro?: string; status?: number; cookies?: string[]; voltar?: string } = {}): Response {
  return pagina({
    tema: "founder",
    titulo: "Entrar",
    rotulo: "Entrar · exemplo.dev",
    status: o.status,
    cookies: o.cookies,
    corpo: `${selo("Founder")}
${titulo("Entrar")}
${sub("Com a sua conta Cloudflare.")}
${erroHtml(o.erro)}
<form class="uae-c-form" method="post" action="/entrar/access" data-carrega>
  ${o.voltar ? `<input type="hidden" name="voltar" value="${esc(o.voltar)}" />` : ""}
  ${botao("pri", "Entrar com Cloudflare", "Abrindo o Cloudflare…", true)}
</form>`,
  });
}

/** exemplo.dev com sessão aberta: de quem é a sessão e o botão de sair. */
export function paginaFounderConectado(o: { email: string; cookies?: string[] }): Response {
  return pagina({
    tema: "founder",
    titulo: "Conectado",
    rotulo: "exemplo.dev",
    cookies: o.cookies,
    corpo: `${selo("Founder")}
${titulo("Conectado")}
<span class="uae-c-quem"><span class="ponto" aria-hidden="true"></span>${esc(o.email)}</span>
<form class="uae-c-form" method="post" action="/sair" data-carrega>
  ${botao("sec", "Sair", "Saindo…")}
</form>`,
  });
}
