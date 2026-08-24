# Peluditos Spa

Aplicación interna para gestionar la agenda, historial de mascotas, notificaciones y promociones del equipo de Peluditos Spa.

## Módulo de promociones y descuentos

El módulo permite crear múltiples promociones con un mes de agendamiento y un mes de beneficio. Cada asociación se controla por **RUT + mascota**, de modo que el mismo cliente puede tener beneficios independientes para mascotas distintas. Las fechas se calculan automáticamente desde el primer hasta el último día de cada mes.

La aplicación utiliza una pestaña `promociones` en el mismo archivo de Google Sheets conectado a la agenda. La estructura y las reglas están documentadas en [PROMOCIONES.md](./PROMOCIONES.md).

## Desarrollo local

```bash
npm ci
npm test
npx cap sync android
```

El proyecto empaqueta el contenido de `www/` mediante Capacitor para Android e iOS. Para compilar Android se necesita un JDK 21 y Android SDK configurado.
