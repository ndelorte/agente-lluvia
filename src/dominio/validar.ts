import type { Club } from "../club.ts";
import { type Caso, casosAfectados, type Lugar, type Plan, tramo } from "./plan.ts";
import { esFinDeSemana, franja, ocupante, plazoEnDias, tramosMojados } from "./reglas.ts";
import { seSolapan, sumarDias } from "./tiempo.ts";

/**
 * Controla un plan contra los datos actuales del club, sin confiar en quién lo armó. Se usa antes
 * de mostrarlo y otra vez antes de guardarlo. Devuelve los problemas; una lista vacía es que está bien.
 */
export async function validarPlan(club: Club, plan: Plan): Promise<string[]> {
  const problemas: string[] = [];
  const esperados = await casosAfectados(club, plan.pedido.lluvias);

  // Ningún turno afectado puede faltar, sobrar, repetirse ni tener datos cambiados.
  const resumen = (c: Caso) => {
    const { fecha, desde, hasta, canchas } = c.original;
    return JSON.stringify([c.id, c.turnos, c.tipo, c.titular, fecha, desde, hasta, canchas]);
  };
  const enPlan = plan.casos.map(resumen);
  for (const c of esperados) {
    const veces = enPlan.filter((r) => r === resumen(c)).length;
    if (veces === 0) problemas.push(`Falta el turno ${c.id} de ${c.titular}, o cambió.`);
    if (veces > 1) problemas.push(`El turno ${c.id} de ${c.titular} está repetido.`);
  }
  const conocidos = new Set(esperados.map(resumen));
  for (const c of plan.casos) {
    if (!conocidos.has(resumen(c)))
      problemas.push(`El turno ${c.id} no está afectado por la lluvia.`);
    if ((c.estado === "reubicado") !== (c.nuevo !== null)) {
      problemas.push(`El turno ${c.id} dice "${c.estado}" pero su lugar nuevo no coincide.`);
    }
    if (
      (c.estado === "ya_resuelto") !==
      c.turnos.some((id) => plan.pedido.yaResueltos.includes(id))
    ) {
      problemas.push(`El turno ${c.id} no coincide con la lista de ya resueltos.`);
    }
  }

  const reubicados = plan.casos.flatMap((c) => (c.nuevo ? [{ caso: c, nuevo: c.nuevo }] : []));
  const afectados = new Set(esperados.flatMap((c) => c.turnos));
  for (const [i, { caso, nuevo }] of reubicados.entries()) {
    for (const p of await problemasDelLugar(club, plan, caso, nuevo, afectados)) {
      problemas.push(`${caso.id} (${caso.titular}): ${p}`);
    }
    for (const otro of reubicados.slice(i + 1)) {
      if (otro.nuevo.fecha !== nuevo.fecha || !seSolapan(tramo(otro.nuevo), tramo(nuevo))) continue;
      if (otro.nuevo.canchas.some((c) => nuevo.canchas.includes(c))) {
        problemas.push(`${caso.id} y ${otro.caso.id} van al mismo lugar.`);
      }
      if (ocupante(otro.caso) === ocupante(caso)) {
        problemas.push(`${caso.id} y ${otro.caso.id} citan a la misma persona a la misma hora.`);
      }
    }
  }
  return problemas;
}

async function problemasDelLugar(
  club: Club,
  plan: Plan,
  caso: Caso,
  nuevo: Lugar,
  afectados: Set<string>,
): Promise<string[]> {
  const problemas: string[] = [];
  const antes = tramo(caso.original);
  const ahora = tramo(nuevo);
  const duracion = antes.hasta - antes.desde;

  if (ahora.hasta - ahora.desde !== duracion) problemas.push("la duración no coincide.");
  if (new Set(nuevo.canchas).size !== caso.original.canchas.length) {
    problemas.push("la cantidad de canchas no coincide.");
  }
  if (franja(ahora.desde) !== franja(antes.desde)) problemas.push("cambia de franja horaria.");
  if (
    nuevo.fecha < caso.original.fecha ||
    nuevo.fecha > sumarDias(caso.original.fecha, plazoEnDias(caso.tipo)) ||
    (nuevo.fecha === caso.original.fecha && ahora.desde <= antes.desde)
  ) {
    problemas.push("queda fuera del plazo.");
  }
  if (caso.tipo === "liga" && !esFinDeSemana(nuevo.fecha)) {
    problemas.push("la liga solo se juega sábado o domingo.");
  }
  if (plan.pedido.diasSinOferta.includes(nuevo.fecha)) problemas.push("ese día no se ofrece.");
  if (tramosMojados(plan.pedido.lluvias, nuevo.fecha).some((m) => seSolapan(m, ahora))) {
    problemas.push("la cancha va a estar mojada.");
  }

  const libres = await club.canchasLibres(nuevo.fecha, duracion);
  for (const cancha of nuevo.canchas) {
    if (!libres.find((l) => l.cancha === cancha)?.inicios.includes(nuevo.desde)) {
      problemas.push(`la cancha ${cancha} no está libre el ${nuevo.fecha} a las ${nuevo.desde}.`);
    }
  }
  const otros = (await club.turnosDelDia(nuevo.fecha)).filter((t) => !afectados.has(t.id));
  if (otros.some((t) => ocupante(t) === ocupante(caso) && seSolapan(tramo(t), ahora))) {
    problemas.push("esa persona ya tiene otro turno a esa hora.");
  }
  return problemas;
}
