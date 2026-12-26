import { describe, expect, it } from "vitest";
import { calcularPlan, type Pedido } from "../src/dominio/plan.ts";
import {
  franja,
  personas,
  plazoEnDias,
  REGLAS,
  type TipoReubicable,
} from "../src/dominio/reglas.ts";
import { fechaLarga, sumarDias } from "../src/dominio/tiempo.ts";
import { clubConTurnos, clubDe, HOY, pedido } from "./ayudas.ts";

async function calcular(turnos: string[], p: Pedido) {
  const { casos } = await calcularPlan(await clubConTurnos(...turnos), p, HOY);
  return casos.map((c) => ({
    id: c.id,
    estado: c.estado,
    nuevo: c.nuevo && `${fechaLarga(c.nuevo.fecha)} ${c.nuevo.desde} c${c.nuevo.canchas.join("+")}`,
  }));
}

describe("fechas y franjas", () => {
  it("nombra el día y cruza de mes", () => {
    expect(fechaLarga("2027-03-24")).toBe("miércoles 24/3");
    expect(sumarDias("2027-03-31", 1)).toBe("2027-04-01");
  });

  it("la tarde empieza a las 13 y la noche a las 18", () => {
    expect([12.5, 13, 17.5, 18].map((h) => franja(h * 60))).toEqual([
      "mañana",
      "tarde",
      "tarde",
      "noche",
    ]);
  });
});

describe("turnos afectados", () => {
  it("cuenta la lluvia más dos horas de secado, sin los que terminan o empiezan justo", async () => {
    const casos = await calcular(
      [
        "24/3 c1 17:00-18:00 fijo Termina Justo",
        "24/3 c2 17:30-18:30 fijo Se Moja",
        "24/3 c3 20:30-21:30 fijo Sigue Mojada",
        "24/3 c4 21:00-22:00 fijo Ya Seca",
      ],
      pedido("18:00", "19:00"),
    );
    expect(casos.map((c) => c.id)).toEqual(["P2", "P3"]);
  });

  it("no avisa por una cancha en mantenimiento", async () => {
    const turnos = ["24/3 c1 18:00-19:00 fuera_de_servicio Mantenimiento"];
    expect(await calcular(turnos, pedido("18:00", "19:00"))).toEqual([]);
  });

  it("una serie de liga es un solo caso con sus tres canchas", async () => {
    const plan = await calcularPlan(
      await clubDe("ejemplo"),
      {
        lluvias: [{ fecha: "2027-03-27", desde: "13:30", hasta: "14:00" }],
        diasSinOferta: [],
        yaResueltos: [],
      },
      HOY,
    );
    const serie = plan.casos.find((c) => c.id === "T0521");
    expect(serie?.turnos).toEqual(["T0521", "T0522", "T0523"]);
    expect(serie?.nuevo?.fecha).toBe("2027-03-28");
    expect(serie?.nuevo?.canchas).toHaveLength(3);
  });
});

describe("lugar nuevo", () => {
  it("elige el día más cercano, la misma hora y la misma cancha", async () => {
    expect(
      await calcular(["24/3 c3 18:00-19:30 fijo Ana Ceibo"], pedido("18:00", "22:00")),
    ).toEqual([{ id: "P1", estado: "reubicado", nuevo: "jueves 25/3 18:00 c3" }]);
  });

  it("puede ser el mismo día, más tarde y con la cancha seca", async () => {
    expect(
      await calcular(["24/3 c3 18:00-19:00 fijo Ana Ceibo"], pedido("17:00", "18:30")),
    ).toEqual([{ id: "P1", estado: "reubicado", nuevo: "miércoles 24/3 20:30 c3" }]);
  });

  it("nunca ofrece una hora anterior del mismo día", async () => {
    const [caso] = await calcular(["24/3 c3 21:30-22:30 fijo Ana Ceibo"], pedido("21:00", "22:00"));
    expect(caso?.nuevo).toBe("jueves 25/3 21:30 c3");
  });

  it("no ofrece los días excluidos ni los que también llueve", async () => {
    const lluvias = ["2027-03-24", "2027-03-26"].map((fecha) => ({
      fecha,
      desde: "18:00",
      hasta: "21:00",
    }));
    const [caso] = await calcular(["24/3 c1 18:00-19:00 fijo Ana Ceibo"], {
      lluvias,
      diasSinOferta: ["2027-03-25"],
      yaResueltos: [],
    });
    expect(caso?.nuevo).toBe("sábado 27/3 18:00 c1");
  });

  it("no cita a un profesor en dos canchas a la vez", async () => {
    const [caso] = await calcular(
      [
        "24/3 c1 18:00-19:30 clase_grupal Profe Uno, grupo de adultos",
        "25/3 c2 18:00-19:00 clase_particular Profe Uno con Ana Ceibo",
      ],
      pedido("18:00", "22:00"),
    );
    expect(caso?.nuevo).toBe("jueves 25/3 19:00 c1");
  });
});

describe("prioridad", () => {
  /** Las cuatro canchas ocupadas de noche del 25 al 31, salvo una hora el jueves. */
  const lleno = Array.from({ length: 7 }, (_, i) => 25 + i).flatMap((d) =>
    [1, 2, 3, 4].map((c) =>
      d === 25 && c === 1
        ? "25/3 c1 19:00-23:00 torneo Interno"
        : `${d}/3 c${c} 18:00-23:00 torneo Interno`,
    ),
  );

  it("el único lugar es para el fijo y el resto queda sin lugar", async () => {
    const casos = await calcular(
      [
        "24/3 c1 18:00-19:00 del_dia Turno Suelto",
        "24/3 c2 18:00-19:00 clase_particular Profe Uno con Ana Ceibo",
        "24/3 c3 18:00-19:00 fijo Turno Fijo",
        ...lleno,
      ],
      pedido("18:00", "22:00"),
    );
    expect(casos).toEqual([
      { id: "P1", estado: "sin_lugar", nuevo: null },
      { id: "P2", estado: "sin_lugar", nuevo: null },
      { id: "P3", estado: "reubicado", nuevo: "jueves 25/3 18:00 c1" },
    ]);
  });

  it("un turno ya resuelto no ocupa el lugar", async () => {
    const casos = await calcular(
      ["24/3 c1 18:00-19:00 del_dia Turno Suelto", "24/3 c3 18:00-19:00 fijo Turno Fijo", ...lleno],
      pedido("18:00", "22:00", { yaResueltos: ["P2"] }),
    );
    expect(casos.map((c) => c.estado)).toEqual(["reubicado", "ya_resuelto"]);
  });
});

describe("reglas del club", () => {
  it("la liga tiene 14 días de plazo y el resto, 7", () => {
    expect(plazoEnDias("liga")).toBe(14);
    expect(plazoEnDias("torneo")).toBe(7);
    expect(plazoEnDias("fijo")).toBe(7);
  });

  it("eligen primero la liga y los torneos, después fijos, clases y sueltos", () => {
    const { liga, torneo, fijo, clase_particular, clase_grupal, del_dia } = REGLAS.prioridad;
    expect(torneo).toBe(liga);
    expect(liga).toBeLessThan(fijo);
    expect(fijo).toBeLessThan(clase_particular);
    expect(clase_grupal).toBe(clase_particular);
    expect(clase_particular).toBeLessThan(del_dia);
  });

  it("reconoce a cada persona de un turno", () => {
    const de = (tipo: TipoReubicable, titular: string) => personas({ tipo, titular });
    expect(de("clase_particular", "Profe Uno con Ana Ceibo")).toEqual(["Profe Uno", "Ana Ceibo"]);
    expect(de("clase_grupal", "Profe Uno, grupo de adultos")).toEqual(["Profe Uno"]);
    expect(de("torneo", "Primera, final: Ana Ceibo vs Teo Sauce")).toEqual([
      "Ana Ceibo",
      "Teo Sauce",
    ]);
    expect(de("liga", "Damas A: Drop vs Slice")).toEqual(["Damas A: Drop vs Slice"]);
  });
});

describe("casos raros", () => {
  it("un torneo de cinco horas queda sin lugar, pero no deja sin lugar al resto", async () => {
    const turnos = ["24/3 c1 17:00-22:00 torneo Interno", "24/3 c2 18:00-19:00 fijo Ana Ceibo"];
    const plan = await calcularPlan(await clubConTurnos(...turnos), pedido("18:00", "22:00"), HOY);
    expect(plan.casos.map((c) => c.estado)).toEqual(["sin_lugar", "reubicado"]);
    expect(plan.diasSinDatos).toEqual([]);
  });

  it("no cita a un alumno a la hora de su propio turno", async () => {
    const [caso] = await calcular(
      [
        "24/3 c1 18:00-19:00 fijo Ana Ceibo",
        "25/3 c2 18:00-19:00 clase_particular Profe Uno con Ana Ceibo",
      ],
      pedido("18:00", "22:00"),
    );
    expect(caso?.nuevo).toBe("jueves 25/3 19:00 c1");
  });

  it("acepta una lluvia que no empieza en punto ni y media", async () => {
    const casos = await calcular(["24/3 c1 20:30-21:30 fijo Ana Ceibo"], pedido("18:15", "18:45"));
    expect(casos).toHaveLength(1);
  });

  it("si las canchas de una serie duran distinto, vale la más larga", async () => {
    const plan = await calcularPlan(
      await clubConTurnos(
        "27/3 c1 14:00-15:30 liga Damas A: Drop vs Slice",
        "27/3 c2 14:00-16:00 liga Damas A: Drop vs Slice",
        "27/3 c3 14:00-15:30 liga Damas A: Drop vs Slice",
      ),
      { ...pedido("", ""), lluvias: [{ fecha: "2027-03-27", desde: "14:00", hasta: "18:00" }] },
      HOY,
    );
    expect(plan.casos.map((c) => c.nuevo?.hasta)).toEqual(["16:00"]);
  });
});

describe("pedidos que no se pueden calcular", () => {
  const club = clubDe("ejemplo");
  it.each([
    ["una hora al revés", pedido("21:00", "18:00"), /termina antes de empezar/],
    [
      "un turno que no está afectado",
      pedido("18:00", "21:00", { yaResueltos: ["T0001"] }),
      /T0001/,
    ],
  ])("%s", async (_, p, mensaje) => {
    await expect(calcularPlan(await club, p, HOY)).rejects.toThrow(mensaje);
  });

  it("una fecha que ya pasó o sin datos", async () => {
    const el = (fecha: string) => ({
      ...pedido("", ""),
      lluvias: [{ fecha, desde: "18:00", hasta: "19:00" }],
    });
    await expect(calcularPlan(await club, el("2027-03-21"), HOY)).rejects.toThrow(/ya pasó/);
    await expect(calcularPlan(await club, el("2027-04-10"), HOY)).rejects.toThrow(/No hay turnos/);
  });

  it("los días del plazo sin datos quedan anotados", async () => {
    const p = {
      ...pedido("", ""),
      lluvias: [{ fecha: "2027-04-03", desde: "09:00", hasta: "10:00" }],
    };
    const plan = await calcularPlan(await club, p, HOY);
    expect(plan.diasSinDatos.map((d) => d.fecha)).toContain("2027-04-10");
  });
});
