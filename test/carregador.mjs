// Deixa o node carregar src/*.ts nos testes: imports sem extensão viram .ts e .css vira texto (como o wrangler faz).
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export async function resolve(specifier, contexto, proximo) {
  if (specifier.startsWith(".") && contexto.parentURL && !/\.[a-z]+$/.test(specifier)) {
    const alvo = new URL(specifier + ".ts", contexto.parentURL);
    if (existsSync(fileURLToPath(alvo))) return { url: alvo.href, shortCircuit: true };
  }
  return proximo(specifier, contexto);
}

export async function load(url, contexto, proximo) {
  if (url.endsWith(".css")) {
    const texto = readFileSync(fileURLToPath(url), "utf8");
    return { format: "module", source: `export default ${JSON.stringify(texto)};`, shortCircuit: true };
  }
  return proximo(url, contexto);
}
