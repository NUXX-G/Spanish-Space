# Space Ñ · Control de misión

Web del proyecto de cohetería amateur de Nelson y Yeray, en Fuerteventura. Es una sala de control de los años 60 en 3D: cada ordenador CRT ejecuta **CK-OS**, una terminal de verdad que se maneja con el teclado.

Está pensada para PC. Desde un móvil sale un aviso.

## Arrancar

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # compila en dist/
npm run lint
```

Necesitas Node 22.6 o superior (el script del vuelo de ejemplo es TypeScript y Node lo ejecuta directamente).

## Cómo se usa

- Haz clic en un ordenador (o recórrelos con Tab y pulsa Intro). La cámara se acerca y el teclado pasa a esa terminal.
- Escribe comandos y pulsa Intro. `HELP` los lista todos. TAB autocompleta y las flechas recorren el historial.
- Las teclas F1–F10, o un clic en la barra de abajo de la pantalla, ejecutan los programas sin escribir.
- ESC cierra el programa abierto. Si no hay ninguno, vuelve a la sala (igual que `EXIT`).
- Consola central: tapa y botón LAUNCH, interruptores AUDIO y LUCES, y los botones MAPA / TRAYEC. / CÁMARA de la pantalla grande.

Cada ordenador tiene su programa al encenderse (`src/content/stations.json`), pero todos aceptan todos los comandos.

## Añadir una misión

Edita `src/content/missions.json` y añade un objeto:

```json
{
  "id": "cohete-v2",
  "name": "Cohete V2",
  "status": "DISEÑO",
  "date": "2027-01-10",
  "summary": "Qué es y qué queremos probar.",
  "tags": ["PETG", "LoRa"],
  "modelId": "cohete-v2",
  "images": [],
  "specs": { "Motor": "KNSU", "Masa": "1,4 kg" }
}
```

- `status` es uno de: `DISEÑO`, `EN CONSTRUCCIÓN`, `PROBADO`, `FALLIDO`, `COMPLETADO`.
- `modelId` es opcional y enlaza con un modelo del Hangar.
- En la terminal: `MISIONES` y `MISION cohete-v2`.

## Añadir una entrada de bitácora

Crea `src/content/log/AAAA-MM-DD-titulo-corto.md`:

```markdown
---
fecha: 2027-01-12
titulo: Prueba del paracaídas
tags: [recuperación, prueba]
mision: cohete-v2
---

Texto en Markdown. Los títulos (##), las listas y los bloques de código se ven en el teletipo.
```

El nombre del archivo es el identificador: `BITACORA 2027-01-12-titulo-corto` (TAB lo autocompleta).

## Añadir un vuelo

1. Copia el JSON del vuelo en `public/flights/mi-vuelo.json` con este formato:

   ```json
   {
     "id": "vuelo-01",
     "name": "Primer vuelo",
     "date": "2027-02-01",
     "missionId": "cohete-v2",
     "site": { "lat": 28.35, "lon": -14.05, "alt": 210, "name": "Fuerteventura" },
     "events": [{ "t": 0.3, "label": "DESPEGUE" }],
     "samples": [
       { "t": 0, "alt": 0, "vel": 0, "ax": 0, "ay": 0, "az": 9.81, "lat": 28.35, "lon": -14.05, "temp": 22.5, "pressure": 990.1 }
     ]
   }
   ```

   Unidades: `t` en s, `alt` en m, `vel` en m/s, `ax/ay/az` en m/s², `temp` en °C, `pressure` en hPa.

2. Regístralo en `public/flights/manifest.json`:

   ```json
   { "id": "vuelo-01", "name": "Primer vuelo", "file": "mi-vuelo.json", "date": "2027-02-01", "missionId": "cohete-v2", "simulated": false }
   ```

3. En la terminal: `TELEMETRIA vuelo-01`. Espacio reproduce y pausa, las flechas buscan, `+`/`-` cambian la velocidad. La pantalla grande muestra la trayectoria a la vez.

Todavía no hay lanzamientos reales: el vuelo incluido (`vuelo-simulado-01`) es una simulación. Se regenera con `npm run gen:flight`.

## Añadir un modelo al Hangar

1. Copia el `.glb` en `public/models/` (mejor comprimido, ver abajo).
2. Añádelo a `public/models/manifest.json`:

   ```json
   {
     "models": [
       {
         "id": "cohete-v2",
         "name": "Cohete V2",
         "file": "cohete-v2.glb",
         "scale": 1,
         "rotation": [0, 0, 0],
         "description": "Cuerpo de PETG con aletas desmontables"
       }
     ]
   }
   ```

3. En la terminal: `HANGAR cohete-v2`. Se dibuja en wireframe dentro del monitor. Flechas o arrastrar para girar, `B` para el plano técnico, `E` para el despiece.

El despiece separa los hijos con nombre del nodo raíz. Pon nombre a las piezas en Blender (ojiva, cuerpo, aletas…) y sepáralas en objetos.

## Sustituir una pieza de la sala por un .glb

Mismo manifest, con el campo `slot`. Si el modelo falla al cargar, se vuelve a la pieza procedural y el error sale en la consola.

| slot             | qué sustituye                                             |
| ---------------- | --------------------------------------------------------- |
| `room`           | la sala entera (suelo, paredes, techo, fila delantera)    |
| `console`        | la mesa de cada puesto de operador                        |
| `launch-console` | la mesa de la consola central                             |
| `monitor`        | la carcasa del CRT (la pantalla sigue siendo la terminal) |
| `keyboard`       | el teclado (se pierde la animación de teclas)             |
| `operator`       | los maniquíes de los operadores                           |
| `wall-screen`    | el marco de la pantalla grande                            |
| `rocket`         | el cohete de la cámara de despegue                        |

```json
{ "id": "mi-monitor", "name": "CRT", "file": "crt.glb", "slot": "monitor", "scale": 1, "rotation": [0, 0, 0], "position": [0, 0, 0] }
```

Medidas de referencia: 1 unidad = 1 metro. El monitor tiene el origen en la base, sobre la mesa, mirando a +Z, y la pantalla mide 0,50 × 0,375 m centrada a 0,34 m de altura.

## Exportar desde Blender o Fusion a .glb comprimido

1. **Blender:** Archivo → Exportar → glTF 2.0, formato *glTF Binary (.glb)*, con *+Y Up*. Aplica las escalas antes (Ctrl+A).
   **Fusion:** exporta a OBJ o FBX, ábrelo en Blender y exporta a `.glb` como arriba.
2. Comprime con meshopt (la web incluye el decodificador; no uses Draco):

   ```bash
   npx @gltf-transform/cli optimize entrada.glb public/models/salida.glb --compress meshopt --texture-compress webp
   ```

   O arrastra el archivo a <https://gltf.report>, ejecuta el script de optimización y descarga el resultado.
3. Apunta a menos de 2 MB por modelo.

## Añadir un comando de terminal

Crea `src/terminal/commands/micomando.ts`. Se registra solo:

```ts
import type { Command } from '../types'

const saludo: Command = {
  name: 'SALUDO', // en mayúsculas y sin tildes
  aliases: ['HOLA'],
  summary: 'Saluda a la sala',
  usage: 'SALUDO [nombre]',
  complete: () => ['nelson', 'yeray'], // autocompletado del argumento
  run({ print, teletype }, args) {
    print(`HOLA, ${args[0] ?? 'SALA'}`, 'hi')
    teletype('TODOS LOS PUESTOS EN LÍNEA.')
  },
}
export default saludo
```

Para programas a pantalla completa (como HANGAR o TELEMETRIA), mira `src/terminal/apps/`.

## Añadir un ordenador

Añade una línea en `src/content/stations.json`:

```json
{ "id": "guido", "placard": "GUIDO · NAVEGACIÓN", "station": "capcom", "slot": 2, "defaultProgram": "TELEMETRIA", "phosphor": "amber" }
```

`station` es el puesto (`flight` o `capcom`), `slot` va de 0 a 2 y `phosphor` es `green` o `amber`. Las placas de los puestos y los operadores salen de `src/content/crew.json`.

## Nombre, lugar y relojes

En `src/config.ts` están el nombre del proyecto (`PROJECT_NAME`), el lugar de lanzamiento del mapa y las zonas horarias de los relojes de pared.

## Desplegar en GitHub Pages

El workflow `.github/workflows/deploy.yml` compila y publica en cada push a `main`.

1. En GitHub: Settings → Pages → Source: **GitHub Actions**.
2. Haz push. La web queda en `https://<usuario>.github.io/<repo>/`.

La ruta base se calcula con el nombre del repo (`BASE_PATH`). Si usas un dominio propio, cambia `BASE_PATH` a `/` en el workflow.

## Si algo no carga

Todo el contenido se valida al arrancar. Si un JSON o un frontmatter está mal, la web sigue funcionando sin ese elemento y la consola del navegador (F12) dice qué archivo y qué campo fallan, por ejemplo:

```
[CK-OS] Contenido inválido en src/content/missions.json[2]:
  · status: Invalid option: expected one of "DISEÑO"|"EN CONSTRUCCIÓN"|...
```
