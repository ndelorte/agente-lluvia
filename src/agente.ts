import { tmpdir } from "node:os";
import { createSdkMcpServer, type Options, query, tool } from "@anthropic-ai/claude-agent-sdk";
import * as z from "zod";
import { type Club, ErrorClub, type ServidorClub } from "./club.ts";
import { type Caso, calcularPlan, ErrorPedido, esquemaPedido, type Plan } from "./dominio/plan.ts";
import { fechaLarga } from "./dominio/tiempo.ts";
import { validarPlan } from "./dominio/validar.ts";
import { instrucciones } from "./instrucciones.ts";
import { type Mensaje, revisarMensajes } from "./propuesta.ts";

export const MODELO = "claude-sonnet-5-6";
const ESFUERZO = "low";
const TURNOS_MAXIMOS = 15;

/** Todo lo que el modelo puede hacer. Ninguna de estas herramientas escribe ni manda nada. */
export const HERRAMIENTAS = [
  "mcp__club__turnos_del_dia",
  "mcp__agente__calcular_reprogramacion",
  "mcp__agente__presentar_propuesta",
  "mcp__agente__consultar_a_la_persona",
];

/** Lo que el servidor del club ofrece y el agente no necesita: el modelo ni lo ve. */
const DEL_CLUB_SIN_USAR = [
  "mcp__club__canchas_libres",
  "mcp__club__fixture",
  "mcp__club__tabla_posiciones",
  "mcp__club__resultados_jugador",
  "mcp__club__ranking",
];

/** Un uso de herramienta, tal como quedó en la conversación con el modelo. */
export interface Paso {
  herramienta: string;
  datos: unknown;
  respuesta: string;
  error: boolean;
}

export interface Uso {
  modelo: string;
  tokensEntrada: number;
  tokensSalida: number;
  segundos: number;
}

export type Final =
  | { tipo: "propuesta"; plan: Plan; mensajes: Mensaje[] }
  | { tipo: "consulta"; pregunta: string }
  | { tipo: "falla"; motivo: string };

export interface Corrida {
  final: Final;
  pasos: Paso[];
  uso: Uso | null;
}

type Respuesta = { content: { type: "text"; text: string }[]; isError?: boolean };
const bien = (text: string): Respuesta => ({ content: [{ type: "text", text }] });
const mal = (text: string): Respuesta => ({ content: [{ type: "text", text }], isError: true });

/** Lo que el modelo necesita para redactar, con las fechas ya escritas. */
function resumirCaso(c: Caso) {
  const lugar = (l: Caso["original"]) => ({
    fecha: fechaLarga(l.fecha),
    desde: l.desde,
    hasta: l.hasta,
    canchas: l.canchas,
  });
  return {
    caso: c.id,
    tipo: c.tipo,
    titular: c.titular,
    estado: c.estado,
    suspendido: lugar(c.original),
    ...(c.nuevo && { nuevo: lugar(c.nuevo) }),
  };
}

/**
 * Las herramientas propias y el estado de la corrida. El plan queda guardado acá: el modelo no lo
 * vuelve a escribir, así que no puede cambiar un horario al presentarlo.
 */
export function crearHerramientas(club: Club, hoy: string) {
  let plan: Plan | null = null;
  let final: Final | null = null;

  const calcular = async (entrada: unknown): Promise<Respuesta> => {
    if (final) return mal("La corrida ya terminó.");
    const pedido = esquemaPedido.safeParse(entrada);
    if (!pedido.success) return mal(z.prettifyError(pedido.error));
    // Si este cálculo falla, que no quede vivo el anterior.
    plan = null;
    try {
      const nuevo = await calcularPlan(club, pedido.data, hoy);
      const problemas = await validarPlan(club, nuevo);
      if (problemas.length > 0) {
        // Es una falla del programa, no del modelo: se corta en lugar de mostrar un plan malo.
        final = { tipo: "falla", motivo: `El plan calculado no es válido: ${problemas.join(" ")}` };
        return mal("El cálculo falló. Terminá con la palabra Listo.");
      }
      plan = nuevo;
    } catch (error) {
      if (error instanceof ErrorPedido || error instanceof ErrorClub) return mal(error.message);
      throw error;
    }
    return bien(JSON.stringify({ casos: plan.casos.map(resumirCaso) }));
  };

  const presentar = (mensajes: Mensaje[]): Respuesta => {
    if (final) return mal("La corrida ya terminó.");
    if (!plan) return mal("Primero hay que llamar a calcular_reprogramacion.");
    const problemas = revisarMensajes(plan, mensajes);
    if (problemas.length > 0)
      return mal(`Corregí esto y volvé a presentar:\n${problemas.join("\n")}`);
    final = { tipo: "propuesta", plan, mensajes };
    return bien("Está listo. La revisa la persona.");
  };

  const consultar = (pregunta: string): Respuesta => {
    if (final) return mal("La corrida ya terminó.");
    // El SDK le agrega al modelo el correo de la cuenta: que no termine en un registro.
    if (pregunta.includes("@")) return mal("La pregunta no puede tener correos.");
    final = { tipo: "consulta", pregunta };
    return bien("Está listo. La pregunta le llega a la persona.");
  };

  const servidor = createSdkMcpServer({
    name: "agente",
    alwaysLoad: true,
    tools: [
      tool(
        "calcular_reprogramacion",
        "Busca los turnos afectados por la lluvia y les asigna un lugar nuevo según las reglas del club. No reserva nada. Si la volvés a llamar, reemplaza el cálculo anterior.",
        {
          lluvias: z
            .array(
              z.object({
                fecha: z.string().describe("AAAA-MM-DD"),
                desde: z.string().describe("HH:MM"),
                hasta: z.string().describe("HH:MM"),
              }),
            )
            .describe("Cada tramo de lluvia, sin sumar el secado"),
          diasSinOferta: z
            .array(z.string())
            .describe(
              "Fechas AAAA-MM-DD en las que la persona pidió no ofrecer lugares. Si no pidió, []",
            ),
          yaResueltos: z
            .array(z.string())
            .describe(
              "Ids de turnos que la persona dijo que ya resolvió. Si no nombró ninguno, []",
            ),
        },
        calcular,
      ),
      tool(
        "presentar_propuesta",
        "Entrega los avisos redactados para que la persona revise la propuesta. Controla que cada aviso diga los datos correctos.",
        {
          mensajes: z.array(
            z.object({ caso: z.string().describe("El id del caso"), texto: z.string() }),
          ),
        },
        ({ mensajes }) => Promise.resolve(presentar(mensajes)),
      ),
      tool(
        "consultar_a_la_persona",
        "Le hace una pregunta o le informa un problema a la persona cuando no se puede armar la propuesta. Termina la corrida.",
        { mensaje: z.string() },
        ({ mensaje }) => Promise.resolve(consultar(mensaje)),
      ),
    ],
  });
  return { servidor, calcular, presentar, consultar, final: () => final };
}

/** Una API key en el entorno le ganaría a la suscripción y cobraría aparte: se saca. */
export function entornoSinClaves(entorno: NodeJS.ProcessEnv): Record<string, string | undefined> {
  return {
    ...Object.fromEntries(
      Object.entries(entorno).filter(([k]) => !/^(ANTHROPIC_|CLAUDE_CODE_USE_)/.test(k)),
    ),
    ENABLE_CLAUDEAI_MCP_SERVERS: "false",
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
  };
}

/** Con qué se llama al SDK. El modelo no tiene archivos, terminal, internet ni configuración. */
export function opciones(hoy: string, servidorClub: ServidorClub) {
  return {
    model: MODELO,
    effort: ESFUERZO,
    systemPrompt: instrucciones(hoy),
    maxTurns: TURNOS_MAXIMOS,
    tools: [],
    mcpServers: { club: { ...servidorClub, alwaysLoad: true } },
    strictMcpConfig: true,
    allowedTools: HERRAMIENTAS,
    disallowedTools: DEL_CLUB_SIN_USAR,
    permissionMode: "dontAsk",
    settingSources: [],
    persistSession: false,
    cwd: tmpdir(),
    env: entornoSinClaves(process.env),
  } satisfies Options;
}

/** Corta si el modelo vería algo más que las cuatro herramientas, por ejemplo si el club suma una. */
export function controlarHerramientas(visibles: string[]) {
  const demas = visibles.filter((t) => !HERRAMIENTAS.includes(t));
  if (demas.length > 0) {
    throw new Error(`El modelo vería herramientas no previstas: ${demas.join(", ")}.`);
  }
}

export async function correrAgente(
  aviso: string,
  hoy: string,
  club: Club,
  servidorClub: ServidorClub,
): Promise<Corrida> {
  const herramientas = crearHerramientas(club, hoy);
  const pasos: Paso[] = [];
  const porId = new Map<string, Paso>();
  let uso: Uso | null = null;
  let error: string | null = null;

  const base = opciones(hoy, servidorClub);
  try {
    for await (const m of query({
      prompt: aviso,
      options: { ...base, mcpServers: { ...base.mcpServers, agente: herramientas.servidor } },
    })) {
      if (m.type === "system" && m.subtype === "init") {
        controlarHerramientas(m.tools);
      } else if (m.type === "assistant") {
        for (const b of m.message.content) {
          if (b.type !== "tool_use") continue;
          const paso = { herramienta: b.name, datos: b.input, respuesta: "", error: false };
          pasos.push(paso);
          porId.set(b.id, paso);
        }
      } else if (m.type === "user" && Array.isArray(m.message.content)) {
        for (const b of m.message.content) {
          const paso = b.type === "tool_result" ? porId.get(b.tool_use_id) : undefined;
          if (!paso || b.type !== "tool_result") continue;
          paso.error = b.is_error === true;
          paso.respuesta =
            typeof b.content === "string"
              ? b.content
              : (b.content ?? []).map((c) => (c.type === "text" ? c.text : "")).join("");
        }
      } else if (m.type === "result") {
        const [modelo, consumo] = Object.entries(m.modelUsage)[0] ?? [];
        if (modelo && consumo) {
          uso = {
            modelo,
            tokensEntrada:
              consumo.inputTokens + consumo.cacheReadInputTokens + consumo.cacheCreationInputTokens,
            tokensSalida: consumo.outputTokens,
            segundos: Math.round(m.duration_ms / 100) / 10,
          };
        }
        if (m.is_error)
          error = m.subtype === "success" ? m.result : m.errors.join(" ") || m.subtype;
      }
    }
  } catch (e) {
    error ??= e instanceof Error ? e.message : String(e);
  }
  const final: Final = herramientas.final() ?? {
    tipo: "falla",
    motivo: error ?? "El agente terminó sin presentar una propuesta ni preguntar nada.",
  };
  return { final, pasos, uso };
}
