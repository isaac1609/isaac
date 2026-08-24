# Módulo de promociones y descuentos

La aplicación utiliza la pestaña `promociones` del mismo archivo de Google Sheets que contiene la agenda. La pestaña debe conservar la primera fila como encabezado y respetar estos nombres:

| Columna | Uso |
|---|---|
| `id_promocion` | Identificador de la promoción. |
| `nombre_promocion` | Nombre visible para el equipo. |
| `detalle_beneficio` | Descripción opcional del descuento o beneficio. |
| `rut` | RUT del cliente beneficiario; queda vacío en la promoción base. |
| `mascota` | Mascota beneficiaria; la combinación con el RUT identifica el beneficio. |
| `id_asociacion` | Identificador único de la asociación promoción + RUT + mascota. |
| `mes_agendamiento` | Mes en que se obtiene el beneficio, en formato `YYYY-MM`. |
| `fecha_inicio_agendamiento` | Primer día del mes de agendamiento. |
| `fecha_fin_agendamiento` | Último día del mes de agendamiento. |
| `fecha_agendamiento` | Día exacto en que el beneficiario obtuvo la promoción. |
| `mes_beneficio` | Mes en que se puede utilizar, en formato `YYYY-MM`. |
| `fecha_inicio_beneficio` | Primer día del mes de uso. |
| `fecha_fin_beneficio` | Último día del mes de uso. |
| `ocupada` | `Sí` cuando la promoción ya fue ocupada por una cita del mes de beneficio; en otro caso `No`. |
| `usada` | Indicador histórico de uso. |
| `promocion_valida` | `Sí` mientras sea válida; `No` si la cita de origen o la cita asociada fue cancelada. |
| `estado_cita` | Estado relacionado con la asociación: `pendiente`, `en-proceso`, `realizado` o `cancelado`. |
| `fecha_uso` | Fecha y hora en que se ocupó el beneficio. |
| `id_cita_origen` | ID de la cita creada durante el mes de agendamiento. |
| `id_cita_uso` | ID de la cita que ocupó el beneficio. |
| `creado_en` | Fecha y hora de creación del registro. |

## Reglas de negocio

El módulo permite registrar muchas promociones. Al seleccionar agosto como mes de agendamiento, el formulario propone septiembre como mes de beneficio y calcula automáticamente del día 1 al último día de cada mes. El mes de beneficio se puede cambiar manualmente si se necesita una campaña distinta.

Cuando se crea una cita durante el mes de agendamiento, la aplicación crea una asociación para ese `id_promocion`, RUT y mascota. La misma combinación RUT + mascota no se duplica para la misma promoción. Un mismo RUT con otra mascota puede recibir otra asociación, y un mismo cliente puede tener asociaciones para promociones diferentes.

Cuando se agenda una cita en el mes de beneficio, la alerta solo aparece si coinciden el RUT, la mascota y el rango completo de fechas. Si la cita está fuera del mes de beneficio, no aparece ni se aplica la promoción. Cuando la promoción se aplica, queda `ocupada=Sí` y `usada=Sí`, y se guarda el ID de la cita que la utilizó. Si la cita que generó el beneficio queda `cancelado`, la asociación se marca `promocion_valida=No` y no vuelve a aparecer en el formulario. La misma invalidación se aplica si la cita del mes de beneficio que ocupó la promoción se cancela; por seguridad, esa promoción no se reutiliza automáticamente.

## Uso en la aplicación

Abra el menú y seleccione **Promociones y descuentos**. Cree la promoción, revise el periodo calculado y guárdela. Luego, durante el mes de agendamiento, cada nueva cita con RUT y mascota generará automáticamente su asociación. Durante el mes de beneficio, escriba el RUT y la mascota en el formulario de agenda: si corresponde, aparecerá el aviso verde con el nombre y detalle de la promoción.
