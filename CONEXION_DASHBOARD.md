# Cotizador Efraín: guardado directo al Dashboard INNVIDA

Al pulsar **Guardar esquema de captura** se crea o actualiza el folio en el historial y esquema de la sesión inmediatamente. En segundo plano se envía a Firebase, sin correo, contraseña, UID visible ni autorización individual de dispositivos.

- Proyecto: **cotizador-30**. Colección: **cotizaciones_efrain**.
- Si ya tienes el Dashboard INNVIDA conectado a esta colección, no tienes que modificarlo. El dashboard conserva su acceso habitual y el permiso de consulta/seguimiento para proteger la información de los pacientes.
- El mismo folio se reutiliza al guardar otra vez; el estado de seguimiento se conserva. Usa Nueva cotización para otro paciente.
- Si la conexión falla, la captura queda en la sesión y el envío se reintenta automáticamente cada minuto y al recuperar internet. Puedes pulsar Sincronizar pendientes. No se pierde la posibilidad de cotizar, editar, exportar JSON o generar PDF.
- El estado «Guardada en el dashboard» aparece solamente cuando Firebase confirma el envío. Si quedan pendientes, exporta JSON antes de cerrar o recargar la página: el historial y la cola no son almacenamiento permanente.
- Se envían datos comerciales de cotización (paciente, médico, KAM, sede, esquema, conceptos e importes); no se envían los PDF originales, imágenes, diagnóstico, fecha de nacimiento, firma, peso ni indicaciones médicas.

## Configuración única para habilitar el guardado directo
1. Abre https://console.firebase.google.com/ y selecciona **cotizador-30**.
2. En Authentication → Sign-in method verifica que Anónimo esté activado. El cotizador crea esta sesión automáticamente, sin mostrar ninguna pantalla de acceso.
3. En Firestore Database → Rules sustituye únicamente el fragmento de Efraín de la versión anterior (funciones efPermiso, efCamposCaptura, efCotizacionValida y bloques cotizaciones_efrain_accesos y cotizaciones_efrain) por el contenido de **Firebase-reglas-integracion.txt**, dentro de match /databases/{database}/documents. No dupliques las funciones ni elimines reglas de otros sistemas. Publica. Si aún no habías agregado el fragmento anterior, inserta el nuevo. No uses reglas globales públicas: cualquier regla comodín que permita el acceso también aplica a las colecciones de Efraín por la combinación OR de reglas.
4. Sube los archivos del ZIP a su repositorio y recarga con Ctrl+F5. Prueba con un paciente ficticio: confirma el estado «Guardada en el dashboard» y verifica la fila del mismo folio en el dashboard.

En esta versión ya no se necesita crear un documento de permiso cotizar para cada navegador. **Cualquier navegador que abra el cotizador puede enviar cotizaciones nuevas** (y actualizar las que creó con su propia identidad anónima). No puede consultar otras cotizaciones ni eliminarlas por estas reglas. Conserva el acceso privado a la aplicación si deseas evitar registros falsos; no publiques vínculos de captura indiscriminadamente. Para datos reales, revisa el acceso y las reglas completas del proyecto.

El dashboard debe disponer del permiso consultar o seguimiento ya configurado para sus usuarios. El cambio es exclusivamente para el guardado del cotizador. Si todavía no habías habilitado la consulta, la lista cotizaciones_efrain_accesos sigue sirviendo para los navegadores del dashboard (campos consultar y seguimiento booleanos).

Pruebas con Firebase simulado. No se ha cambiado la configuración del Firebase real desde este archivo.
