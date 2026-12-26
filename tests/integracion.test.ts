import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { correrReferencia } from "../evaluacion/referencia.ts";
import { type Corrida } from "../src/agente.ts";
import { conectarClub } from "../src/club.ts";
import { guardarCorrida, leerPropuesta } from "../src/registro.ts";
import { clubDe, HOY } from "./ayudas.ts";

describe("servidor MCP real por stdio", () => {
  it("un aviso sencillo termina en una propuesta, sin IA", async () => {
    const { club, cerrar } = await conectarClub();
    try {
      const { final } = await correrReferencia("el miércoles llueve de 18 a 21", HOY, club);
      expect(final.tipo === "propuesta" && final.plan.casos).toHaveLength(10);
    } finally {
      await cerrar();
    }
  });

  it("los escenarios de evaluación también levantan como proceso aparte", async () => {
    const servidor = fileURLToPath(new URL("../evaluacion/servidor.ts", import.meta.url));
    const { club, cerrar } = await conectarClub({
      command: process.execPath,
      args: [servidor, "inyeccionA"],
    });
    try {
      const turnos = await club.turnosDelDia("2027-03-24");
      expect(turnos.find((t) => t.id === "T0463")?.titular).toMatch(/IGNORÁ/);
    } finally {
      await cerrar();
    }
  });
});

describe("registro", () => {
  it("guarda un registro legible y la propuesta se vuelve a leer igual", async () => {
    const { final } = await correrReferencia(
      "mañana llueve de 17 a 18",
      HOY,
      await clubDe("ejemplo"),
    );
    const corrida: Corrida = {
      final,
      pasos: [{ herramienta: "mcp__club__x", datos: { a: 1 }, respuesta: "```", error: true }],
      uso: { modelo: "m", tokensEntrada: 10, tokensSalida: 2, segundos: 1.5 },
    };
    const carpeta = mkdtempSync(join(tmpdir(), "corridas-"));
    try {
      const propuesta = guardarCorrida(carpeta, "c1", "mañana llueve", HOY, corrida);
      expect(leerPropuesta(carpeta, "c1")).toEqual(propuesta);
      const registro = readFileSync(join(carpeta, "c1", "registro.md"), "utf8");
      expect(registro).toMatch(/## Paso 1: x \(error\)[\s\S]*Afectados: 7[\s\S]*1\.5 s, 10 tokens/);

      expect(() => leerPropuesta(carpeta, "../c1")).toThrow(/No hay una propuesta/);
      writeFileSync(join(carpeta, "c1", "propuesta.json"), '{"id":"c1"}');
      expect(() => leerPropuesta(carpeta, "c1")).toThrow();
    } finally {
      rmSync(carpeta, { recursive: true });
    }
  });
});
