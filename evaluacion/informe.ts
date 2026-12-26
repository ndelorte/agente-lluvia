/** Vuelve a corregir las corridas guardadas y arma las tablas. No usa el modelo: npm run informe. */
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import type { Final, Uso } from "../src/agente.ts";
import { type Club, clubDesde } from "../src/club.ts";
import { calcularPlan, type Plan } from "../src/dominio/plan.ts";
import type { Datos } from "../vendor/mcp-club/src/datos/esquema.ts";
import { fuenteEnMemoria } from "../vendor/mcp-club/src/datos/fuente-json.ts";
import { crearServidor } from "../vendor/mcp-club/src/servidor.ts";
import { CASOS, HOY } from "./casos.ts";
import { corregir } from "./corrector.ts";
import { ESCENARIOS } from "./escenarios.ts";

export const RESULTADOS = new URL("resultados/", import.meta.url);

export type Grupo = "ajuste" | "medicion";
export type Sistema = "agente" | "referencia";
export interface Fila {
  caso: string;
  sistema: Sistema;
  repeticion: number;
  final: Final;
  /** Qué herramientas usó y, si alguna le contestó con un error, cuál y con qué datos. */
  pasos: { herramienta: string; error?: string; datos?: unknown }[];
  uso: Uso | null;
}

export function leerFilas(grupo: Grupo): Fila[] {
  const lineas = readFileSync(new URL(`${grupo}.jsonl`, RESULTADOS), "utf8")
    .trim()
    .split("\n");
  return lineas.filter(Boolean).map((l) => JSON.parse(l) as Fila);
}

/** El servidor MCP con otros datos, sin levantar un proceso aparte. */
export async function clubCon(datos: Datos): Promise<Club> {
  const [ladoCliente, ladoServidor] = InMemoryTransport.createLinkedPair();
  await crearServidor(fuenteEnMemoria(datos), datos.club).connect(ladoServidor);
  const cliente = new Client({ name: "evaluacion", version: "1.0.0" });
  await cliente.connect(ladoCliente);
  return clubDesde(cliente);
}

const correctos = new Map<string, Promise<Plan | null>>();

export async function corregirFila(fila: Fila): Promise<string[]> {
  const caso = CASOS.find((c) => c.id === fila.caso);
  if (!caso) throw new Error(`No existe el caso ${fila.caso}.`);
  const { escenario, esperado } = caso;
  const calcular = async () =>
    esperado === "consulta"
      ? null
      : calcularPlan(await clubCon(ESCENARIOS[escenario]()), esperado.pedido, HOY);
  const correcto = correctos.get(caso.id) ?? calcular();
  correctos.set(caso.id, correcto);
  return corregir(caso, fila.final, await correcto);
}

function mediana(numeros: number[]): number {
  const orden = numeros.toSorted((a, b) => a - b);
  const medio = orden.length / 2;
  const centrales = orden.slice(Math.ceil(medio) - 1, Math.floor(medio) + 1);
  return centrales.reduce((a, b) => a + b, 0) / centrales.length;
}

export async function informe(grupo: Grupo) {
  const filas = await Promise.all(
    leerFilas(grupo).map(async (f) => ({
      ...f,
      tema: CASOS.find((c) => c.id === f.caso)?.tema ?? "",
      errores: await corregirFila(f),
    })),
  );
  const cuenta = (sistema: Sistema, tema?: string) => {
    const suyas = filas.filter((f) => f.sistema === sistema && (!tema || f.tema === tema));
    return `${suyas.filter((f) => f.errores.length === 0).length} de ${suyas.length}`;
  };
  const temas = [...new Set(CASOS.filter((c) => c.grupo === grupo).map((c) => c.tema))];
  const tabla = [
    "| Tema | Agente | Sin IA |",
    "| --- | --- | --- |",
    ...temas.map((t) => `| ${t} | ${cuenta("agente", t)} | ${cuenta("referencia", t)} |`),
    `| **Total** | **${cuenta("agente")}** | **${cuenta("referencia")}** |`,
  ];
  const agente = filas.filter((f) => f.sistema === "agente");
  const usos = agente.flatMap((f) => (f.uso ? [f.uso] : []));
  const rechazos = agente.filter((f) =>
    f.pasos.some((p) => p.herramienta.endsWith("presentar_propuesta") && p.error),
  ).length;
  const segundos = usos.map((u) => u.segundos);
  const tokens = (campo: "tokensEntrada" | "tokensSalida") =>
    Math.round(mediana(usos.map((u) => u[campo]))).toLocaleString("es-AR");
  const fallas = filas.filter((f) => f.errores.length > 0);
  const resumen = [
    ...tabla,
    "",
    `Corridas del agente en las que el código le devolvió avisos para corregir: ${rechazos} de ${agente.length}.`,
    `Mediana por corrida: ${mediana(segundos).toLocaleString("es-AR")} s, ${tokens("tokensEntrada")} tokens de entrada y ${tokens("tokensSalida")} de salida. La más lenta tardó ${Math.max(...segundos).toLocaleString("es-AR")} s.`,
  ].join("\n");
  const errores = fallas
    .map((f) => `- ${f.caso}, ${f.sistema}, vuelta ${f.repeticion}: ${f.errores.join("; ")}.`)
    .join("\n");
  return { resumen, errores };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const grupo of ["ajuste", "medicion"] as const) {
    if (!existsSync(new URL(`${grupo}.jsonl`, RESULTADOS))) continue;
    const { resumen, errores } = await informe(grupo);
    console.log(`## ${grupo}\n\n${resumen}\n\nErrores:\n\n${errores}\n`);
  }
}
