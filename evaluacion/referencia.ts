/**
 * La alternativa sin IA: entiende el aviso con expresiones regulares y escribe con una plantilla.
 * Usa el mismo cálculo que el agente, así que la diferencia entre los dos es solo interpretar.
 */
import type { Corrida, Final } from "../src/agente.ts";
import { type Club, ErrorClub } from "../src/club.ts";
import { type Caso, calcularPlan, ErrorPedido } from "../src/dominio/plan.ts";
import { destinatarios } from "../src/dominio/mensajes.ts";
import { DIAS, fechaLarga, diaSemana, sumarDias } from "../src/dominio/tiempo.ts";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio"];
const DIA = `hoy|pasado mañana|mañana|${DIAS.join("|")}`;

function buscarFecha(texto: string, hoy: string): string | null {
  const numerica = /\b(\d{1,2})\/(\d{1,2})\b/.exec(texto);
  const escrita = new RegExp(`\\b(\\d{1,2}) de (${MESES.join("|")})`).exec(texto);
  const dia = numerica?.[1] ?? escrita?.[1];
  const mes = numerica?.[2] ?? (escrita?.[2] && String(MESES.indexOf(escrita[2]) + 1));
  if (dia && mes) return `${hoy.slice(0, 4)}-${mes.padStart(2, "0")}-${dia.padStart(2, "0")}`;

  const nombre = new RegExp(`(?<!\\p{L})(${DIA})(?!\\p{L})`, "u").exec(texto)?.[1];
  if (!nombre) return null;
  if (nombre === "hoy") return hoy;
  if (nombre === "mañana") return sumarDias(hoy, 1);
  if (nombre === "pasado mañana") return sumarDias(hoy, 2);
  const faltan = (DIAS.findIndex((d) => d === nombre) - diaSemana(hoy) + 7) % 7;
  return sumarDias(hoy, faltan);
}

/** Todos los "de 18 a 21", "de 18:30 a 21 hs" o "de las 18 a las 21" del aviso. */
function buscarHoras(texto: string) {
  if (/todo el día/.test(texto)) return [{ desde: "08:00", hasta: "23:00" }];
  const hora = "(?:las )?(\\d{1,2})(?::(\\d{2}))?";
  const hallados = texto.matchAll(
    new RegExp(`\\b(?:de|desde) ${hora}(?: hs)? (?:a|hasta) ${hora}`, "g"),
  );
  return [...hallados].map(([, h1 = "", m1 = "00", h2 = "", m2 = "00"]) => ({
    desde: `${h1.padStart(2, "0")}:${m1}`,
    hasta: `${h2.padStart(2, "0")}:${m2}`,
  }));
}

function plantilla(c: Caso): string {
  const inicio = `Hola, ${destinatarios(c).join(" y ")}. Por la lluvia se suspende tu turno del ${fechaLarga(c.original.fecha)}.`;
  if (!c.nuevo) return `${inicio} El club te va a contactar.`;
  const { fecha, desde, canchas } = c.nuevo;
  const donde = canchas.length === 1 ? "la cancha" : "las canchas";
  return `${inicio} Te ofrecemos el ${fechaLarga(fecha)} a las ${desde} en ${donde} ${canchas.join(", ")}. ¿Te sirve?`;
}

export async function correrReferencia(aviso: string, hoy: string, club: Club): Promise<Corrida> {
  const texto = aviso.toLowerCase();
  const fecha = buscarFecha(texto, hoy);
  const horas = buscarHoras(texto);
  const terminar = (final: Final): Corrida => ({ final, pasos: [], uso: null });
  if (!fecha || horas.length === 0) {
    return terminar({ tipo: "consulta", pregunta: "¿Qué día llueve y de qué hora a qué hora?" });
  }
  try {
    const lluvias = horas.map((h) => ({ fecha, ...h }));
    const plan = await calcularPlan(club, { lluvias, diasSinOferta: [], yaResueltos: [] }, hoy);
    const mensajes = plan.casos.map((c) => ({ caso: c.id, texto: plantilla(c) }));
    return terminar({ tipo: "propuesta", plan, mensajes });
  } catch (error) {
    if (!(error instanceof ErrorPedido || error instanceof ErrorClub)) throw error;
    return terminar({ tipo: "consulta", pregunta: error.message });
  }
}
