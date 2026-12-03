---
fecha: 2026-11-15
titulo: Primer encendido de la aviónica del V1
tags: [aviónica, rp2040, lora]
mision: cohete-v1
---

> Entrada de ejemplo: editadla con lo que pasó de verdad.

Primera prueba de banco de la placa del V1. Un núcleo del RP2040 (Rust) lee la IMU y el barómetro; el otro (C++) empaqueta los datos y los envía por LoRa.

```
T+000.000  ALT 0000.0 m  T --.- C  P ----.- hPa
T+000.010  ACC  0.00  0.00  9.81
T+000.020  GPS  SIN FIX
```

## Pendiente

- Medir el alcance real de la radio en campo abierto.
- Comprobar cuánto tarda el GPS en tener posición.
- Revisar la temperatura del cuerpo de PETG cerca del motor.

Todavía no hay lanzamientos: los vuelos que veis en TELEMETRÍA son simulados.
