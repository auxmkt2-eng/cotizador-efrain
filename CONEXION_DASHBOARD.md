# Cotizador Efraín → Dashboard INNVIDA, sin correo ni contraseña

## Funcionamiento
Al presionar **Guardar esquema de captura**, el cotizador establece automáticamente una sesión Firebase y guarda la cotización. No aparece una ventana de inicio de sesión ni se solicitan credenciales. El dashboard conserva su acceso habitual; después intenta sincronizar las cotizaciones de Efraín automáticamente, sin una segunda contraseña.

- Proyecto Firebase existente: **cotizador-30**.
- Colección exclusiva: **cotizaciones_efrain**. No se modifica ninguna otra colección de cotizaciones.
- Dashboard: registros **SANARE · EFRAÍN** dentro de Sanaré, con los folios EFR-; se incluyen en totales, filtros, gráficas y CSV.
- Se guarda información comercial: paciente, médico, KAM, sede, aseguradora, fechas, esquema, conceptos e importes. No se envían el PDF original, diagnóstico, fecha de nacimiento, peso, firmas, imágenes ni indicaciones médicas.
- Guardar de nuevo la misma captura actualiza su folio; conserva los estatus y comentarios del dashboard. Para otro paciente usa **Nueva cotización**. El folio se conserva al exportar e importar JSON; reimportar un PDF como captura nueva crea otro folio.

## Activación administrativa única (no solicita contraseñas a los usuarios)
1. En Firebase Console abre **cotizador-30 → Authentication → Sign-in method** y activa el proveedor **Anónimo**. No desactives otros proveedores que utilicen tus herramientas.
2. Comprueba las reglas Firestore del proyecto. Integra el fragmento **Firebase-reglas-integracion.txt** dentro del bloque `match /databases/{database}/documents`; NO reemplaces las reglas existentes. Si tenías configuradas las reglas de la versión anterior, no necesitas cambiar el fragmento. Las reglas de Firestore coincidentes se combinan mediante OR; una regla comodín pública puede exponer también estas colecciones. Revisa y restringe cualquier acceso amplio antes de usar datos reales. No uses `allow read, write: if true`.
3. Publica los archivos de cada ZIP en su repositorio respectivo y actualiza con Ctrl+F5. Usa HTTPS o localhost.
4. Abre el cotizador. En el resumen aparecerá automáticamente el estado de la conexión y, si todavía no tiene acceso, el **UID del dispositivo**. Utiliza **Copiar UID**. Abre el dashboard en el dispositivo donde se consultarán las cotizaciones (después de su acceso habitual) y copia su UID del apartado Cotizaciones Efraín.
5. En Firestore crea (o utiliza) la colección **cotizaciones_efrain_accesos**. Para cada UID copiado, crea un documento cuyo ID sea exactamente ese UID. Agrega campos tipo booleano según los permisos:
   - Cotizador: `cotizar: true`; `consultar: false`; `seguimiento: false`.
   - Dashboard de consulta: `cotizar: false`; `consultar: true`; `seguimiento: false`.
   - Dashboard de consulta y seguimiento: `cotizar: false`; `consultar: true`; `seguimiento: true`.
   - Los UID del cotizador y dashboard pueden ser distintos aunque se usen en el mismo equipo. Autoriza cada UID según la función correspondiente.
6. Haz clic en **Reintentar conexión** (si está visible) o recarga la página. Tras esto, no habrá que volver a iniciar sesión ni introducir credenciales para esta integración en el mismo navegador mientras se conserve su identidad de Firebase.
7. Prueba con un paciente ficticio. El cotizador debe mostrar **Guardada en el dashboard · EFR-...** y el dashboard debe mostrar la misma fila. Cambia un importe y vuelve a guardar: se actualiza el registro sin duplicarlo.

### Control de acceso y dispositivos
- La autenticación anónima identifica de manera persistente al navegador, pero no significa que todos tengan permiso. Sólo los UID autorizados administrativamente pueden consultar, guardar o modificar seguimiento.
- Autoriza únicamente navegadores y equipos controlados por personal autorizado. Quien tenga acceso al navegador autorizado hereda su sesión. Si se borra la información del navegador, se cambia de navegador o la cuenta anónima es eliminada, puede cambiar su UID y será necesario autorizar el nuevo dispositivo. Si tu proyecto aplica eliminación automática de usuarios anónimos, revisa el efecto sobre estos permisos.
- Para revocar acceso retira el permiso del documento UID en Firestore. No concedas permisos de lectura a dispositivos de captura si no los necesitan. No compartas credenciales ni archivos de pacientes en GitHub.
- El login habitual del dashboard permanece sin cambios; sólo desaparece la segunda pantalla de Firebase.
- El usuario de captura puede modificar importes en su propio folio; desde el dashboard se permite seguimiento si el UID tiene permiso, no se modifican partidas ni total para evitar diferencias.

### Si no conecta
- "Activa el proveedor Anónimo": el administrador todavía debe habilitarlo en Firebase Authentication.
- "Dispositivo pendiente de autorización": agrega el UID a la colección de accesos con el booleano correcto y reintenta.
- "No se confirmó el guardado": no se ha confirmado el registro en Firebase; conserva el folio y reintenta. Si se tarda, mantén la pestaña abierta hasta recibir confirmación.
- Si un folio confirmado no aparece, quita filtros de fechas y estatus en el dashboard y verifica el mensaje Sincronizado.

Se comprobó localmente el flujo con Firebase simulado. No se han modificado los permisos del proyecto real ni escrito cotizaciones en producción.
