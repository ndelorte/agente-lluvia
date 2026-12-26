import type { Turno } from "../club.ts";
import { aMinutos, diaSemana, type Tramo } from "./tiempo.ts";

/** Reglas de reprogramación definidas por el dueño del club. Cambiarlas no requiere tocar la IA. */
export const REGLAS = {
  /** Tiempo que tarda en secarse la cancha después de la lluvia. */
  minutosDeSecado: 120,
  /** Quién elige primero cuando no hay lugar para todos. */
  prioridad: {
    liga: 1,
    torneo: 1,
    fijo: 2,
    clase_particular: 3,
    clase_grupal: 3,
    del_dia: 4,
  } satisfies Record<TipoReubicable, number>,
} as const;

export type TipoReubicable = Exclude<Turno["tipo"], "fuera_de_servicio">;

/** Hasta cuántos días después se ofrece un lugar. */
export function plazoEnDias(tipo: TipoReubicable): number {
  return tipo === "liga" ? 14 : 7;
}

export function esFinDeSemana(fecha: string): boolean {
  return [0, 6].includes(diaSemana(fecha));
}

/** Mañana hasta las 13, tarde de 13 a 18, noche desde las 18. Vale la hora de inicio. */
export function franja(inicio: number): "mañana" | "tarde" | "noche" {
  if (inicio < 13 * 60) return "mañana";
  return inicio < 18 * 60 ? "tarde" : "noche";
}

export interface Lluvia {
  fecha: string;
  desde: string;
  hasta: string;
}

/** Tramos de esa fecha en los que no se puede jugar: la lluvia más el secado. */
export function tramosMojados(lluvias: Lluvia[], fecha: string): Tramo[] {
  return lluvias
    .filter((l) => l.fecha === fecha)
    .map((l) => ({
      desde: aMinutos(l.desde),
      hasta: aMinutos(l.hasta) + REGLAS.minutosDeSecado,
    }));
}

/**
 * Quiénes juegan, para no citar a nadie en dos canchas a la vez. En las clases cuentan el profesor
 * y el alumno; en los torneos, cada jugador. Una serie de liga cuenta entera.
 */
export function personas({ tipo, titular }: Pick<Turno, "tipo" | "titular">): string[] {
  if (tipo === "clase_particular") return titular.split(" con ");
  if (tipo === "clase_grupal") return titular.split(",").slice(0, 1);
  if (tipo === "torneo") return titular.replace(/^.*: /, "").split(" vs ");
  return [titular];
}

export function compartenPersona(
  a: Pick<Turno, "tipo" | "titular">,
  b: Pick<Turno, "tipo" | "titular">,
): boolean {
  return personas(a).some((p) => personas(b).includes(p));
}
