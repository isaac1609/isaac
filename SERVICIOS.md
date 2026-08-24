# Catálogo de servicios

La aplicación carga el campo **Servicio** desde la pestaña `servicios` del mismo archivo de Google Sheets conectado a la agenda.

## Encabezados

| Columna | Uso |
|---|---|
| `id_servicio` | Identificador interno del servicio. |
| `nombre_servicio` | Texto que aparecerá en el selector del formulario. |
| `activo` | Use `Sí` para mostrarlo o `No` para ocultarlo sin borrar el registro. |

La pestaña se creó con servicios iniciales. El equipo puede agregar nuevas filas respetando esos encabezados. Los registros con `activo=No`, `false`, `inactivo` o `0` no aparecen en el formulario.

Desde **Horas Programadas** se puede presionar **Descargar servicios** para obtener un CSV con los servicios activos.

## Estados del servicio

Al seleccionar una cita pendiente y presionar **Iniciar servicio**, la cita pasa directamente a **En Proceso** y se guarda la hora de inicio. Al volver a presionar el estado, la aplicación ofrece **Finalizar** o **Cancelar**. Ya no se calcula ni se muestra el tiempo de duración; las demás funciones de finalización, observaciones y fotografías se mantienen.
