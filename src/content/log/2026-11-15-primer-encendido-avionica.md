---
fecha: 2026-11-15
titulo: Primer encendido de la aviónica del V1
tags: [aviónica, rp2040, lora]
mision: cohete-v1
---

La placa del V1 arranca a la primera. Núcleo 0 (Rust) leyendo IMU y barómetro a 100 Hz, núcleo 1 (C++) empaquetando y enviando por LoRa.

```
T+000.000  ALT 0012.4 m  T 18.2 C  P 1011.8 hPa
T+000.010  ACC  0.01 -0.02  9.81
T+000.020  GPS  NO FIX  (sats 3)
```

El GPS tarda unos 40 s en tener posición con cielo despejado. La radio llega bien a 600 m por el descampado, habrá que probar más lejos.

Pendiente: el cuerpo de PETG se deforma un poco cerca de la tobera en la simulación térmica. Probar con una camisa de aluminio.
