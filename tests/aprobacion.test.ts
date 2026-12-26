import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as aprobacion from "../src/aprobacion.ts";
import { type Persona, revisarYGuardar } from "../src/aprobacion.ts";
import type { Club } from "../src/club.ts";
import type { Propuesta } from "../src/propuesta.ts";
import { guardarCorrida } from "../src/registro.ts";
import { clubConTurnos, clubDe, HOY, pedido, propuestaPara } from "./ayudas.ts";

const TURNOS = ["24/3 c1 18:00-19:00 fijo Ana Ceibo", "24/3 c2 18:00-19:00 del_dia Teo Sauce"];
let base: string;
let salidas: string;
let club: Club;
let propuesta: Propuesta;

beforeEach(async () => {
  base = mkdtempSync(join(tmpdir(), "aprobacion-"));
  salidas = join(base, "salidas");
  club = await clubConTurnos(...TURNOS);
  propuesta = await propuestaPara(club, pedido("18:00", "22:00"));
});
afterEach(() => {
  rmSync(base, { recursive: true });
});

/** Persona que contesta lo indicado, en orden; después, null (cerró la terminal). */
function persona(...respuestas: string[]) {
  const visto: string[] = [];
  const p: Persona = {
    mostrar: (t) => visto.push(t),
    preguntar: () => Promise.resolve(respuestas.shift() ?? null),
  };
  return { ...p, visto };
}
const revisar = (p: Persona) => revisarYGuardar(propuesta, club, p, salidas);
const correrPrograma = (entrada: string, ...args: string[]) =>
  spawnSync(
    process.execPath,
    [fileURLToPath(new URL("../src/index.ts", import.meta.url)), ...args],
    {
      cwd: base,
      input: entrada,
      encoding: "utf8",
    },
  );
const leer = (archivo: string) => readFileSync(join(salidas, "prueba", archivo), "utf8");

describe("sin aprobación no se guarda nada", () => {
  it.each([
    ["rechaza", ["rechazar"], "rechazada"],
    ["cierra la terminal", [], "pendiente"],
    ["contesta otra cosa", ["", "sí", "ok", "aprobar todo", "aprobar 3", "aprobar 0"], "pendiente"],
  ])("si la persona %s", async (_, respuestas, estado) => {
    const r = await revisar(persona(...respuestas));
    expect(r.estado).toBe(estado);
    expect(existsSync(salidas)).toBe(false);
  });

  it("sin terminal, el programa muestra la propuesta y la deja pendiente", () => {
    const { plan, mensajes } = propuesta;
    guardarCorrida(join(base, "corridas"), "prueba", "llueve", HOY, {
      final: { tipo: "propuesta", plan, mensajes },
      pasos: [],
      uso: null,
    });
    // El programa usa el club de ejemplo, donde esos turnos no existen: ni siquiera la muestra.
    const ajena = correrPrograma("aprobar\n", "--revisar", "prueba");
    expect(ajena.stdout).toMatch(/No se guardó nada\. Falta el turno/);
    expect(ajena.stdout).not.toMatch(/Ana Ceibo \(turno fijo/);
    expect(existsSync(salidas)).toBe(false);
  });

  it("sin terminal, un «aprobar» entubado no aprueba", async () => {
    const real = await propuestaPara(await clubDe("ejemplo"), pedido("10:00", "11:00"));
    guardarCorrida(join(base, "corridas"), "prueba", "llueve", HOY, {
      final: { tipo: "propuesta", plan: real.plan, mensajes: real.mensajes },
      pasos: [],
      uso: null,
    });
    const { stdout } = correrPrograma("aprobar\n", "--revisar", "prueba");
    expect(stdout).toMatch(/Ramiro Tero[\s\S]*No se guardó nada\. Queda pendiente/);
    expect(existsSync(salidas)).toBe(false);
  });

  it("la función que guarda no se exporta", () => {
    expect(Object.keys(aprobacion).sort()).toEqual(["personaEnTerminal", "revisarYGuardar"]);
  });
});

describe("con aprobación", () => {
  it("muestra la propuesta y guarda el plan y los avisos", async () => {
    const p = persona("Aprobar");
    expect(await revisar(p)).toMatchObject({ estado: "guardada", aprobados: ["P1", "P2"] });
    expect(p.visto[0]).toContain("Ana Ceibo");
    expect(readdirSync(join(salidas, "prueba")).sort()).toEqual([
      "mensajes.md",
      "plan-aprobado.json",
    ]);
    expect(leer("mensajes.md")).toContain("Teo Sauce");
  });

  it("si aprueba una parte, los avisos del resto no salen", async () => {
    expect(await revisar(persona("aprobar 2"))).toMatchObject({ aprobados: ["P2"] });
    const plan = JSON.parse(leer("plan-aprobado.json")) as { casos: { aprobado: boolean }[] };
    expect(plan.casos.map((c) => c.aprobado)).toEqual([false, true]);
    expect(leer("mensajes.md")).not.toContain("Ana Ceibo");
  });

  it("guarda lo que se mostró, aunque cambie la propuesta mientras decide", async () => {
    const p = persona();
    p.preguntar = () => {
      for (const m of propuesta.mensajes) m.texto = "Otro texto";
      return Promise.resolve("aprobar");
    };
    await revisar(p);
    expect(leer("mensajes.md")).not.toContain("Otro texto");
  });

  it("no guarda si el lugar se ocupó mientras decidía", async () => {
    const p = persona();
    p.preguntar = async () => {
      club.canchasLibres = (
        await clubConTurnos(...TURNOS, "25/3 c1 18:00-19:00 fijo Otra")
      ).canchasLibres;
      return "aprobar";
    };
    const r = await revisar(p);
    expect(r.estado === "pendiente" && r.motivo).toMatch(/no está libre/);
    expect(existsSync(salidas)).toBe(false);
  });

  it("no pregunta si la propuesta guardada fue alterada", async () => {
    const [caso] = propuesta.plan.casos;
    if (caso?.nuevo) caso.nuevo.canchas = [9];
    const p = persona("aprobar");
    p.preguntar = vi.fn(p.preguntar);
    expect((await revisar(p)).estado).toBe("pendiente");
    expect(p.preguntar).not.toHaveBeenCalled();
  });

  it("una propuesta se aprueba una sola vez", async () => {
    await revisar(persona("aprobar 1"));
    expect(await revisar(persona("aprobar"))).toMatchObject({ estado: "pendiente" });
    expect(leer("mensajes.md")).not.toContain("Teo Sauce");
  });
});
