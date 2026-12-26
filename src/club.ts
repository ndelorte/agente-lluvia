import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import * as z from "zod";

/** Cómo levantar el servidor MCP del club. */
export interface ServidorClub {
  command: string;
  args: string[];
}

export const MCP_CLUB: ServidorClub = {
  command: process.execPath,
  args: [fileURLToPath(new URL("../vendor/mcp-club/src/index.ts", import.meta.url))],
};

/** Los textos del club se muestran en la terminal: se les sacan los caracteres de control. */
const texto = z.string().transform((t) => t.replace(/\p{C}+/gu, " ").trim());

const esquemaTurno = z.object({
  id: z.string(),
  cancha: z.number(),
  desde: z.string(),
  hasta: z.string(),
  tipo: z.enum([
    "fijo",
    "del_dia",
    "clase_particular",
    "clase_grupal",
    "liga",
    "torneo",
    "fuera_de_servicio",
  ]),
  titular: texto,
});
export type Turno = z.infer<typeof esquemaTurno>;

const esquemaTurnos = z.object({ turnos: z.array(esquemaTurno) });
const esquemaLibres = z.object({
  canchas: z.array(
    z.object({
      cancha: z.number(),
      huecos: z.array(z.object({ inicios: z.array(z.string()) })),
    }),
  ),
});

/** Horas a las que puede empezar un turno en cada cancha. */
export interface CanchaLibre {
  cancha: number;
  inicios: string[];
}

/** El servidor contestó que no puede responder, por ejemplo porque no hay datos de esa fecha. */
export class ErrorClub extends Error {}

/** Lo que el cálculo necesita saber del club. En los tests se reemplaza por datos en memoria. */
export interface Club {
  turnosDelDia: (fecha: string) => Promise<Turno[]>;
  canchasLibres: (fecha: string, duracionMinutos: number) => Promise<CanchaLibre[]>;
}

export function clubDesde(cliente: Client): Club {
  const llamar = async (name: string, args: Record<string, unknown>) => {
    const r = await cliente.callTool({ name, arguments: args });
    if (r.isError) {
      throw new ErrorClub(r.content.map((c) => (c.type === "text" ? c.text : "")).join(" "));
    }
    return r.structuredContent;
  };
  return {
    turnosDelDia: async (fecha) =>
      esquemaTurnos.parse(await llamar("turnos_del_dia", { fecha })).turnos,
    canchasLibres: async (fecha, duracionMinutos) =>
      esquemaLibres
        .parse(await llamar("canchas_libres", { fecha, duracionMinutos }))
        .canchas.map((c) => ({ cancha: c.cancha, inicios: c.huecos.flatMap((h) => h.inicios) })),
  };
}

/** Levanta el servidor MCP como proceso aparte y se conecta por stdio. */
export async function conectarClub(servidor: ServidorClub = MCP_CLUB) {
  const cliente = new Client({ name: "agente-lluvia", version: "1.0.0" });
  await cliente.connect(new StdioClientTransport({ ...servidor, stderr: "ignore" }));
  return { club: clubDesde(cliente), cerrar: () => cliente.close() };
}
