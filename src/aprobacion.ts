/**
 * El único lugar del programa que "ejecuta": guarda el plan aprobado y los avisos. La función que
 * escribe no se exporta, así que solo se llega a ella después de mostrarle la propuesta a una
 * persona y de que esa persona la apruebe. El módulo del agente no importa este archivo.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { setTimeout } from "node:timers/promises";
import type { Club } from "./club.ts";
import { validarPlan } from "./dominio/validar.ts";
import { describir, type Propuesta, revisarMensajes } from "./propuesta.ts";

/** Quien aprueba. En los tests se reemplaza por respuestas escritas de antemano. */
export interface Persona {
  mostrar: (texto: string) => void;
  /** Devuelve null si no hay respuesta, por ejemplo si se cierra la terminal. */
  preguntar: (pregunta: string) => Promise<string | null>;
}

export type Resultado =
  | { estado: "guardada"; carpeta: string; aprobados: string[] }
  | { estado: "rechazada" }
  | { estado: "pendiente"; motivo: string };

/**
 * Tira lo que se haya tecleado antes de la pregunta. Sin esto, un "aprobar" escrito mientras el
 * agente trabajaba aprobaría una propuesta que nadie llegó a leer.
 */
async function descartarLoTecleado() {
  const { stdin } = process;
  const nada = () => undefined;
  stdin.setRawMode(true);
  stdin.on("data", nada);
  await setTimeout(100);
  stdin.off("data", nada);
  stdin.pause();
  stdin.setRawMode(false);
}

/** Solo una terminal interactiva cuenta como persona: un texto entubado no contesta nada. */
export const personaEnTerminal: Persona = {
  mostrar: (texto) => {
    console.log(texto);
  },
  preguntar: async (pregunta) => {
    if (!process.stdin.isTTY || !process.stdout.isTTY) return null;
    await descartarLoTecleado();
    const consola = createInterface({ input: process.stdin, output: process.stdout });
    const cierre = new Promise<null>((listo) => {
      consola.once("close", () => {
        listo(null);
      });
    });
    try {
      return await Promise.race([consola.question(pregunta), cierre]);
    } finally {
      consola.close();
    }
  },
};

export async function revisarYGuardar(
  propuesta: Propuesta,
  club: Club,
  persona: Persona,
  carpetaSalidas: string,
): Promise<Resultado> {
  // Lo que se muestra es lo mismo que se guarda, aunque alguien toque el objeto mientras tanto.
  const fija = structuredClone(propuesta);
  if (existsSync(join(carpetaSalidas, fija.id))) {
    return { estado: "pendiente", motivo: "Esta propuesta ya se aprobó antes." };
  }
  const antes = await controlar(fija, club);
  if (antes.length > 0) return { estado: "pendiente", motivo: antes.join("\n") };

  persona.mostrar(describir(fija));
  if (fija.plan.casos.length === 0)
    return { estado: "pendiente", motivo: "No hay nada para aprobar." };

  const aprobados = await decidir(fija, persona);
  if (aprobados === null)
    return {
      estado: "pendiente",
      motivo: `Queda pendiente. Se aprueba desde una terminal interactiva, con\n  npm run revisar -- ${fija.id}`,
    };
  if (aprobados.length === 0) return { estado: "rechazada" };

  // Entre que se armó y que se aprobó, alguien pudo haber ocupado un lugar.
  const despues = await controlar(fija, club);
  if (despues.length > 0) return { estado: "pendiente", motivo: despues.join("\n") };
  return { estado: "guardada", carpeta: guardar(fija, aprobados, carpetaSalidas), aprobados };
}

async function controlar(propuesta: Propuesta, club: Club): Promise<string[]> {
  return [
    ...(await validarPlan(club, propuesta.plan)),
    ...revisarMensajes(propuesta.plan, propuesta.mensajes),
  ];
}

/** Ids aprobados; una lista vacía es un rechazo y null, que no contestó. */
async function decidir({ plan }: Propuesta, persona: Persona): Promise<string[] | null> {
  for (;;) {
    const respuesta = await persona.preguntar(
      '\nEscribí "aprobar" (todo), "aprobar 1,3" (solo esos) o "rechazar": ',
    );
    if (respuesta === null) return null;
    const texto = respuesta.trim().toLowerCase();
    if (texto === "rechazar") return [];
    if (texto === "aprobar") return plan.casos.map((c) => c.id);
    const numeros = /^aprobar\s+(\d+(?:\s*,\s*\d+)*)$/.exec(texto)?.[1]?.split(",").map(Number);
    const elegidos = numeros?.map((n) => plan.casos[n - 1]);
    if (elegidos?.every((c) => c !== undefined)) return [...new Set(elegidos.map((c) => c.id))];
    persona.mostrar("No entendí. No se guardó nada.");
  }
}

function guardar(propuesta: Propuesta, aprobados: string[], carpetaSalidas: string): string {
  const carpeta = join(carpetaSalidas, propuesta.id);
  mkdirSync(carpetaSalidas, { recursive: true });
  // Si la carpeta ya existe, falla: no pisa una aprobación anterior.
  mkdirSync(carpeta);

  const casos = propuesta.plan.casos.map((c) => ({ ...c, aprobado: aprobados.includes(c.id) }));
  const plan = { ...propuesta.plan, aviso: propuesta.aviso, casos };
  writeFileSync(join(carpeta, "plan-aprobado.json"), `${JSON.stringify(plan, null, 2)}\n`);

  const avisos = casos.flatMap((c) => {
    const mensaje = propuesta.mensajes.find((m) => m.caso === c.id);
    return c.aprobado && mensaje ? [`## ${c.titular} (${c.id})\n\n${mensaje.texto}\n`] : [];
  });
  writeFileSync(
    join(carpeta, "mensajes.md"),
    `# Avisos aprobados\n\nEl programa no los manda: hay que enviarlos a mano.\n\n${avisos.join("\n")}`,
  );
  return carpeta;
}
