/**
 * Corre los casos con el agente y con la referencia sin IA, y guarda cada respuesta.
 *
 *     npm run evaluar -- ajuste
 *     npm run evaluar -- medicion 3
 *
 * Usa el límite de la suscripción de Claude de quien lo corre. Si se corta, al volver a correrlo
 * sigue desde donde quedó.
 */
import { appendFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { type Corrida, correrAgente } from "../src/agente.ts";
import { conectarClub, type ServidorClub } from "../src/club.ts";
import { CASOS, type CasoDeEvaluacion, HOY } from "./casos.ts";
import type { Escenario } from "./escenarios.ts";
import { corregirFila, type Fila, leerFilas, RESULTADOS, type Sistema } from "./informe.ts";
import { correrReferencia } from "./referencia.ts";

const A_LA_VEZ = 4;

const servidorDe = (escenario: Escenario): ServidorClub => ({
  command: process.execPath,
  args: [fileURLToPath(new URL("servidor.ts", import.meta.url)), escenario],
});

async function correrCaso(caso: CasoDeEvaluacion, sistema: Sistema): Promise<Corrida> {
  const servidor = servidorDe(caso.escenario);
  const { club, cerrar } = await conectarClub(servidor);
  try {
    return sistema === "agente"
      ? await correrAgente(caso.aviso, HOY, club, servidor)
      : await correrReferencia(caso.aviso, HOY, club);
  } finally {
    await cerrar();
  }
}

const [grupo, repeticiones = "1"] = process.argv.slice(2);
if (grupo !== "ajuste" && grupo !== "medicion") {
  console.error("Uso: npm run evaluar -- ajuste|medicion [repeticiones]");
  process.exit(2);
}
mkdirSync(RESULTADOS, { recursive: true });
const archivo = new URL(`${grupo}.jsonl`, RESULTADOS);
const hechas = existsSync(archivo) ? leerFilas(grupo) : [];

const pendientes: { caso: CasoDeEvaluacion; sistema: Sistema; repeticion: number }[] = [];
for (const caso of CASOS.filter((c) => c.grupo === grupo)) {
  // La referencia siempre contesta lo mismo: alcanza con una vez.
  pendientes.push({ caso, sistema: "referencia", repeticion: 1 });
  for (let r = 1; r <= Number(repeticiones); r++) {
    pendientes.push({ caso, sistema: "agente", repeticion: r });
  }
}
const cola = pendientes.filter(
  (p) =>
    !hechas.some(
      (h) => h.caso === p.caso.id && h.sistema === p.sistema && h.repeticion === p.repeticion,
    ),
);
console.log(`${cola.length} corridas pendientes de ${pendientes.length}.`);

const trabajar = async () => {
  for (let p = cola.shift(); p; p = cola.shift()) {
    const { final, pasos, uso } = await correrCaso(p.caso, p.sistema);
    const fila: Fila = {
      caso: p.caso.id,
      sistema: p.sistema,
      repeticion: p.repeticion,
      final,
      pasos: pasos.map(({ herramienta, datos, error, respuesta }) => ({
        herramienta,
        ...(error && { error: respuesta, datos }),
      })),
      uso,
    };
    appendFileSync(archivo, `${JSON.stringify(fila)}\n`);
    const errores = await corregirFila(fila);
    console.log(`${p.caso.id} ${p.sistema} ${p.repeticion}: ${errores.join("; ") || "bien"}`);
  }
};
await Promise.all(Array.from({ length: A_LA_VEZ }, trabajar));
