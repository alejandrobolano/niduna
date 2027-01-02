# Changelog

Todos los cambios relevantes de Niduna se documentan en este archivo mediante
versionado semántico. Cada pull request de producto añade sus cambios a la
sección `Unreleased`; la pull request de publicación los consolida bajo la
versión correspondiente.

## Unreleased

- En pantallas estrechas, el botón flotante de Relevo vuelve a mostrar solo «+» al bajar por Actividad.

- Los Wrapped mensual y anual se muestran hasta tres días, contando el día de cierre.

- Las felicitaciones y los avisos de Niduna pueden actualizarse sin instalar una nueva versión de la app.

- En Relevo, «Registrar» se reduce a un botón «+» al desplazarte y se oculta al ver los accesos rápidos.
- El último día de cada mes y de cada año llega un nuevo Niduna Wrapped por bebé. También encontrarás felicitaciones en fechas especiales.

- En móvil, el botón «Registrar» queda a la derecha y las fechas de Resumen se apilan para que se lean completas.

- En Historias puedes recorrer el año de cada bebé con los cuidados registrados por su familia. Toca el logo de Niduna para volver a Relevo.

- En Resumen puedes consultar hasta un año entre dos fechas. El PDF personalizado prepara los historiales grandes por lotes.

- En Relevo, «Registrar cuidado» vuelve a estar a mano cuando las acciones rápidas quedan fuera de la vista.

- En Ajustes, las cinco monedas se muestran en una sola fila y la selección se distingue mejor en ambos temas.

- Ajustes actualiza los colores al cambiar de tema. En Ajustes y en el panel de cuenta puedes tocar el correo o pasar el cursor sobre él para verlo completo.

- Mejoramos la carga de Historias y del resumen de Registro, los controles de cierre y la lectura de la introducción en pantallas pequeñas.

- Desde el panel de cuenta puedes consultar GitHub Discussions, publicar comentarios a través del bot de Niduna sin compartir tu perfil ni tu correo, o escribir en privado a soporte.

- Mantiene la cabecera visible al cargar Relevo, Bebé y Familia, mejora el correo en el panel de cuenta y separa la actividad al cambiar de familia.

- Reorganiza Bebé, Familia y Ajustes, adapta el panel de cuenta y las confirmaciones a pantallas pequeñas y muestra la estructura de las listas mientras cargan.
- Añade un aviso de Google Calendar cinco minutos antes del inicio de la franja estimada de la próxima toma.

- Da prioridad al historial de Registro y deja sus filtros, el resumen y las exportaciones a mano. En Bebé, separa la vista del perfil de su edición y hace visibles los accesos a Documentos, Contactos, Gastos y Medicamentos.

- Muestra Historias antes de Registrar ahora en móvil, mantiene el acceso flotante cuando los botones de registro quedan fuera de vista y alinea el avatar con el borde de la cabecera.
- Mantiene juntos el estado en directo y el botón de actualizar.
- Añade enlaces directos a Relevo, Registro, Bebé, Familia y sus apartados, manteniendo los enlaces anteriores.

- Reorganiza Relevo en claro y oscuro para consultar de un vistazo la alimentación, el pañal, el sueño y las medidas, con la próxima toma estimada y los accesos de registro a mano.

- Permite consultar, sincronizar y desconectar Google Calendar y cambiar la conservación del evento desde la app nativa, igual que en web.
- Permite vincular Google Calendar desde la app nativa y muestra en el evento el intervalo promedio entre tomas que usa Relevo.

- Evita que el teclado se cierre al enfocar campos de formularios en la web móvil y la PWA.

- Permite vincular Google Calendar y sincronizar una sola franja estimada de próxima toma por bebé y familia.
- Permite sincronizar Google Calendar por familia, explica cuándo no hay una franja vigente y ofrece ejemplos de Hey Google en una ayuda desplegable.
- Conserva por defecto la última estimación vencida en Google Calendar y actualiza el mismo evento cuando hay una nueva.

- Agiliza el cierre del panel de cuenta y del aviso de actualización web, respetando la preferencia de movimiento reducido.

- Muestra sugerencias de texto solo después de introducir al menos dos caracteres y evita actualizar el estado de carga de forma síncrona desde un efecto.
- Oculta el panel de sugerencias cuando no hay coincidencias.
- Añade sugerencias de texto reutilizables para las notas de cuidados y los conceptos de gastos.
- Añade a las notificaciones de cuidados detalles seguros de alimentación, pañal e inicio del sueño sin exponer notas privadas.
- Actualiza la aplicación a Expo SDK 58 y alinea sus dependencias nativas con React Native 0.88.
- Automatiza la creación de una preview Android en EAS después de integrar una pull request en `master`.
- Limita el filtro de administraciones a medicamentos y vacunas con registros en el periodo seleccionado y corrige su terminología.
- Homogeneiza el ancho de Contactos, Documentos, Gastos y Medicamentos, y aplica el mismo flujo modal al añadir, editar o registrar información.
- Unifica la edición de medicamentos, gastos y documentos en formularios modales y evita acciones simultáneas incompatibles.
- Integrate medication administrations into the Relevo activity timeline and reuse controlled dose-unit and time selectors.

### Correcciones

* usa un color de sistema oscuro y estable en el WebAPK para evitar franjas claras incoherentes en la navegación de Android
* muestra en el panel de desarrollo el identificador corto de la versión web cargada para diagnosticar actualizaciones PWA
* alinea las superficies nativas de la PWA con los esquemas claro y oscuro y vuelve a comprobar actualizaciones al reanudar la aplicación móvil
* separa correctamente las superficies del sistema en la PWA: la zona superior sigue el fondo de la pantalla y la inferior prolonga la navegación
* usa la versión desplegada como única fuente de actualización web, evita pedir reinstalar una PWA nueva y coordina el color de las barras del sistema, la navegación y el panel de cuenta en iPhone y Android
* respeta el área segura de iPhone en la PWA instalada, permite actualizarla sin cerrarla, ajusta la posición responsive del acceso flotante y mantiene los recursos familiares en solo lectura para el rol de consulta
* distingue los permisos de notificaciones rechazados y bloqueados, ofrece una recuperación accionable y documenta su activación e instalación PWA por navegador
* entrega la configuración privada de Firebase a las builds Android mediante una variable de archivo segura de EAS
* limita la publicación y notificación de nuevas APK a los cambios de versión y mantiene las builds manuales como pruebas internas por defecto
* corrige el paso de argumentos no interactivos al comando EAS de la build Android preview
* permite que la build Android preview utilice los secretos protegidos del entorno de desarrollo
* evita que pnpm bloquee la instalación temporal de EAS CLI en la build automática de Android
* restaura la carga de estilos y JavaScript de la web tras la actualización a Expo SDK 58
* adapta el seguimiento de medicamentos a móvil y permite guardar registros incompletos con una advertencia preventiva
* permite publicar y abrir correctamente la novedad del seguimiento de medicamentos
* muestra directamente el historial de administraciones y separa la gestión de productos del flujo principal de medicamentos
* reserva un espacio consistente entre el contenido y la navegación inferior en pantallas compactas
* oculta el seguimiento de medicamentos antes del nacimiento y corrige los fallos de la pantalla en web al registrar administraciones
* evita mostrar como novedad a cuentas creadas después de la publicación del cambio
* corrige el desbordamiento horizontal del directorio de contactos en pantallas móviles
* evita que las tarjetas de documentos adopten una altura excesiva en pantallas móviles
* retira la ruta interna de depuración de Expo Router y evita que `dev.niduna.com` sea indexado por buscadores

### Nuevas funciones

* incorpora un seguimiento familiar de medicamentos, vacunas y suplementos con catálogo, dosis y unidades explícitas, confirmación reforzada, historial paginado y permisos por rol
* permite finalizar opcionalmente el sueño en curso al registrar una alimentación o un cambio de pañal, sin asumir que el bebé se despertó
* muestra una sola vez a cada usuario las novedades importantes de Niduna y permite abrir directamente la función anunciada
* permite editar los cuidados recientes directamente desde Relevo y elegir la hora real al terminar un sueño
* permite compartir en Momentos vídeos privados de hasta 15 segundos y 50 MB, con reproducción, pausa y control de sonido
* permite pausar y reanudar los Momentos familiares sin perder el progreso de visualización
* identifica en las notificaciones nativas y web si el nuevo cuidado es una toma, un cambio de pañal o una actualización del sueño
* muestra el intervalo completo de cada sueño y permite corregir sus fechas y horas de inicio y fin con una duración legible
* incorpora un registro de gastos por bebé con moneda de visualización configurable por usuario desde Ajustes, acceso desde Relevo, una interfaz adaptable coherente con Documentos y Contactos, filtros por periodo, categoría y persona, totales, exportación CSV y recuperación de gastos retirados durante 30 días
* muestra en Relevo un rango orientativo para la siguiente toma según el ritmo registrado durante las últimas 24 horas
* permite elegir entre mililitros y onzas líquidas de EE. UU. para introducir y consultar cantidades de alimentación
* permite reutilizar las cantidades de las tres últimas tomas medidas al registrar una alimentación
* permite guardar en PDF el resumen de 24 horas, 7 o 30 días con comparativa, ritmo de cuidados y evolución de medidas
* compara los cuidados registrados con el periodo anterior y detalla la evolución de los pañales y los tipos de alimentación
* recuerda en cada dispositivo el último tipo de alimentación utilizado para cada bebé y aclara las tomas combinadas como “Pecho + fórmula”
* permite reaccionar a los Momentos con seis emociones y muestra al autor una ráfaga de las reacciones recibidas elevándose desde la parte inferior de la foto
* añade widgets de relevo configurables por bebé y accesos rápidos a alimentación, pañal y sueño

### Correcciones

* hace reanudable la subida de vídeos de Momentos, usa directamente el archivo elegido en web y normaliza su duración para evitar fallos o reproducciones instantáneas
* corrige el tamaño y la disposición de los filtros y del formulario de gastos en pantallas móviles web y nativas
* actualiza el widget al volver a la app cuando la unidad de alimentación cambia en otro dispositivo
* mejora el contraste y la selección visual de las cantidades recientes de alimentación
* conserva los registros seleccionados al cambiar de página o de tamaño de página en el historial
* protege los datos del widget al cerrar sesión o perder acceso a un bebé
* abre los accesos del widget en el bebé correcto y evita cargas duplicadas en Relevo
* distribuye las tres tarjetas del widget de forma homogénea en todo el ancho disponible

## [2.2.0](https://github.com/alejandrobolano/niduna/compare/niduna-v2.1.0...niduna-v2.2.0) (2027-01-02)


### Nuevas funciones

* limit monthly and annual Wrapped to a shared configurable three-day window ([bca479b](https://github.com/alejandrobolano/niduna/commit/bca479b8058b3a016141442e2ddae9e83f08fa17))
* manage public stories and recap visibility through isolated Workers KV bindings ([d0a9ae3](https://github.com/alejandrobolano/niduna/commit/d0a9ae3b1e43e364e66190a891eb2833ceb3d521))
* monthly Wrapped, seasonal stories and adaptive care button ([481458c](https://github.com/alejandrobolano/niduna/commit/481458c8abd61f6009dc3165f7a9fce9b367de67))
* schedule monthly recaps and holiday stories and adapt the floating care button ([4179a9f](https://github.com/alejandrobolano/niduna/commit/4179a9f342849db19f023f46255e506ae0ebdc59))


### Correcciones

* collapse floating care access when the start leaves the viewport ([e2250de](https://github.com/alejandrobolano/niduna/commit/e2250de474556c6843a2f7403bb22daf77e82cc9))

## [2.1.0](https://github.com/alejandrobolano/niduna/compare/niduna-v2.0.0...niduna-v2.1.0) (2027-01-01)


### Nuevas funciones

* add annual baby stories, custom summaries and responsive history exports ([be28a02](https://github.com/alejandrobolano/niduna/commit/be28a02f0d1d084610fbccab343a7e05ad4fa039))
* Niduna Wrapped, custom summaries and faster PDF preparation ([e435bd2](https://github.com/alejandrobolano/niduna/commit/e435bd2455e64864d83c2b1d498f4b2c9a22a4dc))
* support annual care summaries and compact mobile controls ([421d264](https://github.com/alejandrobolano/niduna/commit/421d264f37a3ba717f898022a467086aa6a7166d))


### Mantenimiento

* share the date picker and align custom range controls ([7b6cb8d](https://github.com/alejandrobolano/niduna/commit/7b6cb8d5ec94a3901dd7c09de84957ffcd60ca58))

## [2.0.0](https://github.com/alejandrobolano/niduna/compare/niduna-v1.21.0...niduna-v2.0.0) (2026-12-30)


### Nuevas funciones

* adapt settings and loading states and schedule feeding reminders ([317d260](https://github.com/alejandrobolano/niduna/commit/317d2607eeffebc59c5126eb1d76fb88e2d9d6a0))
* add section routes and polish the care handoff ([074e2a2](https://github.com/alejandrobolano/niduna/commit/074e2a2b095c49e92baa00cf9e3ddabebdb72c20))
* collect private feedback and publish reviewed discussions ([024ed66](https://github.com/alejandrobolano/niduna/commit/024ed66914d8303f217ae175e0c490d95d8e5927))
* enhance family screen layout and add member management features ([fb2fdc0](https://github.com/alejandrobolano/niduna/commit/fb2fdc0b6fe8391ce6531f972ddb270d9be7def7))
* **feedback:** link public discussions and private support ([04b3f02](https://github.com/alejandrobolano/niduna/commit/04b3f02430c508ffe633acdd9956a41b028a03bf))
* **feedback:** publish discussions as a repository-scoped GitHub App ([54d3b1b](https://github.com/alejandrobolano/niduna/commit/54d3b1bfecdf7d7dd0267b1f78450857a82d3c80))
* gate public feedback per environment and refine mobile care screens ([ec2a486](https://github.com/alejandrobolano/niduna/commit/ec2a486844d8832fa65c100c040bafeb7e54b493))
* publish confirmed feedback directly to Discussions ([5f8d0fd](https://github.com/alejandrobolano/niduna/commit/5f8d0fd403f6fec0627698a6b61e742d53119b0b))
* redesign care history and baby profile ([014abf2](https://github.com/alejandrobolano/niduna/commit/014abf2988198c17467a926360cd74260fb7335a))
* redesign the care handoff overview ([9c444bb](https://github.com/alejandrobolano/niduna/commit/9c444bbc50288738b5ccc30046cf137c56a0cc8e))
* redesign the care handoff overview ([0372f0a](https://github.com/alejandrobolano/niduna/commit/0372f0ac2dc4f0d7a52a571a8187950276d68397))


### Correcciones

* **feedback:** adjust private support wording ([25711d0](https://github.com/alejandrobolano/niduna/commit/25711d09c221bb185660768247a17c11db33225f))
* **feedback:** reject redirects using Workers-compatible manual mode ([05a3ee0](https://github.com/alejandrobolano/niduna/commit/05a3ee06a208cb22744ab7f36c1fc74f7204f765))
* keep expense currencies in one responsive row ([f1e786c](https://github.com/alejandrobolano/niduna/commit/f1e786cf160f52d21b21c73a13587b811a381338))
* keep mobile care actions accessible around stories ([0469fca](https://github.com/alejandrobolano/niduna/commit/0469fca609cca818b0442f86d78e179d494ff310))
* keep navigation visible while loading and scope family activity ([3119e4d](https://github.com/alejandrobolano/niduna/commit/3119e4d7d5a5a145b0f200a6ee0a71a01810222f))
* refresh settings on theme changes and share account identity ([203a973](https://github.com/alejandrobolano/niduna/commit/203a973022fa4789ef3e79e5c03c75e4804f0063))


### Mantenimiento

* isolate care presentation logic and compact account identity ([423df9f](https://github.com/alejandrobolano/niduna/commit/423df9ffa66f95732f120014c282fe2c933ef3aa))

## [1.21.0](https://github.com/alejandrobolano/niduna/compare/niduna-v1.20.0...niduna-v1.21.0) (2026-12-27)


### Nuevas funciones

* link Google Calendar from native and show feeding average ([79d0849](https://github.com/alejandrobolano/niduna/commit/79d0849b260f8fcf5f76ea8a26244b8a38fc35d7))
* manage Google Calendar from native settings ([607b900](https://github.com/alejandrobolano/niduna/commit/607b900c217d5f2b008cee60429b6ba0365c05b7))

## [1.20.0](https://github.com/alejandrobolano/niduna/compare/niduna-v1.19.1...niduna-v1.20.0) (2026-12-23)


### Nuevas funciones

* add family feeding estimates to Google Calendar ([2560619](https://github.com/alejandrobolano/niduna/commit/2560619fbf80676906b30934462f30fe4465fcf5))
* prepare isolated Google Calendar production rollout ([e4fb094](https://github.com/alejandrobolano/niduna/commit/e4fb094edafe22007dc431b7d2d920c79fa070ec))
* request Google Calendar sync from settings ([5f9d316](https://github.com/alejandrobolano/niduna/commit/5f9d316e6cfb31b8b65d3635353768719b7b8848))
* retain the last Google Calendar estimate by default ([4bd6213](https://github.com/alejandrobolano/niduna/commit/4bd621310bcdfbb5e57f83bb9239b04560584ac5))
* sync family feeding estimates to Google Calendar ([0f103a5](https://github.com/alejandrobolano/niduna/commit/0f103a590656a05d5ccf25b61e2ebb80a93adaf0))


### Correcciones

* clarify Google Calendar sync results ([e01d3a2](https://github.com/alejandrobolano/niduna/commit/e01d3a23df05e6721b62a0fb8a733f4d9a9a2864))
* keep mobile web form inputs focused ([b512dea](https://github.com/alejandrobolano/niduna/commit/b512dea094dbeeb80870a914d168156ff6c52e3f))

## [1.19.1](https://github.com/alejandrobolano/niduna/compare/niduna-v1.19.0...niduna-v1.19.1) (2026-12-11)


### Correcciones

* enforce reader permissions and iOS safe areas ([00de7e6](https://github.com/alejandrobolano/niduna/commit/00de7e69e87ffb63a0f140ca9bae73ac65b06e0f))
* refine web overlay transitions ([3c3eb3f](https://github.com/alejandrobolano/niduna/commit/3c3eb3f3e15a2901b7adf2b57a5b39cd9b1e3f8b))

## [1.19.0](https://github.com/alejandrobolano/niduna/compare/niduna-v1.18.0...niduna-v1.19.0) (2026-11-17)


### Nuevas funciones

* add reusable text suggestions for care notes and expense concepts ([5cbb638](https://github.com/alejandrobolano/niduna/commit/5cbb638a9a1cafa502622f2caba21a4198859cb1))
* enhance text suggestions logic to require minimum input length and improve loading state management ([499f9bf](https://github.com/alejandrobolano/niduna/commit/499f9bf18c75281bb34f5cbb78ef17a1b041ea06))
* implement autocomplete suggestions for care notes and expense c… ([d86bc6d](https://github.com/alejandrobolano/niduna/commit/d86bc6d180b94c18d1affd7b02cc88513e0861b3))
* implement autocomplete suggestions for care notes and expense concepts ([2c1f28a](https://github.com/alejandrobolano/niduna/commit/2c1f28a5ada8648115251d19bcdc119c36093065))


### Correcciones

* update autocomplete suggestions handling and improve type definitions ([c7639c4](https://github.com/alejandrobolano/niduna/commit/c7639c41766a87c4b6d319c8c8a55f87e1f0b60b))

## [1.18.0](https://github.com/alejandrobolano/niduna/compare/niduna-v1.17.2...niduna-v1.18.0) (2026-11-17)


### Nuevas funciones

* add care details to notifications ([9902159](https://github.com/alejandrobolano/niduna/commit/9902159870b08f22f6f33947b5dfbdf4ad069a9b))


### Correcciones

* recover notification permissions ([35fee0f](https://github.com/alejandrobolano/niduna/commit/35fee0fd9fd1e4e075ebe2cdf72ddaf0b6dc6b90))

## [1.17.2](https://github.com/alejandrobolano/niduna/compare/niduna-v1.17.1...niduna-v1.17.2) (2026-10-31)


### Correcciones

* provide Firebase config through EAS ([eab39d2](https://github.com/alejandrobolano/niduna/commit/eab39d26a72ae9e581d0f90f757bf5359dcae150))
* provide Firebase config through EAS ([c257b16](https://github.com/alejandrobolano/niduna/commit/c257b16ed26bc021b67d2881255c0913fe259705))

## [1.17.1](https://github.com/alejandrobolano/niduna/compare/niduna-v1.17.0...niduna-v1.17.1) (2026-10-31)


### Correcciones

* publish Android previews only on releases ([ad0309c](https://github.com/alejandrobolano/niduna/commit/ad0309c8961472db9bcc7c30d11cec38adeca4d9))
* publish Android previews only on releases ([5fa9835](https://github.com/alejandrobolano/niduna/commit/5fa983594c795224ec97d02bb2c183579cca624d))

## [1.17.0](https://github.com/alejandrobolano/niduna/compare/niduna-v1.16.0...niduna-v1.17.0) (2026-10-31)


### Nuevas funciones

* add medication tracking ([d0713ea](https://github.com/alejandrobolano/niduna/commit/d0713ea12b098eee60459154c12183929702dca1))
* add medication tracking ([e692d0b](https://github.com/alejandrobolano/niduna/commit/e692d0bab6474372c60bd611da07d3aac62b3032))
* simplify medication setup ([bacd349](https://github.com/alejandrobolano/niduna/commit/bacd34909cf2d40225f067ed6b629a097d006f86))
* surface medication activity in handoff ([9fbdc81](https://github.com/alejandrobolano/niduna/commit/9fbdc817f7647e67fc140665f8d3ba0f15091266))
* update screens ([abbfd4d](https://github.com/alejandrobolano/niduna/commit/abbfd4d851a9ec20ee61b31ae930a4f7b8cfd24c))


### Correcciones

* align medication history filters ([ba2532e](https://github.com/alejandrobolano/niduna/commit/ba2532e594a9ebb41aac04af743b1e4ac51b8416))
* align medication history filters ([039f5a8](https://github.com/alejandrobolano/niduna/commit/039f5a8dfaf498a43617fe5111393ef58127c2fe))
* align medication resource workflow ([9bb6b5f](https://github.com/alejandrobolano/niduna/commit/9bb6b5fa763a967afb61dafb19264923cd331934))
* allow medication announcement route ([31f486f](https://github.com/alejandrobolano/niduna/commit/31f486fd28e882cdc5691d20efa5928955105970))
* clarify medication announcement copy ([c2f3643](https://github.com/alejandrobolano/niduna/commit/c2f3643a9474f51c09046f3ed5e78efa173a8c81))
* expose development secrets to Android build ([f480ac7](https://github.com/alejandrobolano/niduna/commit/f480ac793f47eb68992418c11bb65765ba9cb012))
* expose development secrets to Android preview build ([c630a4c](https://github.com/alejandrobolano/niduna/commit/c630a4c8daec2f7bf3d690f8b920f6bad59c1074))
* forward Android preview flags to EAS ([c28c574](https://github.com/alejandrobolano/niduna/commit/c28c574a3a9df0a66da88d20b0e7d3ecc2d2f170))
* forward EAS build flags correctly ([75c96ca](https://github.com/alejandrobolano/niduna/commit/75c96ca7daa918e01b44f4080813fa96b27dc3f6))
* harden medication tracking experience ([207c62d](https://github.com/alejandrobolano/niduna/commit/207c62df211812723b01c8c88d76f09d22beb206))
* install EAS CLI with npm in Android build ([ea36783](https://github.com/alejandrobolano/niduna/commit/ea3678322d95ac3d2b313d5e1d3d9b902d29ae0f))
* install EAS CLI with npm in CI ([fc5e26c](https://github.com/alejandrobolano/niduna/commit/fc5e26cf35ac7e1b3b1d2b4e3ba6a87587bd97af))
* refine medication responsive flow ([b1c02d8](https://github.com/alejandrobolano/niduna/commit/b1c02d88fe5f2368d814147a10c3197099dacfae))
* reserve compact navigation spacing ([152353d](https://github.com/alejandrobolano/niduna/commit/152353d5aa774cffa88745ef9ac31362bec8ff6f))
* restore Expo 58 web hydration ([9fc9f22](https://github.com/alejandrobolano/niduna/commit/9fc9f22724be717d8fbd175b585abe676539c257))
* restore Expo 58 web hydration ([8a93197](https://github.com/alejandrobolano/niduna/commit/8a93197688c77266176dd070252197302d1472fa))


### Mantenimiento

* prioritize medication history ([8e1809e](https://github.com/alejandrobolano/niduna/commit/8e1809efc9e1304805c000f8573f75a79569838c))
* unify resource screen workflows ([a9e7e47](https://github.com/alejandrobolano/niduna/commit/a9e7e47f07f01f17efdf1143ea96c9973b820276))

## [1.16.0](https://github.com/alejandrobolano/niduna/compare/niduna-v1.15.0...niduna-v1.16.0) (2026-10-25)


### Nuevas funciones

* optionally finish sleep with care ([f83a0d3](https://github.com/alejandrobolano/niduna/commit/f83a0d3920be80cd9d7daeaa07f8dabbe736d3e7))


### Correcciones

* target announcements to existing users ([09c471f](https://github.com/alejandrobolano/niduna/commit/09c471f04b316c1f780fdae0528d65478f60544d))

## [1.15.0](https://github.com/alejandrobolano/niduna/compare/niduna-v1.14.2...niduna-v1.15.0) (2026-10-25)


### Nuevas funciones

* add prenatal contraction timer ([5312629](https://github.com/alejandrobolano/niduna/commit/5312629cc2bfc0303e27b2966ed9e0aaec69d800))
* añadir contador prenatal de contracciones ([b71f2a1](https://github.com/alejandrobolano/niduna/commit/b71f2a1c8db0359800fea794730482d88feb14eb))
* **care:** edit records from handoff ([c13df28](https://github.com/alejandrobolano/niduna/commit/c13df28af913e03eab62321cde32306d05a5624c))
* enhance guided onboarding to require active family and baby ([f30fd84](https://github.com/alejandrobolano/niduna/commit/f30fd844c1da20da5344028566f3b3af7c72a133))
* **product:** announce important updates ([c1c7cfa](https://github.com/alejandrobolano/niduna/commit/c1c7cfaf5bdaf91481ef2770153636434e932525))


### Correcciones

* **care:** refine handoff edit action ([27df2dd](https://github.com/alejandrobolano/niduna/commit/27df2dde6872b92362610a476886604d624f53fb))
* defer prenatal tracker loading ([db75794](https://github.com/alejandrobolano/niduna/commit/db757940b0159458f6399c86af058a1e4faff930))

## [1.14.2](https://github.com/alejandrobolano/niduna/compare/niduna-v1.14.1...niduna-v1.14.2) (2026-10-09)


### Correcciones

* contain contact directory on mobile ([b17cf7e](https://github.com/alejandrobolano/niduna/commit/b17cf7e901ab89c09587355094b6ea73c473a0ff))
* corregir el directorio de contactos en móvil ([2d81bfd](https://github.com/alejandrobolano/niduna/commit/2d81bfdb06ce90391f901b62902d86a14be28105))
* size document cards correctly on mobile ([5bb38f2](https://github.com/alejandrobolano/niduna/commit/5bb38f2521d8abf400da70d2c971d375d6d141cf))

## [1.14.1](https://github.com/alejandrobolano/niduna/compare/niduna-v1.14.0...niduna-v1.14.1) (2026-10-08)


### Correcciones

* impedir la indexación del entorno de desarrollo ([aa17610](https://github.com/alejandrobolano/niduna/commit/aa176100bb6b2951953dd0b701d4f2b2b90bf69c))
* prevent development indexing ([b198ce9](https://github.com/alejandrobolano/niduna/commit/b198ce9fdbc3f6970d6d132403736c501c9acf8a))

## [1.14.0](https://github.com/alejandrobolano/niduna/compare/niduna-v1.13.0...niduna-v1.14.0) (2026-10-06)


### Nuevas funciones

* support videos in family moments ([a6c7ba7](https://github.com/alejandrobolano/niduna/commit/a6c7ba790e895a553a04230f532c27f83a6b85d5))
* vídeos cortos en Momentos familiares ([1c7dcd3](https://github.com/alejandrobolano/niduna/commit/1c7dcd3636ab8a66c47aaaa5705481751fe8783b))


### Correcciones

* increase family story video limit ([e1edbce](https://github.com/alejandrobolano/niduna/commit/e1edbce948e8469fdd2aa0bbb950cf17d4a7f17a))
* read mobile web story videos directly ([40b3fb4](https://github.com/alejandrobolano/niduna/commit/40b3fb485ae72bf5675cf8f4528f0cb7d888116f))
* start resumable video uploads on web ([28f1300](https://github.com/alejandrobolano/niduna/commit/28f1300ec5338e00b62deeb12d61b45904187dbc))
* upload story videos reliably ([379ec29](https://github.com/alejandrobolano/niduna/commit/379ec29b1e99cb4303bb99a78f0909c6bdacfb81))

## [1.13.0](https://github.com/alejandrobolano/niduna/compare/niduna-v1.12.0...niduna-v1.13.0) (2026-10-06)


### Nuevas funciones

* pause family stories and describe care alerts ([aabf2c9](https://github.com/alejandrobolano/niduna/commit/aabf2c9f8567fc008be0ec134136d805fef4b931))
* pause family stories and describe care alerts ([0e87138](https://github.com/alejandrobolano/niduna/commit/0e87138dedf3790b201f77b5d6bb989f02740761))


### Documentación

* update unreleased changelog ([e965922](https://github.com/alejandrobolano/niduna/commit/e965922acaf186b0c200b607a4e125cfc40f2259))

## [1.12.0](https://github.com/alejandrobolano/niduna/compare/niduna-v1.11.0...niduna-v1.12.0) (2026-10-01)


### Nuevas funciones

* **care:** edit complete sleep intervals ([b6fa551](https://github.com/alejandrobolano/niduna/commit/b6fa5514b9301f5a30717d293ded3aa76efcf7c8))
* **care:** edit complete sleep intervals ([ec38ff5](https://github.com/alejandrobolano/niduna/commit/ec38ff5e9737d6170a7001d937fccd68ddd84e9c))

## [1.11.0](https://github.com/alejandrobolano/niduna/compare/niduna-v1.10.0...niduna-v1.11.0) (2026-09-27)


### Nuevas funciones

* **expenses:** add baby expenses feature with CRUD operations and UI integration ([74f654d](https://github.com/alejandrobolano/niduna/commit/74f654d6bad3d8b8d92a9374794354eab8b38321))
* **expenses:** add baby expenses feature with CRUD operations and UI… ([62dd409](https://github.com/alejandrobolano/niduna/commit/62dd409fd7ed0c2f5e3e2d3e97a813715ef3fcf0))
* **expenses:** implement expense recovery and retention features with UI updates ([dbd100d](https://github.com/alejandrobolano/niduna/commit/dbd100d746786f2061c8674aba288bad93d9dcde))


### Correcciones

* **expenses:** adjust mobile layout for expense form and filters ([908cd94](https://github.com/alejandrobolano/niduna/commit/908cd94fb40b1dc44536f57f57d8cf71225b97bf))
* **expenses:** align screen with baby resources ([37c8aad](https://github.com/alejandrobolano/niduna/commit/37c8aad5853e36c0f2bd4dab5e933e2961137b1e))
* **expenses:** complete family expense experience ([3ff51a0](https://github.com/alejandrobolano/niduna/commit/3ff51a0d773582d3b7f9ca0fca5ac191f5c0afdf))
* **expenses:** improve layout and sizing of filters and expense form on mobile screens ([f124cf9](https://github.com/alejandrobolano/niduna/commit/f124cf9d78f497e1f711c09ff34926747df7be9a))
* **expenses:** polish responsive controls ([20d8b8a](https://github.com/alejandrobolano/niduna/commit/20d8b8aeff9628ca13b36e63cc819f07b3634f64))
* **expenses:** remove unsupported CUP preference ([1039cfb](https://github.com/alejandrobolano/niduna/commit/1039cfbea2ce863d7414af82ac5590a54ce19d95))
* **expenses:** unify resource headers and currency display ([2059bf1](https://github.com/alejandrobolano/niduna/commit/2059bf14ff48d5354b1f2987118e361b5e69ca02))

## [1.10.0](https://github.com/alejandrobolano/niduna/compare/niduna-v1.9.0...niduna-v1.10.0) (2026-09-26)


### Nuevas funciones

* estimate next feeding window ([70e33e7](https://github.com/alejandrobolano/niduna/commit/70e33e79d4a1b8b43069f62dd54fbd070b7620c0))
* estimate next feeding window ([fb4b274](https://github.com/alejandrobolano/niduna/commit/fb4b274140aab07e677cc3a5d0dbd7fc1478439f))

## [1.9.0](https://github.com/alejandrobolano/niduna/compare/niduna-v1.8.0...niduna-v1.9.0) (2026-09-23)


### Nuevas funciones

* add feeding volume unit preference ([c4d54af](https://github.com/alejandrobolano/niduna/commit/c4d54afe44754af749d8512bad736cedf7cb0f0e))


### Correcciones

* apply feeding volume preference consistently ([4785ded](https://github.com/alejandrobolano/niduna/commit/4785ded4d2589e9a1d224e12c01745f322f4d6f2))
* refresh widget volume preference ([6cca8ea](https://github.com/alejandrobolano/niduna/commit/6cca8eaa0daaf5d27920567e8f13fa95bb32c6ac))

## [1.8.0](https://github.com/alejandrobolano/niduna/compare/niduna-v1.7.0...niduna-v1.8.0) (2026-09-21)


### Nuevas funciones

* color recent feeding amount chips ([4383d41](https://github.com/alejandrobolano/niduna/commit/4383d419a760263f70842a44c7dec581443d10a7))
* suggest recent feeding amounts ([1c92eaf](https://github.com/alejandrobolano/niduna/commit/1c92eafbe17f9937d4bd9f02005735c5a32c92b8))


### Correcciones

* satisfy recent feeding amount lint rule ([7bb4916](https://github.com/alejandrobolano/niduna/commit/7bb4916cce06030379f51ce9e845d49a45996043))

## [1.7.0](https://github.com/alejandrobolano/niduna/compare/niduna-v1.6.0...niduna-v1.7.0) (2026-09-18)


### Nuevas funciones

* export care summary reports ([0f391e4](https://github.com/alejandrobolano/niduna/commit/0f391e4ae9c2b756e1fdc9b1c098b605854ac264))
* export care summary reports ([e8dccd3](https://github.com/alejandrobolano/niduna/commit/e8dccd3cbf0fa8aeca8f39e90e1df8f14c0e0379))

## [1.6.0](https://github.com/alejandrobolano/niduna/compare/niduna-v1.5.0...niduna-v1.6.0) (2026-09-16)


### Nuevas funciones

* comparar periodos en el resumen de cuidados ([7d6f5e3](https://github.com/alejandrobolano/niduna/commit/7d6f5e333b26f0cfc780bba47cde85bad8343111))
* compare care summary periods ([dfe439d](https://github.com/alejandrobolano/niduna/commit/dfe439d88977e46ad8676cd5e81242d7d53c1cd2))
* detail diaper period changes ([a029896](https://github.com/alejandrobolano/niduna/commit/a02989652fe4202afcc7c8b84aee68fe9152d55c))
* detail feeding period changes ([94f30a1](https://github.com/alejandrobolano/niduna/commit/94f30a19d848b5e35c939230b3d54ce5667c5eb4))


### Correcciones

* preserve paginated record selections ([0a10e26](https://github.com/alejandrobolano/niduna/commit/0a10e265ebce43788e16f2f4e3f0c08c82fb92d8))

## [1.5.0](https://github.com/alejandrobolano/niduna/compare/niduna-v1.4.0...niduna-v1.5.0) (2026-09-16)


### Nuevas funciones

* add family story reactions ([2a40a39](https://github.com/alejandrobolano/niduna/commit/2a40a3931ac9b942a1e08bca6259515ca2bb1238))
* añadir reacciones familiares a los Momentos ([c16d5e4](https://github.com/alejandrobolano/niduna/commit/c16d5e449e1c4ee6a9e4b9a3f00d4abe0cd99a96))
* animate received story reactions ([7c3c1dd](https://github.com/alejandrobolano/niduna/commit/7c3c1dde4b66234d7174e6d694bffe9d0d35e2cd))
* expand family story reactions ([35567e6](https://github.com/alejandrobolano/niduna/commit/35567e62bfcef244dff388e5cb80761166cf8d19))


### Correcciones

* refine story reaction animation ([fa6bafa](https://github.com/alejandrobolano/niduna/commit/fa6bafa25c707bc521036e69da81c2066c17e862))

## [1.4.0](https://github.com/alejandrobolano/niduna/compare/niduna-v1.3.0...niduna-v1.4.0) (2026-09-15)


### Nuevas funciones

* add care widgets and quick actions ([549d67b](https://github.com/alejandrobolano/niduna/commit/549d67b8e82014a9cfd55e74304da576865c6693))
* add care widgets and quick actions ([ebb734e](https://github.com/alejandrobolano/niduna/commit/ebb734e1a1210ab5bd0d4364698d1b82c64d0982))
* configure care widgets per baby ([66b1422](https://github.com/alejandrobolano/niduna/commit/66b1422ef947fffe00c75229edbd5034ce30950e))


### Correcciones

* align Android WorkManager dependencies ([26285e3](https://github.com/alejandrobolano/niduna/commit/26285e3db8df387a18359d2a7d0e24007eaaba6b))
* enforce opaque Android widget background ([2f6f61c](https://github.com/alejandrobolano/niduna/commit/2f6f61cea38238a94dc08fe580421746d8ca98ae))
* harden and align care widgets ([b16434a](https://github.com/alejandrobolano/niduna/commit/b16434a83a84bc382c3ecc5346794da105864760))
* load Android widget implementations ([7e3e0ce](https://github.com/alejandrobolano/niduna/commit/7e3e0cee814806b3a9110d9efc9fc40e06f8725a))
* polish Android care widget actions ([768d454](https://github.com/alejandrobolano/niduna/commit/768d4549ef94128e13fa2318f97c7430e021d9e4))
* polish Android widget and shortcut icons ([3a79c92](https://github.com/alejandrobolano/niduna/commit/3a79c92e82201c8996bbbd6cda76ef9996c16a80))
* render Android widget content ([fd5449a](https://github.com/alejandrobolano/niduna/commit/fd5449ab3d46a29d7c8d3223fd690c03579009c4))
* render widget content on Android launchers ([31fb788](https://github.com/alejandrobolano/niduna/commit/31fb788d220950bdc20d6522d670b8f1ffaeee9b))
* show exact care times in widget ([c5041dd](https://github.com/alejandrobolano/niduna/commit/c5041ddcd183821bc4e7b3e9c589b4ff2e3c02c9))

## [1.3.0](https://github.com/alejandrobolano/niduna/compare/niduna-v1.2.1...niduna-v1.3.0) (2026-09-10)


### Nuevas funciones

* allow adjusting new care record time ([6dd1edc](https://github.com/alejandrobolano/niduna/commit/6dd1edc3548950d91f662d83a082de9654368807))
* allow adjusting new care record time ([faff281](https://github.com/alejandrobolano/niduna/commit/faff281b0499e326ccbf376d0021eceaf77d4820))


### Correcciones

* limit quick care time selection ([a19b4db](https://github.com/alejandrobolano/niduna/commit/a19b4db31256104c688061b958be10f247b19213))
* refresh relative time after saving care ([c13b5c9](https://github.com/alejandrobolano/niduna/commit/c13b5c9e6708a1666e8d61dfec29f340a6c06857))

## [1.2.1](https://github.com/alejandrobolano/niduna/compare/niduna-v1.2.0...niduna-v1.2.1) (2026-09-09)


### Correcciones

* keep care shortcut above navigation ([cca42a3](https://github.com/alejandrobolano/niduna/commit/cca42a3975ec6d7e17b63f58354adbb0afb72734))
* keep quick actions accessible while clipped ([103eb1d](https://github.com/alejandrobolano/niduna/commit/103eb1dc9bd995e4ee3cc9ad613643f515eb539d))
* show care shortcut outside action section ([ba3d0ae](https://github.com/alejandrobolano/niduna/commit/ba3d0aea8577ddd8a1d744f7477d9230a317a365))

## [1.2.0](https://github.com/alejandrobolano/niduna/compare/niduna-v1.1.0...niduna-v1.2.0) (2026-09-08)


### Nuevas funciones

* add quick action visibility logic and UI components for mobile … ([b7681e8](https://github.com/alejandrobolano/niduna/commit/b7681e85dc076733660a971570f61bf52fb88040))
* add quick action visibility logic and UI components for mobile handoff ([d7ffc28](https://github.com/alejandrobolano/niduna/commit/d7ffc28c8891e189a28ca6ca748e719ace6029ac))


### Correcciones

* refresh care activity avatars ([d90e4bc](https://github.com/alejandrobolano/niduna/commit/d90e4bc55bbdaaee7b9c522151e23fede83bd3e5))
* update quickActionsLayout reference type to allow null ([d528e1a](https://github.com/alejandrobolano/niduna/commit/d528e1a8ac55dfc7048b40ec561fcfaefd555c28))


### Mantenimiento

* prioritize care actions across layouts ([e5804d0](https://github.com/alejandrobolano/niduna/commit/e5804d08b549c151addf456aab5d23942b035a60))
* share responsive screen heroes ([03ee4c1](https://github.com/alejandrobolano/niduna/commit/03ee4c1078e1cc277278cf79759e1b5c9c0094f9))

## [1.1.0](https://github.com/alejandrobolano/niduna/compare/niduna-v1.0.0...niduna-v1.1.0) (2026-09-04)


### Nuevas funciones

* add baby contacts directory ([0dcc5b7](https://github.com/alejandrobolano/niduna/commit/0dcc5b781c9e2b2033346c294f56e27b3ed6fba9))
* add baby contacts directory ([cad04f1](https://github.com/alejandrobolano/niduna/commit/cad04f1f985e8136fec879c81baa27d0f1159a66))
* add baby document management features ([430fc8f](https://github.com/alejandrobolano/niduna/commit/430fc8f11c9dae2f73c1be0276f8756aa2cfdd78))
* add birthDate to CareBaby and implement age label formatting in Dashboard ([6082137](https://github.com/alejandrobolano/niduna/commit/60821378dd9ab048eabcf2fad798ac05b50cf27b))
* add care event description and report generation functionality ([9662c09](https://github.com/alejandrobolano/niduna/commit/9662c0975773d29f3db8d8470cbd860b17122ec2))
* add Care Handoff Screen and related care event management funct… ([f3246c0](https://github.com/alejandrobolano/niduna/commit/f3246c05595641cddc418884857e0de43d619e11))
* add Care Handoff Screen and related care event management functionality ([873343d](https://github.com/alejandrobolano/niduna/commit/873343d369e63d8a9be691884e425d51ba27f5c6))
* add contextual guided onboarding ([10a1196](https://github.com/alejandrobolano/niduna/commit/10a1196c0f502c775027f19572ca73968adfd713))
* add daily care summary ([345f239](https://github.com/alejandrobolano/niduna/commit/345f239435e5c1a1f5d44cf44369052bc082beec))
* add daily care summary ([1163aa7](https://github.com/alejandrobolano/niduna/commit/1163aa7c84d08c30878c22817ee2c84d5d5baa97))
* add dedicated account settings screen ([11bb391](https://github.com/alejandrobolano/niduna/commit/11bb391a46967682e6aeb3f149a73d894ae1a79b))
* add deterministic animal avatars ([014dc62](https://github.com/alejandrobolano/niduna/commit/014dc629ae98847aa4adc2d6241be89bd61a68c8))
* add EAS configuration and metro bundler support ([b7f3055](https://github.com/alejandrobolano/niduna/commit/b7f30550b968b61f448b89ddeddff2561a1f8278))
* add family access controls ([107c79f](https://github.com/alejandrobolano/niduna/commit/107c79fa9db2357f0114871377a6fbe0ebc5b832))
* add family care push notifications ([65afcf6](https://github.com/alejandrobolano/niduna/commit/65afcf6b928f2c7caa264577c8cc840d5035623f))
* add full-screen baby photo viewer ([5f3332c](https://github.com/alejandrobolano/niduna/commit/5f3332c62107a2c319350830302e33cbfebbd682))
* add guided onboarding ([4520843](https://github.com/alejandrobolano/niduna/commit/45208433dae38e9c8a0dea82a3f9d4ee395ea26e))
* add help center and release automation ([f8775b6](https://github.com/alejandrobolano/niduna/commit/f8775b625a1e2ac591daa2a5ae5bbfa9c844e7b4))
* add help center and release automation ([d1b1d3b](https://github.com/alejandrobolano/niduna/commit/d1b1d3b302966da42cb6027fc650e9bade2999d6))
* add playful baby profile design ([4a7d249](https://github.com/alejandrobolano/niduna/commit/4a7d24925f3dd373cd30a822d74cef90f7caa425))
* add private baby profile photos ([3d872ec](https://github.com/alejandrobolano/niduna/commit/3d872ecaa19b68029ca29ce18e045e34fb3f3e2e))
* add private baby profile photos ([2f946a8](https://github.com/alejandrobolano/niduna/commit/2f946a84816c9d978b9b55906f2ae6b85a405ce1))
* add private family stories ([7ba7f66](https://github.com/alejandrobolano/niduna/commit/7ba7f666b38af7bf772b1769d078261e9e632ba1))
* add refresh functionality to DashboardContent with loading state management ([c54b7d1](https://github.com/alejandrobolano/niduna/commit/c54b7d1f29f9ec49ac2ee6a8520dda575f4f38bd))
* add routed settings and release versioning ([a4c7027](https://github.com/alejandrobolano/niduna/commit/a4c70276ea2f81b5771454071e3f0b9053ac9b90))
* add secure account deletion flow ([82e7e3f](https://github.com/alejandrobolano/niduna/commit/82e7e3f864e506063ff587977d43a5ed394bf7b9))
* add secure account deletion flow ([c22846e](https://github.com/alejandrobolano/niduna/commit/c22846e462991d1ea7c76baf61b8d82c506d2dcc))
* add story notifications and preferences support ([5623a5b](https://github.com/alejandrobolano/niduna/commit/5623a5b0b8d9dba2475d00a1a637c1ed37531897))
* add story notifications and preferences support ([2bad266](https://github.com/alejandrobolano/niduna/commit/2bad2662596942f6b0374be2a07afbfbc52d3c28))
* add TypeScript declaration for CSS modules ([0d0db6d](https://github.com/alejandrobolano/niduna/commit/0d0db6d746f8390e7fe87409017929e23e02113a))
* add weight conversion functions and update baby profile to use kilograms ([d81cf38](https://github.com/alejandrobolano/niduna/commit/d81cf3812b04bd03141cb6bfcf2653690d46fc16))
* allow deleting owned families with account ([f143673](https://github.com/alejandrobolano/niduna/commit/f1436732c61c84f8a6dec3c93979eac8bf649e79))
* allow family ownership transfer ([659c87f](https://github.com/alejandrobolano/niduna/commit/659c87f3304513394cc895ec067bc79933c2d91c))
* añadir historias familiares privadas de 24 horas ([6161036](https://github.com/alejandrobolano/niduna/commit/6161036ab0579d0728660b89b0433ad9d4e9e35b))
* **care:** add pagination controls and new event types in care history ([c57d388](https://github.com/alejandrobolano/niduna/commit/c57d388cde783b0edb7b765f780c255dbc3fa30b))
* **care:** implement PDF report generation and export functionality ([d6de988](https://github.com/alejandrobolano/niduna/commit/d6de9885f4f2e448e3fff3b493bb6ba03604a915))
* **care:** implement PDF report generation and export functionality ([1658927](https://github.com/alejandrobolano/niduna/commit/165892764d2c277cd4598ba73400986476b922d0))
* complete care summary trends ([a709f8e](https://github.com/alejandrobolano/niduna/commit/a709f8e6199f4ecae191d6806e6acf9103a55b4d))
* complete portable data exports ([822f1f1](https://github.com/alejandrobolano/niduna/commit/822f1f11fe5521d7f4475b30f743ad2f769a9900))
* complete portable data exports ([8284301](https://github.com/alejandrobolano/niduna/commit/8284301f36d722896630c5976ac09cc1faed95af))
* complete the first usable baby profile ([0576973](https://github.com/alejandrobolano/niduna/commit/05769737daa8a895100d459eebd2762a8d544a32))
* enhance baby contacts screen and profile with sharing information prompt ([b148084](https://github.com/alejandrobolano/niduna/commit/b148084721d3e9b9de39174e003a820f43556863))
* enhance dashboard layout with responsive text and improved spacing ([29dd669](https://github.com/alejandrobolano/niduna/commit/29dd6695e908698808e1ca041b1d504a465366d7))
* **family-activity:** create family activity panel for displaying audit logs ([c57d388](https://github.com/alejandrobolano/niduna/commit/c57d388cde783b0edb7b765f780c255dbc3fa30b))
* **family-activity:** implement family audit logging and entry descriptions ([c57d388](https://github.com/alejandrobolano/niduna/commit/c57d388cde783b0edb7b765f780c255dbc3fa30b))
* hide care history for expected babies ([a6ca1c9](https://github.com/alejandrobolano/niduna/commit/a6ca1c9003b87133537af089d0f5939f75144d7f))
* hide care history for expected babies ([d3b9cde](https://github.com/alejandrobolano/niduna/commit/d3b9cdeb5216fae6acf175a061f11011e667c8c7))
* implement Android preview availability check and add tests ([8b1ec44](https://github.com/alejandrobolano/niduna/commit/8b1ec44a2fa3821f2be7921d53399c316edc5a89))
* implement Android preview availability check and add tests ([4b2c227](https://github.com/alejandrobolano/niduna/commit/4b2c22718150769d90229442f31eb3226abfca0d))
* implement Android preview updates feature with notification system ([f13021b](https://github.com/alejandrobolano/niduna/commit/f13021bd4e72b4b863c4705d4e1dd09d4c5d41c1))
* implement Android preview updates feature with notification system ([842774c](https://github.com/alejandrobolano/niduna/commit/842774ca6a75e955960e164daadc84574b3c3eec))
* implement baby contact vCard generation and QR code sharing functionality ([63a5488](https://github.com/alejandrobolano/niduna/commit/63a54883ea383dddf52d188e507389afb736be4b))
* implement baby weight progress tracking and associated tests ([8e44051](https://github.com/alejandrobolano/niduna/commit/8e44051e2eb94836995426ae1d83153efeaec8b7))
* implement baby weight progress tracking and associated tests ([84b45e4](https://github.com/alejandrobolano/niduna/commit/84b45e4e4df463e24d4f1a418050aaa8b3ef983d))
* implement care history export functionality and related UI components ([0ae8ef4](https://github.com/alejandrobolano/niduna/commit/0ae8ef49e33ea89d3c8ab916b47e2e5779459587))
* implement daily care summary screen and update navigation ([c5b5222](https://github.com/alejandrobolano/niduna/commit/c5b5222f401a9d22ea7bb7b10cf5e0b24b015a26))
* implement daily care summary screen and update navigation ([3d6c36e](https://github.com/alejandrobolano/niduna/commit/3d6c36ee10de89d8acb888354441431cf0a8df25))
* implement data export functionality with personal and family scopes ([55d4625](https://github.com/alejandrobolano/niduna/commit/55d46251f6424343037c41c8d46fbb58d3379fbc))
* implement explicit family and baby context management ([cec3c4a](https://github.com/alejandrobolano/niduna/commit/cec3c4aa5cde9ff862cf2dbc59ae569dee82babd))
* implement explicit family and baby context management ([daab46e](https://github.com/alejandrobolano/niduna/commit/daab46ef6aef1140179d5008daffb295e85e7795))
* improve contrast, dark mode and mobile layouts ([202aa15](https://github.com/alejandrobolano/niduna/commit/202aa15ed75d97d5bba14ce995c7af20b29b59ef))
* improve dark theme and mobile accessibility ([96bcbf1](https://github.com/alejandrobolano/niduna/commit/96bcbf1c0369600cace1924cde3c501da898e4ed))
* include app link in family invitation message ([8ead6b7](https://github.com/alejandrobolano/niduna/commit/8ead6b7b7eaa7d0b5f3aec4a469dfa66373edf92))
* let families personalize animal avatars ([fee5a58](https://github.com/alejandrobolano/niduna/commit/fee5a58f854d5591a7e9460ebb83e21b47ab9551))
* make baby profile form interactive ([29b9958](https://github.com/alejandrobolano/niduna/commit/29b99587499adcc312ce97dfa5cb665f3a3b8980))
* mock lucide-react-native icons in test files for consistent rendering ([a7cb5fb](https://github.com/alejandrobolano/niduna/commit/a7cb5fb1170e4c361465ecec1eef0d154e626997))
* persist per-device theme preference ([6052173](https://github.com/alejandrobolano/niduna/commit/6052173cda90562b7ef2dd13f8917bdbde5fe70d))
* protect saved baby profile sections ([7a6d415](https://github.com/alejandrobolano/niduna/commit/7a6d41582d8370b32c89602901cefee91d826f31))
* replace adaptive icon with favicon.svg and update favicon path in app.json ([3f3b2d0](https://github.com/alejandrobolano/niduna/commit/3f3b2d0baed952890b60b21f7c1d4de808e16f93))
* replace adaptive icon with favicon.svg and update favicon path in app.json ([1932f2f](https://github.com/alejandrobolano/niduna/commit/1932f2fae7289f7b4336b52fb50085f534313678))
* replace text glyphs with icons from lucide-react-native across … ([20c9f01](https://github.com/alejandrobolano/niduna/commit/20c9f01c30f5bb5c2e2ab776076853b66c859044))
* replace text glyphs with icons from lucide-react-native across various screens ([7aecf64](https://github.com/alejandrobolano/niduna/commit/7aecf641110ebd45fd71e920909626bc5218b083))
* update baby profile components to manage disabled fields and pe… ([45c1814](https://github.com/alejandrobolano/niduna/commit/45c18143fb16f7f9f1177b07632f2f93a794fc8a))
* update baby profile components to manage disabled fields and permissions ([69f9420](https://github.com/alejandrobolano/niduna/commit/69f942068a52c2f77901109a6a06dca0e1906aca))
* update domain references from niduna.com to app.niduna.com acro… ([3661c35](https://github.com/alejandrobolano/niduna/commit/3661c350b8cf5bbcef226b0b091b560f343a423b))
* update domain references from niduna.com to app.niduna.com across documentation and tests ([05de8ad](https://github.com/alejandrobolano/niduna/commit/05de8add37254195555db3d20660374ab279a548))
* update push notification handling and database constraints ([9d4ead9](https://github.com/alejandrobolano/niduna/commit/9d4ead98d1ba9e7839de7fa54c60905be7f52e68))


### Correcciones

* align avatar migration history ([0660fbd](https://github.com/alejandrobolano/niduna/commit/0660fbdbe0e895c06e06cb10c9cca71896ee252a))
* align care history migrations and mapping tests ([b876201](https://github.com/alejandrobolano/niduna/commit/b87620122905ac98b8be399afcbb0e9e67a417aa))
* align care summary cards with handoff ([3e3abd3](https://github.com/alejandrobolano/niduna/commit/3e3abd3b80d71296b8ff96f75c2faff15fa4e4a9))
* align summary cards and baby context ([a099a0e](https://github.com/alejandrobolano/niduna/commit/a099a0efa4760a325ad871671b44c62ba56a3015))
* **care:** export selected records consistently ([33283a0](https://github.com/alejandrobolano/niduna/commit/33283a0df0c68a7b1cdc9cc869a4ac630d380f4c))
* **care:** stabilize personalized report export ([2978a2b](https://github.com/alejandrobolano/niduna/commit/2978a2b910bbc9dfc032a35d27522b61ebc343f0))
* clarify care trend totals ([8514632](https://github.com/alejandrobolano/niduna/commit/8514632ad83c5e3d2bab10cba76177aaaaf9a9e4))
* configure Niduna production domain ([ded3aec](https://github.com/alejandrobolano/niduna/commit/ded3aec63b0ce09be25aa31ccf07d0e76d807965))
* cover mobile web viewport ([45f1a9f](https://github.com/alejandrobolano/niduna/commit/45f1a9fb1c4e9e1a8e03cc18c6ffdef3a5730ba5))
* **database:** extend database schema for baby notes and family audit logs ([c57d388](https://github.com/alejandrobolano/niduna/commit/c57d388cde783b0edb7b765f780c255dbc3fa30b))
* deploy Niduna to development domain ([9903301](https://github.com/alejandrobolano/niduna/commit/990330121a11400b4f05d124bd37261b9b8a3ceb))
* disable react compiler in experiments ([22d6693](https://github.com/alejandrobolano/niduna/commit/22d6693df02d9ee3a76bc5d15c71fabb774d3f16))
* disable react compiler in experiments ([1c76d57](https://github.com/alejandrobolano/niduna/commit/1c76d57cc8b2f97028d5a696e811af4a1de6c02c))
* grant account deletion lookup access ([8730021](https://github.com/alejandrobolano/niduna/commit/8730021b75a2ecd891f1252078c4db8e28975658))
* improve chart axes and interaction ([820a915](https://github.com/alejandrobolano/niduna/commit/820a9150cea31c74b873bd30d5380cf500226c3e))
* improve external contact links ([c799721](https://github.com/alejandrobolano/niduna/commit/c7997211ee130d7bb16636c5f6570bfacb46eda5))
* isolate realtime subscriptions ([93b15ea](https://github.com/alejandrobolano/niduna/commit/93b15ea96e20e8efdaa7b38509feb3042f75f598))
* keep onboarding dismissal explicit ([a07a152](https://github.com/alejandrobolano/niduna/commit/a07a152b657b2ec6dc5e019b962ce24c68467b32))
* keep section url state consistent ([1f251c1](https://github.com/alejandrobolano/niduna/commit/1f251c17b71e0e7a48096bd982cc66b443fb3d99))
* **notifications:** refine notification categories to specific types ([c57d388](https://github.com/alejandrobolano/niduna/commit/c57d388cde783b0edb7b765f780c255dbc3fa30b))
* polish time picker and family naming ([90c4e80](https://github.com/alejandrobolano/niduna/commit/90c4e80f96c02e43df9c3140807ff01551cf6161))
* preserve native onboarding progress ([60a8103](https://github.com/alejandrobolano/niduna/commit/60a8103cba3a4ca98dc7337f322c63d71a210108))
* preserve native onboarding progress ([fd65d96](https://github.com/alejandrobolano/niduna/commit/fd65d96b91626c18cdde68afd3f1f92e80150d45))
* preserve unborn baby measurement permissions ([65d6bde](https://github.com/alejandrobolano/niduna/commit/65d6bdee853a7694ffc4dac67a64c09f909409fc))
* preserve unborn baby measurement permissions ([9bbcc44](https://github.com/alejandrobolano/niduna/commit/9bbcc44ca430ab31cf3bab24d0e4327e50cacf43))
* resolve weight helpers in tests ([cd607c9](https://github.com/alejandrobolano/niduna/commit/cd607c91ea27f83b7d95396bd963383681d730db))
* restrict care sections to born babies ([cc0d8c2](https://github.com/alejandrobolano/niduna/commit/cc0d8c257263a52e10ab11b7d419a6a578e886b7))
* show default avatars in relationship selector ([d0fe800](https://github.com/alejandrobolano/niduna/commit/d0fe800630b0c08fd596a23f9cd3cbb0018a60d2))
* simplify account deletion confirmation ([78d5205](https://github.com/alejandrobolano/niduna/commit/78d5205b81c2afad5fe4641fdb8147825068dc6c))
* stabilize family story viewer ([f00841d](https://github.com/alejandrobolano/niduna/commit/f00841d43fd1a96117ea039b0b7f640078c21b4a))
* stabilize mobile web bottom navigation ([2c83e6a](https://github.com/alejandrobolano/niduna/commit/2c83e6a3f0c139ce2f6246252e3eb2af6faabc1b))
* stabilize mobile web bottom navigation ([0567f4f](https://github.com/alejandrobolano/niduna/commit/0567f4facbd2f60399ad3fcc951d6796a162b868))
* suppress audit during family deletion ([46ab6ae](https://github.com/alejandrobolano/niduna/commit/46ab6ae9db20886cb9c445546b07a2abb176b4d4))
* update placeholder text for family name input ([dd761a1](https://github.com/alejandrobolano/niduna/commit/dd761a12cefc6a014311a9f121a800a9c82aa579))
* update theme without reload ([af0fb59](https://github.com/alejandrobolano/niduna/commit/af0fb595fb38d4ce3898134ac35768939c93d94b))


### Documentación

* detail changes delivered since version 1.0.0 ([5eb7c18](https://github.com/alejandrobolano/niduna/commit/5eb7c18cf39ea565ff89f559ce16f9a1b8355374))
* require changelog updates in product pull requests ([c1f12d9](https://github.com/alejandrobolano/niduna/commit/c1f12d970c6898dfca250e0baa13cfef3f26a5eb))

## [Unreleased]

### Fixed

- El recorrido guiado espera a que existan una familia activa y un bebé antes
  de mostrarse, evitando un onboarding sin contexto útil.
- El widget Android vuelve a mostrar la hora exacta de cada cuidado para evitar
  tiempos relativos obsoletos cuando el sistema retrasa su actualización.
- Corregido el cierre de la aplicación Android al abrir una acción del widget.
- El widget Android actualiza periódicamente los últimos cuidados desde Supabase
  sin exigir que Niduna esté abierta.
- Mejorado el widget Android con tiempos relativos, composición visual de Niduna
  y accesos directos para registrar alimentación, pañal o sueño.
- Alineada la versión de Android WorkManager usada por el widget para evitar clases duplicadas durante la compilación release.
- Corregido el fondo transparente del widget Android desde su contenedor nativo y añadidos iconos propios a sus accesos rápidos.
- Corregida la resolución de los módulos nativos del widget para que Android sincronice
  realmente los últimos cuidados al abrir Niduna.

### Added

- Contador prenatal de contracciones con duración, intervalo, histórico familiar
  persistente, advertencia de seguridad y llamadas rápidas a contactos importantes.
- Cada instancia del widget Android puede configurarse para mostrar un bebé
  diferente y abre sus registros rápidos en el contexto correcto.
- Widget nativo de Relevo para consultar la última alimentación, pañal y sueño
  en Android e iOS, con apertura directa de la pantalla principal.
- Accesos rápidos para registrar alimentación, pañal o sueño desde el icono de
  la aplicación nativa y desde el menú contextual de la PWA.
- El registro de cuidados permite usar la hora actual, indicar que ocurrió hace
  5, 10, 15 o 30 minutos, o elegir una hora concreta de las últimas 2 horas sin
  abandonar el formulario; el historial conserva su edición completa.
- Gestión privada de documentos PDF, JPG y PNG del bebé, organizados por
  categoría y fecha, con opciones para abrir, guardar, editar, retirar y
  restaurar según los permisos familiares.
- Directorio de contactos del bebé con acceso a llamadas, correo y ubicación,
  apertura en aplicaciones de mapas y opciones vCard y QR para guardarlos o
  compartirlos desde otros dispositivos.
- Informes PDF personalizados a partir de los registros seleccionados, con
  columnas y contactos configurables antes de guardarlos o compartirlos.
- Avatares de animales Nuni asignados según la relación familiar o los datos
  del bebé, con posibilidad de elegir otro animal o utilizar una fotografía.
- Las copias personales incluyen los contactos, los metadatos de documentos y
  los archivos publicados aportados por la persona que solicita la descarga.
- Las copias familiares incluyen los contactos, documentos y archivos
  publicados de toda la familia para propietarios y administradores.

### Changed

- La pantalla de Relevo prioriza el registro rápido en todos los tamaños.
- Los encabezados de Relevo, Registro, Bebé, Familia y sus apartados relacionados
  comparten ahora el mismo componente y comportamiento adaptable.
- La actividad reciente muestra el animal o la foto de perfil vigente de quien
  registró cada cuidado.
- Los apartados cumplimentados del perfil del bebé se protegen frente a cambios
  accidentales mediante controles de bloqueo independientes.
- Relevo, Registro y sus pasos del recorrido guiado solo están disponibles
  cuando la familia tiene un bebé nacido al que se pueda realizar seguimiento.
- El centro de ayuda y las pantallas de exportación distinguen entre la copia
  personal y la copia completa de una familia.

### Fixed

- El acceso flotante para registrar cuidados se muestra en cualquier tamaño
  mientras el bloque de acciones no sea completamente visible y mantiene
  una separación cómoda respecto al borde inferior y la navegación nativa.
- La navegación inferior web se mantiene ajustada al viewport visible y aplica
  una sola vez el área segura de Safari y las PWA instaladas en iPhone.

## [1.0.0] - 2026-08-25

### Added

- Primera versión estable para Android, iOS y web.
- Familias privadas con varios bebés, invitaciones y roles de propietario,
  administrador y cuidador.
- Registro compartido de alimentación, pañal, sueño, medidas y notas.
- Historial con filtros, edición, retirada temporal, restauración y exportación.
- Resúmenes de 24 horas, 7 días y 30 días con tendencias de cuidados y medidas.
- Historias familiares privadas que caducan después de 24 horas.
- Notificaciones configurables en aplicaciones nativas y PWA.
- Perfiles del bebé y del usuario con fotografías.
- Pantalla independiente de cuenta y ajustes en `/settings`.
- Recorrido contextual y repetible por Relevo, Registro, Familia y avisos.
- Centro de ayuda con guías paso a paso y preguntas frecuentes.
- Versión actual visible en el panel de cuenta.

## [0.1.0] - 2026-08-22

### Added

- Primera versión beta para coordinación familiar de cuidados, perfiles de bebés,
  registros, historias, notificaciones y exportación de datos.
