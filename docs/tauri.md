# 🖥️ El ejecutable de escritorio

La aplicación de tienda envuelta en una ventana nativa, para poder descargar un
`.exe` desde una landing e instalarlo en el mostrador.

Solo el **store** se empaqueta. El console es para el personal de Nicore y vive
bien en un navegador.

## La decisión de fondo: el ejecutable no lleva la interfaz dentro

Es lo que separa este montaje de un Tauri corriente, y conviene entenderlo antes
de tocar nada.

Hay dos maneras de empaquetar una aplicación web con Tauri:

1. **Meter la interfaz compilada dentro del `.exe`** (`output: "export"`).
2. **Que el `.exe` sea una ventana que carga la aplicación ya desplegada.**

Se eligió la segunda, por tres razones que son de este proyecto y no generales:

**La primera no compila hoy.** `apps/store/proxy.ts` —el control de sesión en el
borde, que además renueva el token vencido— no existe sin servidor, y hay seis
rutas `[uuid]` (`/clientes/[uuid]`, `/caja/[uuid]`, `/catalogo/[uuid]`,
`/auditoria/[uuid]`, `/empleados/[uuid]`, `/proveedores/[uuid]`) que el export
estático solo acepta con `generateStaticParams`, imposible para UUIDs que
todavía no existen. Se podría resolver convirtiendo la app en SPA, pero es
refactor, no configuración.

**Lo único que necesita ser nativo es el puente de aparatos.** Un navegador no
puede emparejar una impresora térmica (el porqué está en
[`pos-be/docs/devices.md`](../../pos-be/docs/devices.md)). El resto de la
aplicación no gana nada por estar dentro del ejecutable.

**Un cambio de interfaz no puede costar un instalador nuevo.** Con la interfaz
dentro, cambiar un color obliga a compilar, publicar y que cada tienda vuelva a
descargar. Con la ventana apuntando a la web desplegada, se despliega y ya.

Lo que se pierde: **no funciona sin internet**. No es una pérdida real hoy —el
backend ya es remoto, así que sin internet no se cobra de ninguna manera—, pero
sí es la línea que habría que cruzar el día que se quiera un punto de venta que
cobre desconectado. Eso sería la opción 1 **más** un backend local, y es otro
proyecto.

## Qué se instaló para poder compilar

| Pieza | Para qué |
|---|---|
| Rust (`rustup`, canal estable) | El proceso nativo |
| Visual Studio Build Tools 2022 con C++ | El enlazador que usa Rust en Windows |
| Windows SDK | Las APIs de bluetooth y de la cola de impresión |
| WebView2 | El motor de la ventana. Windows 11 ya lo trae |
| `@tauri-apps/cli` | En `apps/store`, como dependencia de desarrollo |

## Trabajar

```bash
yarn dev:store      # en una terminal: Next en el 3001
yarn tauri:dev      # en otra: la ventana nativa contra ese mismo servidor
```

La ventana carga `http://localhost:3001`, así que **el recargado en caliente
funciona igual que en el navegador**: se edita una pantalla y se ve en la
ventana. Cambiar interfaz no obliga a recompilar Rust ni a cerrar nada.

Recompilar el proceso nativo solo hace falta al tocar `src-tauri/`.

## Publicar

```bash
NICORE_APP_URL=https://app.tudominio.com yarn tauri:build
```

Deja el instalador en
`apps/store/src-tauri/target/release/bundle/nsis/`. Es un `.exe` NSIS que
instala **para el usuario actual**, sin pedir administrador: en un mostrador
nadie sabe la contraseña de administrador de la máquina.

**Si se olvida `NICORE_APP_URL`**, el ejecutable sale apuntando a `localhost` y
no abre en ninguna computadora que no sea la que lo compiló. Se reconoce de un
vistazo porque la pantalla de error muestra la dirección que intentó.

### La dirección va en dos sitios, y los dos hacen falta

Es la trampa de este montaje. Además de `NICORE_APP_URL`, el dominio tiene que
estar en `src-tauri/capabilities/default.json`:

```json
"remote": {
  "urls": ["http://localhost:3001", "https://app.tudominio.com"]
}
```

Tauri no deja que una página remota llame al proceso nativo si su dirección no
está en esa lista. **El síntoma si falta es engañoso**: la aplicación abre y
funciona entera, pero la pantalla de aparatos dice que estás en un navegador y
no ofrece emparejar nada —porque `window.__nicoreDevices` está, pero cada
llamada la rechaza el permiso—. Se parece a un fallo del puente y es un dominio
sin declarar.

No se rellena solo a propósito: una lista abierta dejaría que cualquier página
que llegara a cargarse en la ventana mandara a imprimir o emparejara aparatos.

## Actualizaciones

**Los cambios de interfaz no son actualizaciones.** Se despliegan en la web y la
tienda los ve al reabrir la ventana. Esto es solo para lo que vive dentro del
ejecutable: el puente con los aparatos. Es decir, casi nunca.

### Se descarga al abrir y se instala al cerrar

Lo normal en Tauri es comprobar, descargar, instalar y reiniciar de una vez.
**Acá no sirve**: un reinicio a media venta, con un cliente esperando el vuelto,
es peor que quedarse una semana con la versión vieja.

Así que está partido en dos. Al arrancar se comprueba y se descarga en segundo
plano —sin bloquear nada; si no hay internet, no pasa nada y no se avisa—. El
instalador se lanza cuando la aplicación **se cierra**, que es el único momento
en que interrumpir no interrumpe. La actualización queda aplicada a la mañana
siguiente.

### Publicar una versión

1. Subir `version` en `src-tauri/tauri.conf.json`.
2. Compilar **con la clave de firma**:

```bash
# Ojo: la variable lleva el CONTENIDO de la clave, no su ruta. La variante
# `_PATH` la entiende `tauri signer`, pero el empaquetador no, y el fallo llega
# al final de una compilación de cinco minutos.
TAURI_SIGNING_PRIVATE_KEY="$(cat ~/.tauri/nicore-updater.key)" TAURI_SIGNING_PRIVATE_KEY_PASSWORD= NICORE_APP_URL=https://app.tudominio.com yarn tauri:build
```

3. Subir a `apps/store/public/updates/` **el instalador** y un `latest.json`:

```json
{
  "version": "0.1.1",
  "notes": "Soporte para la impresora que reportó una tienda.",
  "pub_date": "2026-08-23T00:00:00Z",
  "platforms": {
    "windows-x86_64": {
      "signature": "<el contenido del archivo .sig que dejó la compilación>",
      "url": "https://app.tudominio.com/updates/nicore-pos-0.1.1-x64-setup.exe"
    }
  }
}
```

4. Desplegar. Las tiendas se actualizan solas al siguiente cierre.

La dirección del `latest.json` **no se configura**: se deriva de `NICORE_APP_URL`
(`updater.rs`, `endpoint_for`). Es una dirección menos que mantener sincronizada.

### La clave privada

Está en `~/.tauri/nicore-updater.key` y **no está en el repositorio**. La pública
sí, dentro de `tauri.conf.json`, que es donde tiene que estar.

**Si se pierde la privada, se acabaron las actualizaciones automáticas** para
todo lo ya instalado: la clave pública está dentro de cada ejecutable en la
calle, y sin la privada no se puede firmar nada que esos ejecutables acepten. La
única salida sería que cada tienda reinstalara a mano. Guardala en el gestor de
contraseñas del equipo, no solo en tu disco.

Y ojo con esto: `createUpdaterArtifacts` está activo, así que **compilar sin la
variable de firma falla**. Es a propósito — es preferible un error de
compilación a publicar un instalador que ninguna tienda puede aplicar.

## Cómo llega el puente a la página

El proceso nativo inyecta `window.__nicoreDevices` **antes** de que la página
cargue nada suyo (`lib.rs`, `bridge_script`). Es lo que
`apps/store/lib/device-bridge.ts` busca para saber si está dentro de la
aplicación de escritorio.

Que se inyecte desde fuera es deliberado: **la aplicación web no tiene una sola
línea de código de Tauri**. Sigue funcionando igual en un navegador —donde el
puente no está y la pantalla lo dice con todas las letras—, y el día que se
sirva desde otro sitio no hay que volver a tocarla.

## Los tres caminos hacia un aparato

Cuál se usa lo decide el prefijo del identificador:

| Prefijo | Archivo | Para qué |
|---|---|---|
| `serial:COM3` | `serial.rs` | Puerto COM: cable, o **bluetooth ya emparejado** |
| `printer:EPSON TM-T20III` | `spooler.rs` | Impresora instalada en Windows |
| `bt:AA:BB:CC:DD:EE:FF` | `bluetooth.rs` | Emparejar uno nuevo |

**Que el bluetooth emparejado sea un puerto COM es lo que hace esto viable.**
Windows le asigna uno a cada aparato con perfil de puerto serie, así que no hace
falta escribir una pila bluetooth para imprimir: se empareja una vez con el
diálogo del sistema y a partir de ahí se le habla como a un cable.

La consecuencia práctica está en la pantalla: después de emparejar hay que
volver a buscar eligiendo «Serie» y quedarse con el puerto. Intentar imprimir
sobre el `bt:` devuelve ese mismo mensaje en vez de un error del sistema.

**Por qué la cola de impresión y no WebUSB**: en un mostrador la impresora USB
suele estar instalada con el controlador del fabricante, y entonces el sistema
la tiene tomada. WebUSB no puede reclamar un aparato así. Se manda con tipo de
datos `RAW` para que los códigos ESC/POS lleguen enteros en vez de que el
spooler intente dibujar una página.

## Detalles que no se ven en la firma

**El `vid:pid` viaja aparte del nombre.** `DiscoveredDevice.hints` lleva las
señas que el catálogo compara contra sus `match_patterns` —`04b8:0e28`, el
fabricante, el producto—. Van separadas porque meterlas en el nombre daría
«Impresora (04b8:0e28)» en la lista, que es ruido para quien está eligiendo su
impresora. Es lo que hace que un aparato se reconozca solo.

**El ticket de prueba va en la página de códigos 858.** Mandar UTF-8 crudo a una
térmica es lo que produce los tickets con símbolos raros: la impresora lee byte
a byte contra su tabla, y una «ñ» de dos bytes le sale como dos basuras. La
prueba imprime `áéíóú ñÑ ¿? ¡!` a propósito: si esa línea sale mal, el problema
es la tabla y no el aparato.

**A la gaveta se le manda el pulso de apertura, no el despertador.** El clic se
oye, y es una prueba que no obliga a mirar la pantalla.

**Un lector de códigos no se prueba**, y la respuesta lo dice: para el sistema
es un teclado. La única comprobación real es escanear algo con el cursor puesto
en un campo.

**Si no se llega al servidor, se abre una pantalla local** que lo explica en
español y ofrece reintentar. Sin ella WebView2 muestra su propio error, en
inglés y con jerga de navegador, que en un mostrador no le sirve a nadie.

## La guía para el cliente

`apps/store/public/instalacion.html` — una página suelta, sin dependencias, que
se sirve en `https://app.tudominio.com/instalacion.html`. Es lo que se le manda
a una tienda junto con el enlace de descarga.

**El grueso de la página es el aviso de SmartScreen**, y no por adorno: un
ejecutable sin firmar le muestra a Windows una pantalla azul donde el único
botón visible dice «No ejecutar». Un dueño de ferretería que ve eso asume que le
mandaron un virus. La guía reproduce las dos pantallas —dibujadas con CSS, en la
fuente de Windows y no en la de la marca, para que se reconozcan de un vistazo—
y señala exactamente dónde hay que hacer clic.

Dos cosas hay que cambiar antes de publicarla, ambas marcadas con un comentario
en el archivo: **la dirección del instalador** y **el contacto de soporte**.

Y una que no está en la guía porque no le toca al cliente: **la tienda no puede
crearse sola**. El store no tiene registro —solo entrar, olvidé mi contraseña y
restablecer—, así que la cuenta se crea desde el console con `createStore`, que
pide correo y contraseña del dueño. Entregar el programa son dos cosas: crear la
tienda y mandar el enlace **con** esas credenciales.

## Comprobar

```bash
cd apps/store/src-tauri
cargo test     # el contrato del puente, el ESC/POS y los identificadores
cargo clippy --all-targets
```

El actualizador se comprobó de punta a punta contra un `latest.json` servido
desde el propio `public/`: detecta la versión nueva, la descarga, **valida la
firma** y al cerrar lanza el instalador. Lo único que no se ejerció con un
instalador de verdad es el reemplazo del binario, para no instalar nada en la
máquina de desarrollo.

Lo que no cubren las pruebas es hablarle a un aparato de verdad: eso pide una
impresora enchufada, y es justo lo que hace `printTest` desde la pantalla de
configuración de la tienda.

## Impresión del comprobante de venta

El comprobante de una venta (ticket o factura) **no pasa por ESC/POS**: se
monta en un portal de `document.body` (`#sale-document-print`) y se imprime con
`window.print()`, que en Tauri/WebView2 abre el diálogo de impresión de
Windows. Una térmica instalada con driver imprime la página como imagen, así
que acentos y ñ salen bien. Formato 80 mm por defecto (`@page` con nombre
`sale80`) y carta como segunda opción; el CSS vive en `app/globals.css`.
ESC/POS sigue siendo solo la prueba de la impresora (`test_ticket`); imprimir
la venta por ESC/POS nativo queda para una iteración posterior.
