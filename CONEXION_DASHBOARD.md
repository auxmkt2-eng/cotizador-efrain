# Conexión Cotizador Efraín → Dashboard INNVIDA

## Qué cambia
- El cotizador salva automáticamente la cotización comercial al presionar **Guardar esquema de captura**.
- Se utiliza el proyecto Firebase existente **cotizador-30**, en la colección exclusiva **cotizaciones_efrain**. Las otras colecciones de cotizaciones no se modifican.
- El dashboard lee esta colección en tiempo real y muestra las filas como **SANARE · EFRAÍN**, dentro de la marca Sanaré. Se incluyen en los totales, filtros, gráficas y CSV existentes. Los folios empiezan por EFR-.
- Se guardan datos comerciales: paciente, médico, KAM, sede, aseguradora, fechas, esquema, conceptos e importes. No se envían el PDF original, diagnóstico, fecha de nacimiento, peso, firma, imágenes ni indicaciones médicas.
- Guardar de nuevo una captura con el mismo folio actualiza el mismo documento sin modificar el seguimiento del dashboard. Para un paciente nuevo usa **Nueva cotización**; el identificador se conserva al exportar/importar JSON después de asignarse. Reimportar un PDF como una captura nueva genera un nuevo folio.
- El esquema sin datos de paciente sigue disponible como plantilla local de la sesión, después del guardado confirmado.
- En el dashboard, el seguimiento de Efraín se puede modificar con permiso específico. Los datos comerciales y precios se corrigen desde el cotizador (para no desincronizar importes y partidas).

## Activación única por administrador
No se han modificado las reglas ni escrito datos reales en Firebase desde esta entrega.

1. En Firebase Console abre el proyecto **cotizador-30**. En Authentication activa el proveedor **correo electrónico/contraseña** si aún no está activado; crea cuentas para el personal autorizado. Agrega los dominios donde hospedarás ambos sitios a los dominios autorizados si corresponde. No incluyas contraseñas en GitHub ni en los archivos.
2. En Firestore Database crea la colección **cotizaciones_efrain_accesos**. Crea un documento con ID igual al **UID de Firebase Authentication** de cada usuario autorizado. Agrega campos de tipo booleano:
   - Cotizador: `cotizar: true`; `consultar: false`; `seguimiento: false`.
   - Dashboard (consulta): `cotizar: false`; `consultar: true`; `seguimiento: false`.
   - Dashboard (consulta y seguimiento): `cotizar: false`; `consultar: true`; `seguimiento: true`.
   - Si la misma persona necesita ambas funciones, asigna ambos permisos únicamente si está autorizada.
3. Revisa las reglas actuales con el administrador del proyecto. Integra el contenido de **Firebase-reglas-integracion.txt** dentro del bloque `match /databases/{database}/documents` de las reglas existentes, en lugar de reemplazarlas. Firestore combina las reglas coincidentes mediante OR: si una regla comodín concede acceso a todo el proyecto, también abriría las nuevas colecciones. No uses datos reales hasta eliminar esa exposición o aislar el proyecto de integración. No abras las reglas a `allow read, write: if true`.
4. Publica los archivos actualizados del cotizador en su repositorio y los del dashboard en el suyo. Descomprime cada ZIP y conserva la estructura de carpetas. Actualiza ambas páginas con Ctrl+F5.
5. En el cotizador, utiliza **Conectar cuenta**, o presiona **Guardar esquema de captura** para que pida inicio de sesión. Inicia sesión con la cuenta Firebase autorizada. Guarda una cotización de prueba con datos ficticios: debe aparecer la confirmación con el folio EFR-.
6. En el dashboard entra con tu usuario habitual. En el apartado **Cotizaciones Efraín**, conecta una cuenta Firebase con permiso de consulta. Busca el folio EFR-. Confirma que el total y los conceptos coinciden. Edítalos desde el cotizador y vuelve a guardar; debe actualizarse esa misma fila, no agregarse otra.
7. Para revisar los permisos: prueba con una cuenta sin autorización y confirma que no puede guardar o consultar las cotizaciones. Comprueba que la cuenta de seguimiento no puede editar precios ni eliminar registros.

## Los permisos son independientes del inicio de sesión local del dashboard
Las cuentas locales que ya existían se conservan. Para esta colección se requiere Firebase Authentication y permisos de Firestore reales. No basta con la contraseña local del dashboard. El acceso de Efraín queda deshabilitado hasta configurar estas reglas.

## Diagnóstico si no aparece la cotización
- Si indica "No se confirmó el guardado", revisa el proveedor de Authentication, la cuenta, su documento UID, las reglas y la conexión. No se muestra éxito sin confirmación de Firebase.
- Si indica "Guardada en el dashboard", busca el folio quitando filtros de fecha y estatus. Confirma que el panel Efraín muestre "Sincronizado". La conexión se mantiene durante la sesión del navegador; si caduca, vuelve a conectarte.
- No cierres la pestaña si aún no se confirma el guardado; si reintentas en la misma captura se reutiliza el mismo identificador.
- Firebase SDK se carga por Internet, igual que las fuentes del dashboard. Usa HTTPS o localhost, no una página abierta como archivo local.

**Validación pendiente en producción:** para probar el enlace real es necesario publicar ambos proyectos, habilitar las reglas y usar cuentas autorizadas del proyecto. Se prueban localmente el flujo, el contrato de importes, la identidad del documento y la conversión al modelo del dashboard; no se han enviado datos de pacientes de prueba al Firebase real.
