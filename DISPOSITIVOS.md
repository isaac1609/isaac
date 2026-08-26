# Autorización por dispositivo

La aplicación identifica cada teléfono o navegador mediante un `id_dispositivo` guardado localmente. Al abrir la aplicación por primera vez, solicita el nombre del integrante o del equipo y registra una solicitud pendiente en la pestaña `dispositivos`.

Mientras `autorizacion` sea `No`, el dispositivo no carga Agenda, promociones, servicios ni historial. Solo muestra el mensaje de espera. Para habilitarlo, un administrador debe abrir la pestaña `dispositivos` y cambiar `autorizacion` a `Sí`.

## Columnas de `dispositivos`

| Columna | Uso |
|---|---|
| `id_dispositivo` | Identificador automático del teléfono o navegador. No se debe cambiar. |
| `nombre_dispositivo` | Nombre entregado al solicitar acceso. |
| `autorizacion` | Use `Sí` para permitir el ingreso o `No` para mantenerlo bloqueado. |
| `nivel_acceso` | `administrador`, `trabajador` o `solo lectura`. |
| `estado` | `pendiente`, `autorizado` o `bloqueado`. |
| `fecha_registro` | Fecha y hora del primer registro. |
| `ultima_conexion` | Última conexión comprobada. |
| `permisos` | Texto informativo de las acciones permitidas. |
| `codigo_hash` | Huella irreversible del código; el código real no se guarda en la hoja. |
| `codigo_requerido` | `Sí` para exigir código a dispositivos nuevos. |
| `codigo_usado` | `Sí` cuando el código de un solo uso ya fue utilizado. |
| `codigo_creado_en` | Fecha y hora de generación del código. |
| `codigo_expira_en` | Vencimiento del código, actualmente 15 minutos. |
| `ip_ultima_conexion` | IP pública observada en el último contacto. |
| `ubicacion_aproximada` | Ciudad, región y país estimados por la IP. No es GPS. |
| `proveedor_red` | Proveedor de internet o red móvil estimado. |
| `sistema` | Sistema operativo resumido. |
| `navegador` | Navegador identificado. |
| `zona_horaria` | Zona horaria del dispositivo. |
| `idioma` | Idioma del navegador. |
| `intentos_rechazados` | Cantidad de códigos o accesos rechazados. |
| `ultimo_intento_ingreso` | Fecha y hora del último intento. |
| `resultado_ultimo_intento` | Resultado del intento de ingreso. |
| `ultima_alerta` | Observación de seguridad para revisión administrativa. |
| `ultima_modificacion` | Fecha y hora del último cambio administrativo. |

## Niveles

| Nivel | Acceso |
|---|---|
| `administrador` | Puede consultar y modificar la agenda, gestionar promociones, gestionar servicios y autorizar dispositivos. |
| `trabajador` | Puede consultar y agendar citas. No puede modificar estados, cancelar citas, administrar promociones, servicios ni dispositivos. |
| `solo lectura` | Puede consultar la información. No puede agendar ni modificar. |

## Registro de cambios

Cada alta, edición, inicio, finalización, cancelación, aceptación o bloqueo de una cita se registra en `registro_cambios`, sin agregar columnas a `Agenda`. El registro incluye también la IP observada, ubicación aproximada, sistema, navegador y resultado de la operación.

| Columna | Uso |
|---|---|
| `id_evento` | Identificador del evento de auditoría. |
| `id_cita` | ID de la cita afectada. |
| `id_dispositivo` | Dispositivo que hizo la acción. |
| `accion` | Tipo de acción realizada. |
| `ultima_modificacion` | Fecha y hora del evento. |
| `ip_evento` | IP pública observada en el evento. |
| `ubicacion_aproximada` | Ciudad, región y país estimados. |
| `sistema` | Sistema operativo resumido. |
| `navegador` | Navegador identificado. |
| `resultado` | `ok` o resultado del intento de acceso. |
| `detalle` | Datos resumidos de la modificación. |

## Código de activación

Después de revisar un dispositivo pendiente, el administrador puede presionar **Generar código** desde Configuración. El código real se muestra al administrador en ese momento, dura 15 minutos y puede utilizarse una sola vez. La hoja conserva solamente `codigo_hash`, no el código real. El administrador entrega el código al integrante por un canal confiable; el dispositivo lo ingresa en la pantalla de espera y, si coincide con el registro autorizado, se habilita la app. Los dispositivos nuevos tienen `codigo_requerido=Sí`, por lo que no basta con cambiar la autorización: también se debe entregar el código.

Sin inicio de sesión, el registro identifica el teléfono o navegador, no necesariamente a la persona. Si se desinstala la aplicación, se borran los datos del navegador o se cambia de navegador, se generará un nuevo `id_dispositivo`. La IP y la ubicación son señales de seguridad, no una prueba de identidad. La ubicación es aproximada y no se solicita GPS exacto. Si cambia la IP o el navegador observado, el panel muestra una alerta para revisión.

La IP y la ubicación aproximada se consultan mediante un servicio externo de geolocalización de IP cuando el dispositivo solicita o comprueba acceso. Si ese servicio no está disponible, la autorización sigue funcionando, pero esos campos pueden quedar vacíos. No se guardan GPS exacto, IMEI, número de serie ni una huella agresiva del navegador.
