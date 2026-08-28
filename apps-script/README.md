# Respaldo de emergencia con Google Apps Script

Este proyecto sirve como conexión alternativa para Peluditos Spa. La app conserva SheetDB como conexión principal y solo intenta esta URL cuando SheetDB responde con un límite de solicitudes o no está disponible.

El script usa el mismo Spreadsheet de Peluditos Spa y trabaja con las pestañas `Agenda`, `promociones`, `servicios`, `dispositivos` y `registro_cambios`. No crea una copia de datos ni reemplaza la hoja original.

## Publicación

1. Abra Google Apps Script con la cuenta que tiene acceso al Spreadsheet.
2. Cree un proyecto nuevo y copie el contenido de `Code.gs` y `appsscript.json`.
3. En **Implementar → Nueva implementación**, seleccione **Aplicación web**.
4. Seleccione ejecutar como el usuario que implementa la aplicación y permita el acceso de usuarios anónimos que tengan el enlace.
5. Autorice el acceso al Spreadsheet cuando Google lo solicite.
6. Copie la URL que termina en `/exec`.
7. Pegue esa URL en `APPS_SCRIPT_URL` al comienzo del JavaScript de `www/index.html`.

La URL no debe ser la dirección del editor de Apps Script. Debe ser la dirección pública de la implementación y terminar en `/exec`.

## Formato de la comunicación

Las lecturas se realizan con `GET` usando `sheet` y `route` como parámetros. Las escrituras se envían mediante `POST` con un JSON que contiene `method`, `sheet`, `route` y `body`. La respuesta devuelve `{ ok, status, data }`, que la app transforma al formato que ya utiliza.

## Importante

El respaldo se activa por pestaña del navegador cuando aparece el primer error de cuota o disponibilidad. No se guarda toda la app en caché. Las consultas normales a Agenda, promociones y servicios siguen siendo necesarias para mantener la información actualizada mientras SheetDB funcione.
