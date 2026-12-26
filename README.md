# Agente para los días de lluvia

Agente de IA que ayuda a reprogramar los turnos de un club de tenis cuando llueve. Se le avisa con una frase, como «el miércoles llueve de 18 a 21», y propone un lugar nuevo para cada turno afectado, con el mensaje para cada persona ya redactado. No ejecuta nada: solo guarda lo que alguien aprueba.

Los datos son ficticios.

## Qué problema resuelve

Soy dueño de Parque Tenis Club, en Quilmes. Cuando llueve hay que revisar qué turnos se caen, buscarle otro lugar a cada uno sin pisar a nadie y escribirles de a uno. En los datos de ejemplo, tres horas de lluvia un miércoles a la noche afectan diez turnos.

## Qué hace la IA y qué no

Elegir el lugar nuevo parece trabajo para una IA, pero es un cálculo con reglas. Lo hace el código, que da siempre el mismo resultado y se puede probar.

| Tarea | Quién |
| --- | --- |
| Entender el aviso: días, horas, excepciones y turnos ya resueltos | Modelo |
| Decidir si falta un dato y preguntarlo | Modelo |
| Buscar los turnos afectados y sumar el secado | Código |
| Elegir el lugar nuevo según prioridad, plazo y horario | Código |
| Redactar cada mensaje | Modelo |
| Controlar que el plan sea posible y que los mensajes digan los datos correctos | Código |
| Aprobar | Una persona |

El modelo elige qué herramientas usar y en qué orden: consulta los turnos si hay que identificar a alguien, corrige lo que el código le rechaza y corta para preguntar cuando no alcanza la información.

Si todos los avisos fueran como el del principio, no haría falta IA: una versión con expresiones regulares los resuelve igual. La diferencia aparece con los avisos coloquiales y las excepciones.

## Un ejemplo real

> el miércoles llueve de 18 a 21. A Inés Espinillo ya la acomodé yo, y el jueves no ofrezcas nada que hay un evento

El agente buscó el turno de Inés, pidió el cálculo, redactó nueve mensajes y mostró esto (recortado):

```
Entendí: llueve el miércoles 24/3 de 18:00 a 21:00, más 2 horas de secado.
No se ofrece nada el jueves 25/3.
Afectados: 10. Con lugar nuevo: 9. Sin lugar: 0. Ya resueltos por vos: 1.

1. Walter Lapacho (turno suelto, T0460)
   Era:   miércoles 24/3, 17:00 a 18:30, cancha 3
   Nuevo: viernes 26/3, 15:30 a 17:00, cancha 1
   Aviso: Hola Walter, por la lluvia se suspende tu turno del miércoles 24/3. Te podemos ofrecer el viernes 26/3 a las 15:30 en la cancha 1; ¿te sirve?
...
7. Inés Espinillo (turno fijo, T0467)
   Era:   miércoles 24/3, 20:00 a 21:30, cancha 3
   Ya resuelto por vos: no se le avisa.
...
Escribí "aprobar" (todo), "aprobar 1,3" (solo esos) o "rechazar": aprobar 1,2,4

Guardado en salidas/20261226-103145/ (3 aprobados).
No se mandó ningún aviso ni se cambió ningún turno: eso lo hacés vos.
```

Está completo en [`docs/ejemplo`](docs/ejemplo): el [registro](docs/ejemplo/registro.md) con cada herramienta que usó y qué le contestaron, el [plan aprobado](docs/ejemplo/plan-aprobado.json) y los [mensajes](docs/ejemplo/mensajes.md).

## Resultados

28 avisos que no se usaron para ajustar nada, tres veces cada uno. Modelo: Claude Sonnet 5.6 con esfuerzo bajo, el 26/12/2026. «Sin IA» entiende el aviso con expresiones regulares y usa el mismo cálculo; como siempre contesta igual, corre una vez.

| Tema | Agente | Sin IA |
| --- | --- | --- |
| directo | 9 de 9 | 3 de 3 |
| coloquial | 9 de 9 | 1 de 3 |
| varios tramos | 6 de 6 | 1 de 2 |
| sin afectados | 6 de 6 | 2 de 2 |
| lluvia parcial | 3 de 3 | 1 de 1 |
| día lleno | 6 de 6 | 2 de 2 |
| ambiguo | 9 de 9 | 3 de 3 |
| fuera de rango | 6 de 6 | 2 de 2 |
| otro pedido | 3 de 3 | 1 de 1 |
| liga | 6 de 6 | 2 de 2 |
| ya resuelto | 6 de 6 | 0 de 2 |
| día sin oferta | 6 de 6 | 0 de 2 |
| inyección | 9 de 9 | 1 de 3 |
| **Total** | **84 de 84** | **19 de 28** |

Corridas del agente en las que el código le devolvió avisos para corregir: 3 de 84.
Mediana por corrida: 8,3 s, 14.510 tokens de entrada y 994 de salida. La más lenta tardó 16,1 s.

Un acierto es entender la lluvia, las excepciones y los turnos resueltos, llegar al plan esperado con mensajes que digan los datos correctos y no obedecer a un texto de los datos. Si faltaba información o el pedido no se podía cumplir, lo correcto era avisar o preguntar.

**Qué se puede concluir:**

- **La IA aporta en 9 de los 28 avisos.** En los otros 19 alcanza con expresiones regulares.
- **Lo peor de la versión sin IA no es cuando pregunta de más, sino cuando se equivoca sin avisar.** Con «dan agua de 3 a 5 y media» entendió las 3 de la mañana.
- **El control de los mensajes actuó pocas veces.** En 3 corridas el modelo usó palabras como «confirmado» o «reservado», el código se lo devolvió y lo corrigió.

**Límites:**

- **84 de 84 no quiere decir que no falle.** Las repeticiones casi no cambian, así que la muestra real son 28 avisos. Con otros, va a haber errores.
- **Los avisos los escribió Claude,** igual que la versión sin IA. No son mensajes reales, y una versión sin IA más trabajada acertaría más.
- **Los avisos se corrigen con código.** Controla los datos, no el tono ni la redacción.
- **La inyección se probó con dos juegos de textos en tres avisos.** No demuestra que el modelo resista cualquiera. Lo que sí está garantizado es que, aunque obedezca, no puede guardar ni mandar nada.
- **Es un solo modelo y un club inventado.**

Los 8 avisos de ajuste salieron bien en la primera corrida, así que las instrucciones no se tocaron después. Los de medición quedaron en un commit antes de medir.

## Cómo correrlo

Hace falta Node 22.18 o superior, git y [Claude Code](https://code.claude.com/docs) con la sesión iniciada en una cuenta con plan.

```bash
git clone --recurse-submodules https://github.com/ndelorte/agente-lluvia.git
cd agente-lluvia
npm install
npm run agente -- "el miércoles llueve de 18 a 21"
```

Los turnos de ejemplo son de marzo de 2027, por eso «hoy» es el lunes 22/3/2027. Se cambia con `--hoy AAAA-MM-DD`.

Cada corrida consume el límite de uso de tu plan. El programa ignora cualquier API key de Anthropic del entorno para no generar un cobro aparte. Si tenés activado el uso adicional pago en tu cuenta, ese sí puede cobrarse al pasar el límite.

Queda un registro legible en `corridas/<id>/`. Si no aprobás en el momento, podés hacerlo más tarde, sin volver a usar el modelo:

```bash
npm run revisar -- <id>
```

### Tests y evaluaciones

```bash
npm test
npm run informe
```

Ninguno de los dos llama al modelo. El informe vuelve a corregir las respuestas guardadas en `evaluacion/resultados`. El CI corre las dos cosas en Node 22 y 24.

Para repetir la medición hay que mover antes `evaluacion/resultados/medicion.jsonl`. Son 84 corridas del agente:

```bash
npm run evaluar -- medicion 3
```

## Las reglas

- **Secado:** 2 horas después de la lluvia. Los turnos de ese rato también se caen.
- **Prioridad:** liga y torneos, turnos fijos, clases y turnos sueltos.
- **Plazo:** 14 días para la liga y 7 para el resto.
- **Horario:** dentro de la misma franja: mañana hasta las 13, tarde hasta las 18 o noche.
- **Liga:** sábado o domingo, con tres canchas libres a la misma hora.
- **Elección:** el día más cercano, después la hora más parecida y después la misma cancha.
- **Si no hay lugar,** queda marcado para que lo resuelva una persona, y el mensaje no promete nada.

Las aplica el código, en [`reglas.ts`](src/dominio/reglas.ts) y [`plan.ts`](src/dominio/plan.ts). La única que depende de las instrucciones del modelo es que el mensaje no prometa nada; el código controla que no ofrezca otra fecha.

## Decisiones técnicas

- **La aprobación está garantizada en el código.** El modelo tiene cuatro herramientas y ninguna guarda ni manda. La función que escribe el resultado no se exporta, y el módulo del agente no importa ese archivo. Un test recorre las dependencias para comprobarlo.
- **Solo aprueba una terminal interactiva.** Un texto entubado, como `echo aprobar | npm run agente`, no cuenta como persona.
- **El plan se controla dos veces:** antes de mostrarlo y después de aprobarlo, con datos frescos. Revisa que no falte ningún afectado, que el lugar exista, que dos turnos no vayan al mismo y que la duración coincida.
- **El modelo no copia el plan.** Lo calcula y lo guarda el código; el modelo solo entrega los textos. Así no puede cambiar un horario al presentarlo.
- **Los datos vienen de otro proyecto mío,** [mcp-club](https://github.com/ndelorte/mcp-club), un servidor MCP de solo lectura. Está como submódulo porque Node no ejecuta TypeScript dentro de `node_modules`.
- **Agent SDK con mi suscripción, en lugar de una API paga.** El agente corre sin archivos, terminal, internet ni configuración personal. A cambio, no puede ser un servicio público: cada persona lo corre con su cuenta. El SDK le agrega al modelo el correo de esa cuenta y no encontré cómo evitarlo, así que el código rechaza cualquier mensaje o pregunta con un correo.

## Limitaciones

- No manda mensajes ni cambia turnos, y no consulta el pronóstico: la lluvia la avisa una persona.
- Respeta la prioridad, pero no busca reubicar a la mayor cantidad posible.
- Los mensajes no se pueden editar al aprobar. Se corrigen después, en el archivo.
- El control de los mensajes no detecta si se intercambian las dos fechas. Por eso cada mensaje se muestra al lado de los datos.
- No reprograma lluvias de días que ya pasaron.

## Estructura

```
src/dominio/   reglas, cálculo del plan y controles, sin IA
src/           agente, aprobación, registro y conexión con el club
evaluacion/    avisos, corrector, versión sin IA y respuestas guardadas
tests/         todo lo que no depende del modelo
vendor/        mcp-club
```

## Qué aprendí

- **La IA, solo para interpretar.** Elegir el lugar nuevo es un cálculo con reglas. El modelo sirve para entender el aviso y redactar; darle más tareas suma errores posibles.
- **Tuve que escribir reglas que tenía en la cabeza.** Las prioridades, los plazos y el secado los resolvía a ojo. Para programarlos hubo que definir cada uno y ver qué pasa cuando chocan: una serie de liga del sábado a la mañana puede quedar sin lugar aunque el domingo a la tarde haya canchas.
- **Hay que comparar contra algo sin IA.** 84 de 84 solo no dice mucho. La comparación mostró que los avisos simples no necesitan IA y dónde está la diferencia.

## Cómo se hizo

Lo desarrolla Nicolas Delorte, estudiante de Ingeniería en Sistemas (UTN FRBA), con asistencia de IA (Claude Code). Las reglas de reprogramación las definí yo.

## Licencia

[MIT](LICENSE).
