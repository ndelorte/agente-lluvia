import type { Caso } from "./plan.ts";
import { personas } from "./reglas.ts";
import { DIAS, diaMes, diaSemana } from "./tiempo.ts";

const LARGO_MAXIMO = 500;

const encontrar = (texto: string, patron: RegExp) => [...texto.matchAll(patron)].map((m) => m[0]);

/** A quiénes va dirigido: "Profe Pehuén con Ciro Ombú" → Pehuén, Ciro; en la liga, los equipos. */
export function destinatarios(caso: Caso): string[] {
  if (caso.tipo === "liga") return caso.titular.replace(/^.*: /, "").split(" vs ");
  return personas(caso).map((p) => p.replace(/^Profe /, "").split(" ")[0] ?? p);
}

/** Tiene que nombrar a todos, salvo en una clase: alcanza con el profesor o el alumno. */
function nombra(caso: Caso, texto: string): boolean {
  // Palabras enteras: "Ana" no está en "semana".
  const palabras = (t: string) =>
    ` ${t
      .toLowerCase()
      .split(/[^\p{L}\d]+/u)
      .join(" ")} `;
  const esta = (n: string) => palabras(texto).includes(palabras(n));
  const nombres = destinatarios(caso);
  return caso.tipo.startsWith("clase") ? nombres.some(esta) : nombres.every(esta);
}

/** Números de cancha que nombra el texto: "cancha 2", "canchas 1, 2 y 3". */
function canchasNombradas(texto: string): number[] {
  return encontrar(texto, /\bcanchas?\s+\d+(?:(?:\s*,\s*|\s+[yo]\s+)(?:la\s+)?\d+(?!\d*[:/]))*/gi)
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
  if (!nombra(caso, texto)) problemas.push("no nombra al destinatario.");
  if (!/lluvia|llueve|llov/i.test(texto)) problemas.push("no dice que es por la lluvia.");
  if (/\b(?:confirmad|reservad)[oa]s?\b/i.test(texto)) {
    problemas.push('no puede usar "confirmado" ni "reservado": es una propuesta.');
  }

  if (
    /\b(?:las|a\s+la)\s+\d{1,2}(?![\d:])(?!\s+canchas)/i.test(texto) ||
    /(?<![\d:])\d{1,2}\s?(?:hs?|horas)\b/i.test(texto)
  ) {
    problemas.push("las horas se escriben HH:MM, por ejemplo 19:00.");
  }
  if (
    /\d\s+de\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|sep|oct|nov|dic)/i.test(texto)
  ) {
    problemas.push("las fechas se escriben con números, por ejemplo 24/3.");
  }
  // Sin lugar nuevo, nombrar una hora o una cancha se puede leer como un ofrecimiento.
  const permitidos = caso.nuevo ? lugares : [];
  const horas = encontrar(texto, /\b\d{1,2}:\d{2}\b/g).map((h) => h.padStart(5, "0"));
  const delPlan = new Set(permitidos.flatMap((l) => [l.desde, l.hasta]));
  for (const h of horas) {
    if (!delPlan.has(h)) problemas.push(`nombra las ${h}, que no es del plan.`);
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
  const validas = new Set(permitidos.flatMap((l) => l.canchas));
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
    if (!horas.includes(caso.nuevo.desde)) {
      problemas.push(`falta la hora nueva (${caso.nuevo.desde}).`);
    }
    for (const c of caso.nuevo.canchas.filter((c) => !canchas.includes(c))) {
      problemas.push(`falta la cancha ${c}. Se escribe "cancha 2" o "canchas 1, 2 y 3".`);
    }
  }
  return problemas;
}
