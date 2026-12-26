import type { Caso } from "./plan.ts";
import { DIAS, diaMes, diaSemana } from "./tiempo.ts";

const LARGO_MAXIMO = 500;

const encontrar = (texto: string, patron: RegExp) => [...texto.matchAll(patron)].map((m) => m[0]);

/** Números de cancha que nombra el texto: "cancha 2", "canchas 1, 2 y 3". */
function canchasNombradas(texto: string): number[] {
  return encontrar(texto, /\bcanchas?\s+\d+(?:(?:\s*,\s*|\s+y\s+)(?:la\s+)?\d+(?!\d*[:/]))*/gi)
    .flatMap((t) => encontrar(t, /\d+/g))
    .map(Number);
}

/**
 * Controla que un aviso diga los datos del plan y ningún otro. No juzga la redacción: eso lo mira
 * la persona que aprueba. Devuelve los problemas escritos para que el modelo los corrija.
 */
export function revisarMensaje(caso: Caso, texto: string): string[] {
  const problemas: string[] = [];
  const lugares = caso.nuevo ? [caso.original, caso.nuevo] : [caso.original];

  if (texto.length > LARGO_MAXIMO) problemas.push(`supera los ${LARGO_MAXIMO} caracteres.`);
  if (/[^\P{C}\n]/u.test(texto)) problemas.push("tiene caracteres de control.");
  if (/https?:|www\.|wa\.me|[@$]|\d{5,}/i.test(texto)) {
    problemas.push("no puede tener enlaces, correos, teléfonos ni montos.");
  }
  if (!/lluvia|llueve|llover/i.test(texto)) problemas.push("no dice que es por la lluvia.");
  if (/\b(?:confirmad|reservad)[oa]s?\b/i.test(texto)) {
    problemas.push("no puede dar nada por confirmado ni reservado: es una propuesta.");
  }

  if (
    /\blas?\s+\d{1,2}(?![\d:])(?!\s+canchas)/i.test(texto) ||
    /(?<![\d:])\d{1,2}\s?(?:hs?|horas)\b/i.test(texto)
  ) {
    problemas.push("las horas se escriben HH:MM, por ejemplo 19:00.");
  }
  const horas = new Set(lugares.flatMap((l) => [l.desde, l.hasta]));
  for (const h of encontrar(texto, /\b\d{1,2}:\d{2}\b/g)) {
    if (!horas.has(h.padStart(5, "0"))) problemas.push(`nombra las ${h}, que no es del plan.`);
  }
  const fechas = new Set(lugares.map((l) => diaMes(l.fecha)));
  for (const f of encontrar(texto, /\b\d{1,2}\/\d{1,2}\b/g)) {
    if (!fechas.has(f)) problemas.push(`nombra el ${f}, que no es del plan.`);
  }
  const dias = new Set<string | undefined>(lugares.map((l) => DIAS[diaSemana(l.fecha)]));
  for (const d of DIAS) {
    if (!dias.has(d) && new RegExp(`(?<!\\p{L})${d}(?!\\p{L})`, "iu").test(texto)) {
      problemas.push(`nombra el ${d}, que no es del plan.`);
    }
  }
  const canchas = canchasNombradas(texto);
  const validas = new Set(lugares.flatMap((l) => l.canchas));
  for (const c of canchas) {
    if (!validas.has(c)) problemas.push(`nombra la cancha ${c}, que no es del plan.`);
  }

  if (!texto.includes(diaMes(caso.original.fecha))) {
    problemas.push(`falta la fecha del turno suspendido (${diaMes(caso.original.fecha)}).`);
  }
  if (caso.nuevo) {
    if (!texto.includes(diaMes(caso.nuevo.fecha))) {
      problemas.push(`falta la fecha nueva (${diaMes(caso.nuevo.fecha)}).`);
    }
    if (!texto.includes(caso.nuevo.desde)) {
      problemas.push(`falta la hora nueva (${caso.nuevo.desde}).`);
    }
    for (const c of caso.nuevo.canchas.filter((c) => !canchas.includes(c))) {
      problemas.push(`falta la cancha ${c}. Se escribe "cancha 2" o "canchas 1, 2 y 3".`);
    }
  }
  return problemas;
}
