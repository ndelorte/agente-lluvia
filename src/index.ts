import { resolve } from "node:path";
import { parseArgs } from "node:util";
import * as z from "zod";
import { correrAgente } from "./agente.ts";
import { personaEnTerminal, revisarYGuardar } from "./aprobacion.ts";
import { type Club, conectarClub, MCP_CLUB } from "./club.ts";
import type { Propuesta } from "./propuesta.ts";
import { anotarDecision, guardarCorrida, leerPropuesta, nuevoId } from "./registro.ts";

const CORRIDAS = resolve("corridas");
const SALIDAS = resolve("salidas");
/** Los turnos de ejemplo son de marzo de 2027: el "hoy" también es de ejemplo. */
const HOY_DE_EJEMPLO = "2027-03-22";
const RONDAS_MAXIMAS = 3;

const USO = `Uso:
  npm run agente -- "el miércoles llueve de 18 a 21" [--hoy 2027-03-22]
  npm run revisar -- <id de la corrida>`;

async function proponer(avisoInicial: string, hoy: string, club: Club): Promise<Propuesta | null> {
  let aviso = avisoInicial;
  for (let ronda = 1; ; ronda++) {
    console.log("Armando la propuesta (suele tardar menos de un minuto)...\n");
    const id = nuevoId();
    const corrida = await correrAgente(aviso, hoy, club, MCP_CLUB);
    const propuesta = guardarCorrida(CORRIDAS, id, aviso, hoy, corrida);
    console.log(`Registro: corridas/${id}/registro.md\n`);
    if (corrida.final.tipo === "falla") throw new Error(corrida.final.motivo);
    if (corrida.final.tipo === "propuesta") return propuesta;

    const { pregunta } = corrida.final;
    console.log(`El agente pregunta: ${pregunta.replace(/[^\P{C}\n]/gu, " ")}`);
    if (ronda === RONDAS_MAXIMAS) return null;
    const respuesta = await personaEnTerminal.preguntar("Tu respuesta (vacía para salir): ");
    if (!respuesta?.trim()) return null;
    aviso += `\n\nVos preguntaste: ${pregunta}\nRespuesta: ${respuesta.trim()}`;
  }
}

async function revisar(propuesta: Propuesta, club: Club) {
  const { id } = propuesta;
  const r = await revisarYGuardar(propuesta, club, personaEnTerminal, SALIDAS);
  if (r.estado === "pendiente") {
    console.log(`\nNo se guardó nada. ${r.motivo}`);
    return;
  }
  if (r.estado === "rechazada") {
    anotarDecision(CORRIDAS, id, "Rechazada.");
    console.log("\nRechazada. No se guardó nada.");
    return;
  }
  anotarDecision(CORRIDAS, id, `Aprobados: ${r.aprobados.join(", ")}.`);
  console.log(`\nGuardado en salidas/${id}/ (${r.aprobados.length} aprobados).`);
  console.log(
    "No se mandó ningún aviso ni se cambió ningún turno: eso lo hacés vos. Cargá los cambios antes de otra corrida, porque el agente no sabe qué lugares ya ofreciste.",
  );
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { hoy: { type: "string", default: HOY_DE_EJEMPLO }, revisar: { type: "boolean" } },
});
const texto = positionals.join(" ").trim();
if (!texto || !z.iso.date().safeParse(values.hoy).success) {
  console.error(USO);
  process.exit(2);
}

const { club, cerrar } = await conectarClub();
try {
  const propuesta = values.revisar
    ? leerPropuesta(CORRIDAS, texto)
    : await proponer(texto, values.hoy, club);
  if (propuesta) await revisar(propuesta, club);
} catch (error) {
  console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  await cerrar();
}
