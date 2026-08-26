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

## Niveles

| Nivel | Acceso |
|---|---|
| `administrador` | Puede consultar y modificar la agenda, gestionar promociones, gestionar servicios y autorizar dispositivos. |
| `trabajador` | Puede consultar y agendar citas. No puede modificar estados, cancelar citas, administrar promociones, servicios ni dispositivos. |
| `solo lectura` | Puede consultar la información. No puede agendar ni modificar. |

## Registro de cambios

Cada alta, edición, inicio, finalización, cancelación, aceptación o bloqueo de una cita se registra en `registro_cambios`, sin agregar columnas a `Agenda`.

| Columna | Uso |
|---|---|
| `id_evento` | Identificador del evento de auditoría. |
| `id_cita` | ID de la cita afectada. |
| `id_dispositivo` | Dispositivo que hizo la acción. |
| `accion` | Tipo de acción realizada. |
| `ultima_modificacion` | Fecha y hora del evento. |
| `detalle` | Datos resumidos de la modificación. |

Sin inicio de sesión, el registro identifica el teléfono o navegador, no necesariamente a la persona. Si se desinstala la aplicación, se borran los datos del navegador o se cambia de navegador, se generará un nuevo `id_dispositivo`.
