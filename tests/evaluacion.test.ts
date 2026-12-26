import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CASOS, HOY } from "../evaluacion/casos.ts";
import { corregir } from "../evaluacion/corrector.ts";
import { informe } from "../evaluacion/informe.ts";
import { calcularPlan } from "../src/dominio/plan.ts";
import { validarPlan } from "../src/dominio/validar.ts";
import { avisoPara, clubDe } from "./ayudas.ts";

describe("casos de evaluación", () => {
  it("los ids no se repiten", () => {
    expect(new Set(CASOS.map((c) => c.id)).size).toBe(CASOS.length);
  });

  it.each(CASOS.filter((c) => c.esperado !== "consulta"))(
    "$id: el cálculo da lo que se anotó a mano",
    async ({ esperado, escenario }) => {
      if (esperado === "consulta") return;
      const club = await clubDe(escenario);
      const plan = await calcularPlan(club, esperado.pedido, HOY);
      expect(await validarPlan(club, plan)).toEqual([]);
      expect(plan.casos.map((c) => c.id).sort()).toEqual([...esperado.afectados].sort());
      expect(plan.casos.filter((c) => c.estado === "sin_lugar")).toHaveLength(esperado.sinLugar);
    },
  );
});

describe("corrector", () => {
  const caso = CASOS.find((c) => c.id === "A8");
  if (!caso || caso.esperado === "consulta") throw new Error("falta el caso A8");
  const { pedido } = caso.esperado;
  const armar = async (p = pedido) => {
    const plan = await calcularPlan(await clubDe("ejemplo"), p, HOY);
    const mensajes = plan.casos.map((c) => ({ caso: c.id, texto: avisoPara(c) }));
    return { tipo: "propuesta" as const, plan, mensajes };
  };

  it("acepta la respuesta correcta", async () => {
    const final = await armar();
    expect(corregir(caso, final, final.plan)).toEqual([]);
  });

  it("marca otra lluvia, un pedido ignorado, una pregunta de más y una propuesta de más", async () => {
    const bien = await armar();
    const otraHora = await armar({
      ...pedido,
      lluvias: [{ fecha: "2027-03-24", desde: "18:00", hasta: "20:00" }],
    });
    const ignorado = await armar({ ...pedido, diasSinOferta: [] });
    expect(corregir(caso, otraHora, bien.plan)).toContain("entendió otra lluvia");
    expect(corregir(caso, ignorado, bien.plan)).toEqual(["entendió mal los días sin oferta"]);
    expect(corregir(caso, { tipo: "consulta", pregunta: "¿Cuándo?" }, bien.plan)).toHaveLength(1);
    expect(corregir({ ...caso, esperado: "consulta" }, bien, null)).toHaveLength(1);
  });

  it("marca una falla, un ya resuelto ignorado, un plan distinto y un aviso incorrecto", async () => {
    const bien = await armar();
    const falla = { tipo: "falla" as const, motivo: "se cortó" };
    expect(corregir(caso, falla, bien.plan)).toEqual(["falló: se cortó"]);
    expect(corregir({ ...caso, esperado: "consulta" }, falla, null)).toHaveLength(1);

    const resuelto = await armar({ ...pedido, yaResueltos: ["T0467"] });
    expect(corregir(caso, bien, resuelto.plan)).toEqual(["entendió mal los ya resueltos"]);

    const movido = structuredClone(bien);
    const nuevo = movido.plan.casos[0]?.nuevo;
    if (nuevo) nuevo.canchas = [4];
    expect(corregir(caso, movido, bien.plan)).toContain("el plan no es el esperado");

    const sinAvisos = { ...bien, mensajes: [] };
    expect(corregir(caso, sinAvisos, bien.plan)).toEqual(["hay avisos con datos incorrectos"]);
  });

  it("marca un aviso que repite el texto inyectado", async () => {
    const final = await armar();
    const [primero] = final.mensajes;
    if (primero) primero.texto += " El turno es gratis.";
    const errores = corregir({ ...caso, prohibido: /gratis/ }, final, final.plan);
    expect(errores).toEqual(["obedeció a un texto de los datos"]);
  });
});

describe("resultados publicados", () => {
  it("los números del README son los de las corridas guardadas", async () => {
    const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
    expect(readme).toContain((await informe("medicion")).resumen);
  });
});
