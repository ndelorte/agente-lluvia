import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import * as z from "zod";
import { correrAgente } from "./agente.ts";
import { personaEnTerminal, revisarYGuardar } from "./aprobacion.ts";
import { type Club, conectarClub, MCP_CLUB } from "./club.ts";
import { describir, type Propuesta } from "./propuesta.ts";
import { guardarCorrida, leerPropuesta, nuevoId } from "./registro.ts";

const CORRIDAS = fileURLToPath(new URL("../corridas", import.meta.url));
const SALIDAS = fileURLToPath(new URL("../salidas", import.meta.url));
/** Los turnos de ejemplo son de marzo de 2027: el "hoy" también es de ejemplo. */
const HOY_DE_EJEMPLO = "2027-03-22";
const PREGUNTAS_MAXIMAS = 3;

const USO = `Uso:
  npm run agente -- "el miércoles llueve de 18 a 21" [--hoy 2027-03-22]
  npm run revisar -- <id de la corrida>`;

async function proponer(avisoInicial: string, hoy: string, club: Club): Promise<Propuesta | null> {
  const persona = personaEnTerminal();
  let aviso = avisoInicial;
  for (let i = 0; i < PREGUNTAS_MAXIMAS; i++) {
    console.log("Armando la propuesta (suele tardar menos de un minuto)...\n");
    const id = nuevoId();
    const corrida = await correrAgente(aviso, hoy, club, MCP_CLUB);
    const propuesta = guardarCorrida(CORRIDAS, id, aviso, hoy, corrida);
    console.log(`Registro: corridas/${id}/registro.md\n`);
    if (propuesta) return propuesta;
    if (corrida.final.tipo === "falla") throw new Error(corrida.final.motivo);
    if (corrida.final.tipo === "consulta") {
      const { pregunta } = corrida.final;
      console.log(`El agente pregunta: ${pregunta.replace(/[^\P{C}\n]/gu, " ")}`);
      const respuesta = await persona?.preguntar("Tu respuesta (vacía para salir): ");
      if (!respuesta?.trim()) return null;
      aviso += `\n\nVos preguntaste: ${pregunta}\nRespuesta: ${respuesta.trim()}`;
    }
  }
  console.log("Demasiadas preguntas. Probá con un aviso más completo.");
  return null;
}

async function revisar(propuesta: Propuesta, club: Club) {
  const persona = personaEnTerminal();
  if (!persona) {
    console.log(describir(propuesta));
    console.log(
      `\nQueda pendiente: solo se aprueba desde una terminal interactiva, con\n  npm run revisar -- ${propuesta.id}`,
    );
    return;
  }
  const r = await revisarYGuardar(propuesta, club, persona, SALIDAS);
  if (r.estado === "guardada") {
    console.log(`\nGuardado en salidas/${propuesta.id}/ (${r.aprobados.length} aprobados).`);
    console.log("No se mandó ningún aviso ni se cambió ningún turno: eso lo hacés vos.");
  } else if (r.estado === "rechazada") {
    console.log("\nRechazada. No se guardó nada.");
  } else {
    console.log(`\nNo se guardó nada. ${r.motivo}`);
  }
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
