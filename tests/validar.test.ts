import { beforeEach, describe, expect, it } from "vitest";
import type { Club } from "../src/club.ts";
import { type Caso, calcularPlan, type Lugar, type Plan } from "../src/dominio/plan.ts";
import { validarPlan } from "../src/dominio/validar.ts";
import { clubConTurnos, HOY, pedido } from "./ayudas.ts";

let club: Club;
let plan: Plan;
const caso = (i: number): Caso => {
  const c = plan.casos[i];
  if (!c) throw new Error("falta el caso");
  return c;
};
const mover = (i: number, cambios: Partial<Lugar>) => {
  const c = caso(i);
  if (c.nuevo) c.nuevo = { ...c.nuevo, ...cambios };
};

beforeEach(async () => {
  club = await clubConTurnos(
    "24/3 c1 18:00-19:00 fijo Ana Ceibo",
    "24/3 c2 18:00-19:30 clase_grupal Profe Uno, grupo de adultos",
    "24/3 c3 18:00-19:00 clase_particular Profe Uno con Teo Sauce",
    "26/3 c1 18:00-20:00 torneo Interno",
    "26/3 c2 20:00-21:00 fijo Ana Ceibo",
  );
  plan = await calcularPlan(club, pedido("18:00", "22:00"), HOY);
});

describe("validarPlan", () => {
  it("acepta lo que arma el cálculo", async () => {
    expect(await validarPlan(club, plan)).toEqual([]);
  });

  it.each<[string, () => void, RegExp]>([
    ["falta un afectado", () => plan.casos.pop(), /Falta el turno P3/],
    ["un afectado está repetido", () => plan.casos.push(caso(0)), /P1 .*repetido/],
    ["sobra un turno", () => plan.casos.push({ ...caso(0), id: "P9" }), /P9 no está afectado/],
    ["cambió el titular", () => (caso(0).titular = "Otra Persona"), /Falta el turno P1/],
    ["dice sin lugar y tiene uno", () => (caso(0).estado = "sin_lugar"), /no coincide/],
    [
      "se marcó como resuelto sin que lo pidieran",
      () => Object.assign(caso(0), { estado: "ya_resuelto", nuevo: null }),
      /ya resueltos/,
    ],
    ["cambia la duración", () => mover(0, { hasta: "19:30" }), /duración/],
    ["cambia la cantidad de canchas", () => mover(0, { canchas: [1, 4] }), /cantidad de canchas/],
    ["cambia de franja", () => mover(0, { desde: "17:00", hasta: "18:00" }), /franja/],
    ["queda fuera del plazo", () => mover(0, { fecha: "2027-04-01" }), /plazo/],
    ["es un día anterior", () => mover(0, { fecha: "2027-03-23" }), /plazo/],
    [
      "la cancha está mojada",
      () => mover(0, { fecha: "2027-03-24", desde: "20:00", hasta: "21:00" }),
      /mojada/,
    ],
    ["el hueco no existe", () => mover(0, { fecha: "2027-03-26" }), /no está libre/],
    ["la cancha no existe", () => mover(0, { canchas: [9] }), /cancha 9 no está libre/],
    [
      "la persona ya juega a esa hora",
      () => mover(0, { fecha: "2027-03-26", desde: "20:00", hasta: "21:00", canchas: [3] }),
      /ya tiene otro turno/,
    ],
    [
      "dos turnos van al mismo lugar",
      () => mover(0, { ...caso(1).nuevo, hasta: "19:00" }),
      /P1 y P2 van al mismo lugar/,
    ],
    [
      "un profesor da dos clases a la vez",
      () => mover(2, { desde: "18:00", hasta: "19:00", canchas: [4] }),
      /P2 y P3 citan a la misma persona/,
    ],
    [
      "se ofrece un día excluido",
      () => plan.pedido.diasSinOferta.push("2027-03-25"),
      /ese día no se ofrece/,
    ],
  ])("rechaza el plan si %s", async (_, romper, problema) => {
    romper();
    expect((await validarPlan(club, plan)).join("\n")).toMatch(problema);
  });

  it("rechaza una serie de liga entre semana", async () => {
    const liga = await clubConTurnos(
      ...[1, 2, 3].map((c) => `27/3 c${c} 15:00-16:30 liga Damas A: Drop vs Slice`),
    );
    const p = {
      ...pedido("", ""),
      lluvias: [{ fecha: "2027-03-27", desde: "15:00", hasta: "16:00" }],
    };
    plan = await calcularPlan(liga, p, HOY);
    expect(await validarPlan(liga, plan)).toEqual([]);
    mover(0, { fecha: "2027-03-29" });
    expect(await validarPlan(liga, plan)).toEqual([expect.stringMatching(/sábado o domingo/)]);
  });
});
