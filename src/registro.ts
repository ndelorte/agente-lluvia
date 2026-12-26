import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Corrida } from "./agente.ts";
import { describir, esquemaPropuesta, type Propuesta } from "./propuesta.ts";

export function nuevoId(ahora = new Date()): string {
  return ahora.toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-");
}

function formatear(texto: string): string {
  try {
    return JSON.stringify(JSON.parse(texto), null, 2);
  } catch {
    return texto;
  }
}

/** Registro para leer: qué herramientas usó, con qué datos, qué le contestaron y qué propuso. */
export function registroLegible(id: string, aviso: string, hoy: string, corrida: Corrida): string {
  const { final, pasos, uso } = corrida;
  // Cerco de cuatro acentos: un dato con tres no puede cerrar el bloque.
  const bloque = (texto: string, tipo = "") => `\`\`\`\`${tipo}\n${texto}\n\`\`\`\``;
  const partes = [
    `# Corrida ${id}`,
    `Hoy: ${hoy}`,
    `Aviso:\n\n${bloque(aviso)}`,
    ...pasos.map((p, i) =>
      [
        `## Paso ${i + 1}: ${p.herramienta.replace(/^mcp__\w+?__/, "")}${p.error ? " (error)" : ""}`,
        `Datos:\n\n${bloque(JSON.stringify(p.datos, null, 2), "json")}`,
        `Respuesta:\n\n${bloque(formatear(p.respuesta))}`,
      ].join("\n\n"),
    ),
    "## Resultado",
  ];
  if (final.tipo === "propuesta") partes.push(bloque(describir({ id, aviso, ...final })));
  if (final.tipo === "consulta") partes.push(`Preguntó:\n\n${bloque(final.pregunta)}`);
  if (final.tipo === "falla") partes.push(`Falló:\n\n${bloque(final.motivo)}`);
  if (uso) {
    partes.push(
      `Modelo ${uso.modelo}, ${uso.segundos} s, ${uso.tokensEntrada} tokens de entrada y ${uso.tokensSalida} de salida.`,
    );
  }
  return `${partes.join("\n\n")}\n`;
}

/** Guarda el registro y, si hubo, la propuesta pendiente de revisión. */
export function guardarCorrida(
  carpetaCorridas: string,
  id: string,
  aviso: string,
  hoy: string,
  corrida: Corrida,
): Propuesta | null {
  const carpeta = join(carpetaCorridas, id);
  mkdirSync(carpeta, { recursive: true });
  writeFileSync(join(carpeta, "registro.md"), registroLegible(id, aviso, hoy, corrida));
  if (corrida.final.tipo !== "propuesta") return null;
  const { plan, mensajes } = corrida.final;
  const propuesta: Propuesta = { id, aviso, plan, mensajes };
  writeFileSync(join(carpeta, "propuesta.json"), `${JSON.stringify(propuesta, null, 2)}\n`);
  return propuesta;
}

/** Deja asentado en el registro qué decidió la persona. */
export function anotarDecision(carpetaCorridas: string, id: string, decision: string) {
  appendFileSync(join(carpetaCorridas, id, "registro.md"), `\n## Decisión\n\n${decision}\n`);
}

export function leerPropuesta(carpetaCorridas: string, id: string): Propuesta {
  const { shape } = esquemaPropuesta;
  const archivo = join(carpetaCorridas, id, "propuesta.json");
  if (!shape.id.safeParse(id).success || !existsSync(archivo)) {
    throw new Error(`No hay una propuesta guardada con el id "${id}".`);
  }
  return esquemaPropuesta.parse(JSON.parse(readFileSync(archivo, "utf8")));
}
