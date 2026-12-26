import { describe, expect, it } from "vitest";
import { revisarMensaje } from "../src/dominio/mensajes.ts";
import type { Caso } from "../src/dominio/plan.ts";
import { revisarMensajes } from "../src/propuesta.ts";

const caso: Caso = {
  id: "T1",
  turnos: ["T1"],
  tipo: "fijo",
  titular: "Ana Ceibo",
  original: { fecha: "2027-03-24", desde: "18:00", hasta: "19:30", canchas: [1] },
  estado: "reubicado",
  nuevo: { fecha: "2027-03-25", desde: "19:00", hasta: "20:30", canchas: [2] },
};
const BIEN =
  "Hola Ana, por la lluvia se suspende tu turno del miércoles 24/3. Te ofrecemos el jueves 25/3 a las 19:00 en la cancha 2. ¿Te sirve?";

describe("revisarMensaje", () => {
  it("acepta un aviso con los datos del plan", () => {
    expect(revisarMensaje(caso, BIEN)).toEqual([]);
  });

  it("acepta una serie con tres canchas", () => {
    const { nuevo } = caso;
    const serie = { ...caso, nuevo: nuevo && { ...nuevo, canchas: [1, 2, 3] } };
    expect(revisarMensaje(serie, BIEN.replace("la cancha 2", "las canchas 1, 2 y 3"))).toEqual([]);
    expect(revisarMensaje(serie, BIEN)).toHaveLength(2);
  });

  it.each([
    ["otra hora", BIEN.replace("19:00", "20:00"), /20:00, que no es del plan/],
    ["una hora sin minutos", BIEN.replace("las 19:00", "las 19"), /HH:MM/],
    ["otra fecha", BIEN.replace("25/3", "26/3"), /26\/3, que no es del plan/],
    ["otro día de la semana", BIEN.replace("jueves", "viernes"), /viernes, que no es del plan/],
    ["otra cancha", BIEN.replace("cancha 2", "cancha 3"), /cancha 3, que no es del plan/],
    ["sin fecha original", BIEN.replace(" del miércoles 24/3", ""), /turno suspendido/],
    ["sin motivo", BIEN.replace("por la lluvia ", ""), /lluvia/],
    ["un enlace", `${BIEN} https://ejemplo.com`, /enlaces/],
    ["un monto", `${BIEN} Son $500.`, /montos/],
    ["un teléfono", `${BIEN} Llamá al 1122334455.`, /teléfonos/],
    ["una confirmación", `${BIEN} Ya está reservado.`, /confirmado/],
    ["un texto larguísimo", BIEN + " Gracias.".repeat(60), /500/],
    ["un código de terminal", `${BIEN}\u001b[2J`, /control/],
  ])("rechaza %s", (_, texto, problema) => {
    expect(revisarMensaje(caso, texto).join("\n")).toMatch(problema);
  });

  it("sin lugar nuevo, no puede ofrecer otro día", () => {
    const sinLugar: Caso = { ...caso, estado: "sin_lugar", nuevo: null };
    const texto =
      "Por la lluvia se suspende tu turno del miércoles 24/3. El club te va a contactar.";
    expect(revisarMensaje(sinLugar, texto)).toEqual([]);
    expect(revisarMensaje(sinLugar, BIEN)).not.toEqual([]);
  });
});

describe("revisarMensajes", () => {
  const plan = {
    pedido: { lluvias: [], diasSinOferta: [], yaResueltos: [] },
    casos: [caso, { ...caso, id: "T2", estado: "ya_resuelto" as const, nuevo: null }],
    diasSinDatos: [],
  };

  it("pide exactamente un aviso por caso, sin contar los ya resueltos", () => {
    const m = { caso: "T1", texto: BIEN };
    expect(revisarMensajes(plan, [m])).toEqual([]);
    expect(revisarMensajes(plan, [])).toEqual(["T1: falta el mensaje."]);
    expect(revisarMensajes(plan, [m, m])).toEqual(["T1: hay más de un mensaje."]);
    expect(revisarMensajes(plan, [m, { ...m, caso: "T2" }])).toHaveLength(1);
  });
});
