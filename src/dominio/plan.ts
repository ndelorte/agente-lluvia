import * as z from "zod";
import { type CanchaLibre, type Club, ErrorClub, type Turno } from "../club.ts";
import {
  compartenPersona,
  esFinDeSemana,
  franja,
  type Lluvia,
  plazoEnDias,
  REGLAS,
  type TipoReubicable,
  tramosMojados,
} from "./reglas.ts";
import { aHora, aMinutos, seSolapan, sumarDias, type Tramo } from "./tiempo.ts";

const fecha = z.iso.date();
const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "la hora se escribe HH:MM" });

/** Lo que se entendió del aviso. Es lo único que el modelo decide sobre el plan. */
export const esquemaPedido = z.strictObject({
  lluvias: z.array(z.strictObject({ fecha, desde: hora, hasta: hora })).min(1),
  diasSinOferta: z.array(fecha),
  yaResueltos: z.array(z.string()),
});
export type Pedido = z.infer<typeof esquemaPedido>;

const esquemaLugar = z.strictObject({
  fecha,
  desde: hora,
  hasta: hora,
  canchas: z.array(z.number()).min(1),
});
export type Lugar = z.infer<typeof esquemaLugar>;

/**
 * Un caso es lo que se reprograma junto y recibe un solo mensaje: un turno, o una serie de liga
 * entera, que son varios turnos con el mismo titular y horario.
 */
export const esquemaCaso = z.strictObject({
  /** El id del primer turno. */
  id: z.string(),
  turnos: z.array(z.string()).min(1),
  tipo: z.enum(["fijo", "del_dia", "clase_particular", "clase_grupal", "liga", "torneo"]),
  titular: z.string(),
  original: esquemaLugar,
  estado: z.enum(["reubicado", "sin_lugar", "ya_resuelto"]),
  nuevo: esquemaLugar.nullable(),
});
export type Caso = z.infer<typeof esquemaCaso>;

export const esquemaPlan = z.strictObject({
  pedido: esquemaPedido,
  casos: z.array(esquemaCaso),
  /** Días del plazo que no se pudieron consultar, con el motivo que dio el servidor. */
  diasSinDatos: z.array(z.strictObject({ fecha, motivo: z.string() })),
});
export type Plan = z.infer<typeof esquemaPlan>;

/** El pedido no se puede calcular. El mensaje está escrito para que el modelo lo corrija. */
export class ErrorPedido extends Error {}

export function tramo(lugar: Pick<Lugar, "desde" | "hasta">): Tramo {
  return { desde: aMinutos(lugar.desde), hasta: aMinutos(lugar.hasta) };
}

/** Turnos de los días de lluvia que tocan un tramo mojado, agrupados en casos sin resolver. */
export async function casosAfectados(club: Club, lluvias: Lluvia[]): Promise<Caso[]> {
  const casos: Caso[] = [];
  for (const dia of new Set(lluvias.map((l) => l.fecha))) {
    const mojados = tramosMojados(lluvias, dia);
    for (const t of await club.turnosDelDia(dia)) {
      // Una cancha en mantenimiento no tiene a quién avisarle.
      if (t.tipo === "fuera_de_servicio") continue;
      if (!mojados.some((m) => seSolapan(m, tramo(t)))) continue;
      const serie =
        t.tipo === "liga" &&
        casos.find(
          (c) =>
            c.tipo === "liga" &&
            c.titular === t.titular &&
            c.original.fecha === dia &&
            c.original.desde === t.desde,
        );
      if (serie) {
        serie.turnos.push(t.id);
        serie.original.canchas.push(t.cancha);
        if (t.hasta > serie.original.hasta) serie.original.hasta = t.hasta;
      } else {
        casos.push({
          id: t.id,
          turnos: [t.id],
          tipo: t.tipo,
          titular: t.titular,
          original: { fecha: dia, desde: t.desde, hasta: t.hasta, canchas: [t.cancha] },
          estado: "sin_lugar",
          nuevo: null,
        });
      }
    }
  }
  return casos;
}

function controlarPedido(pedido: Pedido, hoy: string) {
  for (const l of pedido.lluvias) {
    if (l.desde >= l.hasta) {
      throw new ErrorPedido(`La lluvia del ${l.fecha} termina antes de empezar.`);
    }
    if (l.fecha < hoy) throw new ErrorPedido(`El ${l.fecha} ya pasó: hoy es ${hoy}.`);
  }
}

/**
 * Busca un lugar para cada caso, por orden de prioridad. Cada uno se queda con el mejor lugar que
 * dejaron los anteriores: primero el día más cercano, después la hora más parecida y por último
 * la misma cancha.
 */
export async function calcularPlan(club: Club, pedido: Pedido, hoy: string): Promise<Plan> {
  controlarPedido(pedido, hoy);
  const casos = await casosAfectados(club, pedido.lluvias);
  const afectados = new Set(casos.flatMap((c) => c.turnos));
  for (const id of pedido.yaResueltos) {
    const caso = casos.find((c) => c.turnos.includes(id));
    if (!caso) throw new ErrorPedido(`El turno ${id} no está entre los afectados por la lluvia.`);
    caso.estado = "ya_resuelto";
  }

  const diasSinDatos = new Map<string, string>();
  const pendientes = casos
    .filter((c) => c.estado === "sin_lugar")
    .sort(
      (a, b) =>
        REGLAS.prioridad[a.tipo] - REGLAS.prioridad[b.tipo] ||
        a.original.fecha.localeCompare(b.original.fecha) ||
        a.original.desde.localeCompare(b.original.desde) ||
        a.id.localeCompare(b.id),
    );
  const dados: { caso: Caso; lugar: Lugar }[] = [];

  for (const caso of pendientes) {
    for (let i = 0; i <= plazoEnDias(caso.tipo); i++) {
      const dia = sumarDias(caso.original.fecha, i);
      if (!diaPermitido(caso.tipo, dia, pedido) || diasSinDatos.has(dia)) continue;
      let turnos: Turno[];
      try {
        turnos = await club.turnosDelDia(dia);
      } catch (error) {
        if (!(error instanceof ErrorClub)) throw error;
        diasSinDatos.set(dia, error.message);
        continue;
      }
      const otros = turnos.filter((t) => !afectados.has(t.id));
      const lugar = await mejorLugar(club, caso, dia, pedido, dados, otros);
      if (!lugar) continue;
      caso.nuevo = lugar;
      caso.estado = "reubicado";
      dados.push({ caso, lugar });
      break;
    }
  }
  return {
    pedido,
    casos,
    diasSinDatos: [...diasSinDatos]
      .map(([dia, motivo]) => ({ fecha: dia, motivo }))
      .sort((a, b) => a.fecha.localeCompare(b.fecha)),
  };
}

function diaPermitido(tipo: TipoReubicable, dia: string, pedido: Pedido): boolean {
  if (pedido.diasSinOferta.includes(dia)) return false;
  return tipo !== "liga" || esFinDeSemana(dia);
}

/** El club solo busca turnos de 1 a 4 horas: con otra duración, ese caso no tiene lugar. */
async function libres(club: Club, dia: string, duracion: number): Promise<CanchaLibre[]> {
  try {
    return await club.canchasLibres(dia, duracion);
  } catch (error) {
    if (error instanceof ErrorClub) return [];
    throw error;
  }
}

async function mejorLugar(
  club: Club,
  caso: Caso,
  dia: string,
  pedido: Pedido,
  dados: { caso: Caso; lugar: Lugar }[],
  /** Los turnos de ese día que siguen en pie. */
  otros: Turno[],
): Promise<Lugar | null> {
  const original = tramo(caso.original);
  const duracion = original.hasta - original.desde;

  /** Tramos de ese día en los que no puede: canchas mojadas u otro turno de la misma persona. */
  const impedidos = [
    ...tramosMojados(pedido.lluvias, dia),
    ...otros.filter((t) => compartenPersona(t, caso)).map(tramo),
    ...dados
      .filter((d) => d.lugar.fecha === dia && compartenPersona(d.caso, caso))
      .map((d) => tramo(d.lugar)),
  ];
  const tomados = dados.filter((d) => d.lugar.fecha === dia).map((d) => d.lugar);

  /** Canchas disponibles para cada hora de inicio. */
  const opciones = new Map<number, number[]>();
  for (const { cancha, inicios } of await libres(club, dia, duracion)) {
    for (const hora of inicios) {
      const desde = aMinutos(hora);
      const posible = { desde, hasta: desde + duracion };
      if (franja(desde) !== franja(original.desde)) continue;
      if (dia === caso.original.fecha && desde <= original.desde) continue;
      if (impedidos.some((i) => seSolapan(i, posible))) continue;
      if (tomados.some((l) => l.canchas.includes(cancha) && seSolapan(tramo(l), posible))) continue;
      opciones.set(desde, [...(opciones.get(desde) ?? []), cancha]);
    }
  }

  const cantidad = caso.original.canchas.length;
  const mejor = [...opciones]
    .filter(([, canchas]) => canchas.length >= cantidad)
    .sort(([a], [b]) => Math.abs(a - original.desde) - Math.abs(b - original.desde) || a - b)[0];
  if (!mejor) return null;
  const [desde, canchas] = mejor;
  const propia = (cancha: number) => (caso.original.canchas.includes(cancha) ? 0 : 1);
  return {
    fecha: dia,
    desde: aHora(desde),
    hasta: aHora(desde + duracion),
    canchas: canchas
      .sort((a, b) => propia(a) - propia(b) || a - b)
      .slice(0, cantidad)
      .sort((a, b) => a - b),
  };
}
