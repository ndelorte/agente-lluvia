/** El servidor MCP del club con los datos de un escenario: node evaluacion/servidor.ts <nombre>. */
// Se usa la copia del SDK de mcp-club: es la misma con la que se arma su servidor.
import { serveStdio } from "../vendor/mcp-club/node_modules/@modelcontextprotocol/server/dist/stdio.mjs";
import { fuenteEnMemoria } from "../vendor/mcp-club/src/datos/fuente-json.ts";
import { crearServidor } from "../vendor/mcp-club/src/servidor.ts";
import { type Escenario, ESCENARIOS } from "./escenarios.ts";

const nombre = process.argv[2] ?? "";
if (!Object.hasOwn(ESCENARIOS, nombre)) throw new Error(`No existe el escenario "${nombre}".`);
const datos = ESCENARIOS[nombre as Escenario]();
serveStdio(() => crearServidor(fuenteEnMemoria(datos), datos.club));
