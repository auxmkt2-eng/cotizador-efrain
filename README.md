# COTIZACION EFRAIN KAMARIN — SANARÉ

## Abrir
Descomprime la carpeta y abre index.html en Chrome, Edge o Firefox. La herramienta no requiere instalar dependencias ni levantar un servidor. Para una publicación privada autorizada, sube index.html, styles.css, catalog-data.js, pdf.js y app.js al mismo directorio.

## Uso
1. Captura datos de la cotización; la vigencia se calcula inicialmente a 15 días. El IMC se calcula al introducir talla y peso.
2. En Medicamentos y Servicios, elige un concepto del catálogo o captúralo manualmente; puedes editar cantidades y precios en las tablas. El campo Honorario médico no suma hasta que se agrega expresamente a Servicios.
3. La suma usa los importes de cada partida; para servicios aplica el descuento de la partida y posteriormente el IVA del 16% conforme al PDF de referencia. Verifica que esta regla corresponda a cada cotización antes de emitirla.
4. Configura el logotipo y QR oficiales si los tienes como imagen. La tipografía del logotipo es una aproximación; no se incluye un código QR inventado.
5. Previsualiza o descarga el PDF. La generación es directa y local, con tablas editables en el cotizador y salto de página para listados largos.
6. El historial y los esquemas de captura se conservan solo durante la sesión. Para conservar una cotización, usa Guardar cotización JSON y posteriormente Importar cotización guardada. El esquema es una plantilla manual; verifica las indicaciones vigentes, no recomienda tratamientos.

## Catálogo
La base Base_Precios_Sanare ACTUALIZADA.xlsx está precargada: 385 filas de medicamentos, 137 servicios y 6 sedes. La hoja resumen indica 378 medicamentos, pero se conservaron las 385 filas reales. Los códigos EAN repetidos se conservan con sus nombres y presentaciones, porque identifican registros distintos en el Excel. Se conservaron las cuatro tarifas: PMP, Bolsillo, Precio Optimizado y Aseguradora; el selector de tarifa determina los precios sugeridos para nuevas partidas. Si una tarifa es $0.00, el campo se deja vacío para que el usuario indique o confirme manualmente el importe. Todos los precios son editables antes y después de agregar una partida. Las partidas agregadas no se actualizan automáticamente al cambiar de tarifa. La selección de sede rellena el teléfono y domicilio del directorio. Reemplaza el catálogo en Administrar catálogo mediante un archivo CSV o JSON. El CSV acepta coma o punto y coma como separador con encabezados: tipo,codigo,nombre,descripcion,precio. El tipo es medicamento o servicio. Para una base con múltiples tarifas, se aceptan además las columnas pmp, precio_bolsillo, precio_optimizado, precio_aseguradora, o un objeto prices en JSON con pmp/bolsillo/optimizado/aseguradora. Para preservar códigos con ceros iniciales, mantenlos como texto. Los precios deben ser numéricos sin separadores de miles. Los esquemas oncológicos del Excel no se precargan con dosis ni viales; el cotizador admite plantillas de captura manuales durante la sesión. Un JSON admite un array de objetos con type/code/name/desc/price o tipo/codigo/nombre/descripcion/precio. La exportación produce JSON.

## Datos, indicaciones y privacidad
No hay conexiones externas, nube, cuentas ni análisis por IA. Los archivos de indicación se pueden consultar localmente. Los datos de pacientes no se incluyen en el código ni se guardan de forma permanente en el navegador. Los PDF y JSON descargados pueden contener información clínica y deben conservarse en entornos autorizados y protegidos. El archivo catalog-data.js contiene tarifas comerciales internas; no publicar el paquete en un repositorio público. No subir expedientes, cotizaciones generadas o indicaciones médicas al repositorio. Para un entorno clínico multiusuario se necesitarían controles de acceso, persistencia segura y revisión institucional.

## Validaciones
Se verificó la aritmética del ejemplo: medicamentos $10,746.98; servicios $9,605.00; IVA $1,536.80; total $21,888.78. El PDF se renderizó y revisó con ocho medicamentos y tres servicios, además de un caso multipágina. El diseño se reproduce a partir de las capturas recibidas. Puede tener diferencias tipográficas respecto al PDF original, especialmente sin los archivos oficiales de logotipo y QR.

