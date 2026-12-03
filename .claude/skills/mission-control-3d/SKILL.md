---
name: mission-control-3d
description: Usar al crear o modificar la sala de control 3D, los terminales interactivos, comandos, modelos o efectos de la web del proyecto de cohetes
---

# Sala de control 3D · Space Ñ

Web del proyecto de cohetería amateur de Nelson y Yeray (Fuerteventura). Sala de control de los años 60 en 3D donde cada CRT ejecuta CK-OS, una terminal interactiva dentro de la escena.

## Contexto que no hay que olvidar

- Nombre: `PROJECT_NAME` en `src/config.ts` ("SPACE Ñ"). El repo se llama Spanish-Space y es el único remoto.
- Nelson y Yeray **construyen y lanzan** cohetes; no se suben a ellos. Nada de astronautas, tripulación de vuelo, "apto para vuelo" ni monitores biomédicos: son el **equipo de tierra**.
- No usar apodos. Placas: "FLIGHT – NELSON" y "CAPCOM – YERAY" (desde `crew.json`).
- Los dos hacen de todo: no inventar especialidades separadas.
- Todavía no hay lanzamientos reales. Todo vuelo de ejemplo va marcado `simulated: true` y se muestra como SIMULACIÓN.
- No inventar datos (horas, alcances, empujes). Si hace falta un ejemplo, marcarlo como ejemplo.
- Sólo PC. En móvil o sin WebGL se muestra `DesktopOnly` (aviso en estilo terminal). No hay versión móvil.
- El README es la presentación del proyecto (registro de proyectos de cohetería y aeroespacial, enlace a la web). La guía de mantenimiento (añadir misiones, vuelos, modelos, comandos, slots) está en `.guia.md`: actualízala ahí, no en el README.

## Stack

Vite 8 + React 19 + TypeScript strict · React Three Fiber 9 · drei 10 · @react-three/postprocessing 3 · GSAP (vuelos de cámara) · zustand (`src/store/useMission.ts`) · react-router 8 con HashRouter · Tailwind 4 · zod 4. Sonido sintetizado con Web Audio (`src/lib/audio.ts`), sin archivos.

## Estructura

```
src/config.ts              nombre, lugar de lanzamiento, relojes de pared
src/content/               missions.json, crew.json, stations.json, log/*.md
src/lib/                   schemas (zod), content (loaders), validate, audio, launch, rocketSpec, worldmap
src/store/useMission.ts    ordenador activo, hover, sonido, luces, tapa, modo de pared, fase de lanzamiento, vuelo, calidad
src/terminal/              motor CK-OS (no depende de React ni de Three)
  Terminal.ts              estado + teclado + renderer a canvas 2D
  registry.ts              registro automático de comandos (import.meta.glob)
  commands/*.ts            un comando por archivo
  apps/*.ts                programas a pantalla completa (boot, hangar, telemetry, dossier, houston)
  screensaver.ts           actividad de reposo según el programa por defecto
  wire.ts                  wireframe vectorial (cohete procedural y .glb)
  host.ts                  una instancia Terminal por ordenador, persistente
src/three/                 escena
  Scene.tsx                Canvas único, luces, postpro, PerformanceMonitor
  Room.tsx                 sala, fluorescentes, fila delantera (trench)
  Clocks.tsx               relojes de zonas horarias en la pared
  Console.tsx              mesa de puesto + operador + ordenadores + objetos
  Computer.tsx             CRT + pantalla (CanvasTexture + shader) + teclado
  Keyboard.tsx             teclas instanciadas que bajan al pulsar
  LaunchConsole.tsx        LAUNCH con tapa, interruptores, botones de pantalla, nixie MET
  WallScreen.tsx           mapa / trayectoria / cámara del despegue (RenderTexture)
  Rocket.tsx               cohete procedural, llama y humo instanciado
  CameraRig.tsx            vista general con parallax, encuadre GSAP, temblor
  crt.ts                   shader CRT y distorsión compartida con el raycast
  layout.ts                medidas y posiciones de la sala
  Slot.tsx                 sustitución por .glb desde el manifest
src/components/            RoomView (rutas ↔ foco, teclado; sin HUD en pantalla), DesktopOnly, Announcer (aria-live)
```

Rutas: `/#/` vista general, `/#/t/<id>` ordenador enfocado (entrando por URL, la cámara arranca ahí).

## Cómo funciona la terminal

- **Render:** canvas 2D → `CanvasTexture` sobre una pantalla curvada con `createCRTMaterial` (barril, aberración cromática, scanlines que se apagan con la distancia para evitar moiré, viñeta, parpadeo). Se eligió frente a `Html transform` porque permite el shader CRT y el bloom, cuesta una textura por monitor y no un DOM 3D, y el texto sale nítido a 1280×960 con anisotropía.
- **Resolución doble:** el ordenador activo usa un canvas 1280×960 redibujado sólo cuando cambia (`needsRender`); los demás usan 640×480 a 4 fps con su salvapantallas.
- **Persistencia del fósforo:** no se borra el canvas, se pinta el fondo con alfa (`palette.ghost`) y el último fotograma del fundido es opaco.
- **Clics en pantalla:** `e.uv` → `distortUv` (misma fórmula que el shader) → píxel del canvas → `Terminal.pointer`. La barra de opciones guarda sus zonas en `hitZones`.
- **Teclado:** `RoomView` escucha `keydown` y lo pasa a la terminal activa; si se usa, `pressKey` anima la tecla 3D y suena `sfx.key()`.
- **Salida:** `print` (rápido) y `teletype` (carácter a carácter) usan una cola; cualquier tecla la vacía.
- **Fuente:** sólo VT323 (latin), en pantallas, rótulos 3D y avisos HTML. No hay flechas, ▲ ni caracteres de caja: no están en el subconjunto. Usa ASCII y Latin-1 (á, ñ, °, ², ·). Dibuja marcos con líneas de canvas.
- **Lanzamiento:** `startLaunch()` en `src/lib/launch.ts` mueve la fase del store; las terminales la leen en `render` y pintan la cuenta atrás.

## Añadir un comando

Archivo nuevo en `src/terminal/commands/` que exporte por defecto un `Command` (`name` en mayúsculas sin tildes, `summary`, `run`). Se registra solo. Para un programa a pantalla completa, crea una `App` en `src/terminal/apps/` y ábrela con `openApp`; cárgala con `import()` dinámico si es pesada. Si el comando imprime tablas, ten en cuenta `term.cols`.

## Añadir un ordenador

Una línea en `src/content/stations.json` (`id`, `placard`, `station`: flight | capcom, `slot` 0–2, `defaultProgram`, `phosphor`: green | amber). `layout.ts` lo coloca y `CameraRig` sabe encuadrarlo.

## Sustituir una pieza por un .glb

`public/models/manifest.json` con `slot`: room, console, launch-console, monitor, keyboard, operator, wall-screen o rocket. `Slot` carga con `useGLTF` (meshopt, sin Draco) y vuelve a la pieza procedural si falla. Para un slot nuevo: añádelo a `SLOTS` en `schemas.ts` y envuelve la pieza en `<Slot name="...">`.

## Rendimiento

- Un solo Canvas. dpr `[1, 1.5]` en calidad alta y 1 en baja; `PerformanceMonitor` baja a `low` (sin sombras, menos humo, sin MSAA).
- Una sola `RectAreaLight` de techo y otra para el brillo de la pantalla de pared: son caras, no añadas más.
- Instancing para luces de estado, interruptores, teclas y humo. Materiales compartidos con `mat(color)`.
- Las texturas de canvas sólo se suben cuando cambian. El mapa del mundo se precalcula una vez (`baseMap`).
- `RenderTexture` de la cámara del cohete sólo está montada en el modo CÁMARA.
- Libera texturas y materiales en el `useEffect` de limpieza.
- `prefers-reduced-motion`: fundido (`#fade`) en lugar de vuelo de cámara y sin temblor.

## Estilo

- Retrofuturismo de los 60, low-poly estilizado y mate. Nada de realismo.
- Paleta: bakelita `#cdbf9c`, oliva `#5d6246`, gris metal `#3a403d`, pared `#3b4136`, fósforo verde `#5dfc94` sobre `#031a0e`, ámbar `#ffb444`, alerta `#ff2a12`.
- **Todo el texto es de terminal (VT323), también fuera de los ordenadores.** Rótulos en mayúsculas, fósforo verde sobre negro.
- Los monitores son monocromos: los estilos cambian intensidad (`fg`, `dim`, `hi`, `inv`, `blink`), no color. Excepción: el modo BLUEPRINT del Hangar (cian sobre azul).
- Las luces de estado parpadeantes van en las consolas, no en la pared. En la pared: pantalla grande y relojes de zonas horarias.

## Verificación

`npm run build` y `npm run lint` sin errores ni avisos. Para revisar a ojo, levanta `npm run dev` y haz capturas con Playwright (`playwright-core`, `channel: 'chrome'`) de la vista general, el hover, una terminal tras el arranque, `MISION cohete-v1`, `HANGAR cohete-procedural`, `TELEMETRIA vuelo-simulado-01` y el LAUNCH. Comprueba sobre todo que el texto de las pantallas se lea.
