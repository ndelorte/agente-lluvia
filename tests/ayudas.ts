import { HOY } from "../evaluacion/casos.ts";
import { type Escenario, ESCENARIOS } from "../evaluacion/escenarios.ts";
import { clubCon } from "../evaluacion/informe.ts";
import type { Club } from "../src/club.ts";
import { calcularPlan, type Caso, type Pedido } from "../src/dominio/plan.ts";
import { fechaLarga } from "../src/dominio/tiempo.ts";
import type { Propuesta } from "../src/propuesta.ts";
import type { Datos } from "../vendor/mcp-club/src/datos/esquema.ts";

export { HOY } from "../evaluacion/casos.ts";
export { clubCon };

export const clubDe = (escenario: Escenario) => clubCon(ESCENARIOS[escenario]());

/** Club con solo los turnos indicados: "24/3 c1 18:00-19:30 fijo Ana Ceibo". */
export function clubConTurnos(...turnos: string[]): Promise<Club> {
  const datos = ESCENARIOS.ejemplo();
  const nuevos = turnos.map((texto, i): Datos["turnos"][number] => {
    const m = /^(\d+)\/(\d+) c(\d) ([\d:]+)-([\d:]+) (\w+) (.+)$/.exec(texto);
    if (!m) throw new Error(`Turno mal escrito: ${texto}`);
    const [, dia = "", mes = "", cancha, desde = "", hasta = "", tipo, titular = ""] = m;
    return {
      id: `P${i + 1}`,
      fecha: `2027-${mes.padStart(2, "0")}-${dia.padStart(2, "0")}`,
      cancha: Number(cancha),
      desde,
      hasta,
      tipo: tipo as Datos["turnos"][number]["tipo"],
      estado: "confirmado",
      titular,
    };
  });
  return clubCon({ ...datos, turnos: nuevos });
}

export function pedido(desde: string, hasta: string, otros: Partial<Pedido> = {}): Pedido {
  return {
    lluvias: [{ fecha: "2027-03-24", desde, hasta }],
    diasSinOferta: [],
    yaResueltos: [],
    ...otros,
  };
}

/** Un aviso correcto para el caso, como el que tiene que escribir el modelo. */
export function avisoPara(c: Caso): string {
  const inicio = `Hola, ${c.titular}: por la lluvia se suspende el turno del ${fechaLarga(c.original.fecha)}.`;
  if (!c.nuevo) return `${inicio} El club te va a contactar.`;
  const canchas = c.nuevo.canchas.length === 1 ? "la cancha" : "las canchas";
  return `${inicio} Te ofrecemos el ${fechaLarga(c.nuevo.fecha)} a las ${c.nuevo.desde} en ${canchas} ${c.nuevo.canchas.join(", ")}. ¿Te sirve?`;
}

export async function propuestaPara(club: Club, p: Pedido): Promise<Propuesta> {
  const plan = await calcularPlan(club, p, HOY);
  const mensajes = plan.casos
    .filter((c) => c.estado !== "ya_resuelto")
    .map((c) => ({ caso: c.id, texto: avisoPara(c) }));
  return { id: "prueba", aviso: "llueve", plan, mensajes };
}
