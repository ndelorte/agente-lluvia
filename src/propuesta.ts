import * as z from "zod";
import { revisarMensaje } from "./dominio/mensajes.ts";
import { type Caso, esquemaPlan, type Plan } from "./dominio/plan.ts";
import { REGLAS } from "./dominio/reglas.ts";
import { fechaLarga } from "./dominio/tiempo.ts";

const esquemaMensaje = z.strictObject({ caso: z.string(), texto: z.string() });
export type Mensaje = z.infer<typeof esquemaMensaje>;

/** Lo que ve la persona: un plan ya validado y un aviso por caso. Nada de esto se ejecutó. */
export const esquemaPropuesta = z.strictObject({
  id: z.string().regex(/^[\w-]+$/),
  aviso: z.string(),
  plan: esquemaPlan,
  mensajes: z.array(esquemaMensaje),
});
export type Propuesta = z.infer<typeof esquemaPropuesta>;

/** Tiene que haber exactamente un aviso correcto por cada caso que no esté ya resuelto. */
export function revisarMensajes(plan: Plan, mensajes: Mensaje[]): string[] {
  const problemas: string[] = [];
  const porAvisar = plan.casos.filter((c) => c.estado !== "ya_resuelto");
  for (const caso of porAvisar) {
    const suyos = mensajes.filter((m) => m.caso === caso.id);
    if (suyos.length === 0) problemas.push(`${caso.id}: falta el mensaje.`);
    if (suyos.length > 1) problemas.push(`${caso.id}: hay más de un mensaje.`);
    for (const m of suyos) {
      problemas.push(...revisarMensaje(caso, m.texto).map((p) => `${caso.id}: ${p}`));
    }
  }
  for (const m of mensajes) {
    if (!porAvisar.some((c) => c.id === m.caso)) {
      problemas.push(`${m.caso}: no es un caso al que haya que avisarle.`);
    }
  }
  return problemas;
}

const TIPOS: Record<Caso["tipo"], string> = {
  liga: "liga",
  torneo: "torneo",
  fijo: "turno fijo",
  clase_particular: "clase particular",
  clase_grupal: "clase grupal",
  del_dia: "turno suelto",
};

function lugar(l: Caso["original"]): string {
  const canchas = l.canchas.length === 1 ? "cancha" : "canchas";
  return `${fechaLarga(l.fecha)}, ${l.desde} a ${l.hasta}, ${canchas} ${l.canchas.join(", ")}`;
}

/** Texto para la terminal y para el registro. Sale del plan, no de lo que diga el modelo. */
export function describir({ plan, mensajes }: Propuesta): string {
  const cuenta = (estado: Caso["estado"]) => plan.casos.filter((c) => c.estado === estado).length;
  const lineas = [
    ...plan.pedido.lluvias.map(
      (l) =>
        `Entendí: llueve el ${fechaLarga(l.fecha)} de ${l.desde} a ${l.hasta}, más ${REGLAS.minutosDeSecado / 60} horas de secado.`,
    ),
    ...plan.pedido.diasSinOferta.map((f) => `No se ofrece nada el ${fechaLarga(f)}.`),
    `Afectados: ${plan.casos.length}. Con lugar nuevo: ${cuenta("reubicado")}. Sin lugar: ${cuenta("sin_lugar")}. Ya resueltos por vos: ${cuenta("ya_resuelto")}.`,
  ];
  if (plan.diasSinDatos.length > 0) {
    const dias = plan.diasSinDatos.map((d) => fechaLarga(d.fecha)).join(", ");
    lineas.push(`Ojo: no hay datos para buscar lugar en estos días: ${dias}.`);
  }
  for (const [i, caso] of plan.casos.entries()) {
    lineas.push("", `${i + 1}. ${caso.titular} (${TIPOS[caso.tipo]}, ${caso.id})`);
    lineas.push(`   Era:   ${lugar(caso.original)}`);
    if (caso.nuevo) lineas.push(`   Nuevo: ${lugar(caso.nuevo)}`);
    if (caso.estado === "sin_lugar") lineas.push("   SIN LUGAR: lo tenés que resolver vos.");
    if (caso.estado === "ya_resuelto") lineas.push("   Ya resuelto por vos: no se le avisa.");
    const mensaje = mensajes.find((m) => m.caso === caso.id);
    if (mensaje) lineas.push(`   Aviso: ${mensaje.texto.replace(/\n+/g, "\n          ")}`);
  }
  return lineas.join("\n");
}
