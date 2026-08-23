//! Las actualizaciones del proceso nativo.
//!
//! ─── Qué se actualiza por acá y qué no ──────────────────────────────────────
//!
//! **La interfaz no.** Se sirve desde la web, así que un cambio de pantalla
//! llega al reabrir la ventana y no pasa por ningún instalador. Esto es solo
//! para lo que sí vive dentro del ejecutable: el puente con los aparatos.
//!
//! Por eso las actualizaciones son raras —soportar una impresora nueva,
//! básicamente— y por eso pueden permitirse ser lentas y silenciosas.
//!
//! ─── Por qué se instala al cerrar y no al arrancar ──────────────────────────
//!
//! Lo normal en Tauri es comprobar, descargar, instalar y reiniciar de una vez.
//! **Acá no sirve**: esto es un punto de venta. Un reinicio a media venta, con
//! un cliente esperando el vuelto, es peor que quedarse una semana con la
//! versión vieja.
//!
//! Así que se parte en dos. Al arrancar se comprueba y se descarga en segundo
//! plano —sin bloquear nada, y si no hay internet no pasa nada—. Los bytes se
//! guardan en memoria, y **el instalador se lanza cuando la aplicación se
//! cierra**, que es el único momento en que interrumpir no interrumpe.
//!
//! El precio es que la actualización se aplica al día siguiente, cuando el
//! mostrador vuelve a abrir. Para lo que se actualiza acá, es un precio que no
//! se nota.

use std::io::Write;
use std::sync::Mutex;

use tauri::{AppHandle, Manager};
use tauri_plugin_updater::{Update, UpdaterExt};

/// La actualización ya descargada, esperando a que se cierre la aplicación.
///
/// Se guardan el `Update` **y** los bytes: el primero sabe cómo instalarse en
/// esta plataforma, los segundos son el instalador en sí.
#[derive(Default)]
pub struct PendingUpdate(pub Mutex<Option<(Update, Vec<u8>)>>);

/// De dónde se lee qué versión hay publicada.
///
/// Del mismo sitio que sirve la aplicación, para que no haya una dirección más
/// que configurar: si la web está en `https://app.tudominio.com`, el archivo va
/// en `https://app.tudominio.com/updates/latest.json`. En un proyecto de Next
/// eso es dejarlo en `public/updates/`.
pub fn endpoint_for(app_url: &str) -> String {
    format!("{}/updates/latest.json", app_url.trim_end_matches('/'))
}

/// Comprueba y descarga, sin estorbar el arranque.
///
/// Todo lo que puede fallar acá —no hay internet, el archivo no está, el
/// servidor devuelve otra cosa— **no es un error que haya que enseñar**. Que no
/// se pueda actualizar no impide cobrar, y una alerta al abrir la caja por algo
/// que al usuario no le toca resolver es ruido. Se deja dicho en la consola,
/// que es donde lo va a buscar quien esté revisando por qué una tienda sigue
/// con la versión vieja.
pub fn check_in_background(app: AppHandle, endpoint: String) {
    tauri::async_runtime::spawn(async move {
        match download_if_newer(&app, &endpoint).await {
            Ok(Some(version)) => {
                println!("Actualización {version} descargada; se instala al cerrar.");
            }
            Ok(None) => println!("No hay actualizaciones."),
            Err(message) => println!("No se pudo comprobar actualizaciones: {message}"),
        }
    });
}

async fn download_if_newer(
    app: &AppHandle,
    endpoint: &str,
) -> Result<Option<String>, String> {
    let url = endpoint
        .parse()
        .map_err(|e| format!("dirección inválida «{endpoint}»: {e}"))?;

    let updater = app
        .updater_builder()
        .endpoints(vec![url])
        .map_err(|e| e.to_string())?
        .build()
        .map_err(|e| e.to_string())?;

    let Some(update) = updater.check().await.map_err(|e| e.to_string())? else {
        return Ok(None);
    };

    let version = update.version.clone();
    let bytes = update
        .download(|_chunk, _total| {}, || {})
        .await
        .map_err(|e| e.to_string())?;

    // Si ya había una descargada de una comprobación anterior, esta la
    // reemplaza: la última publicada es la que hay que instalar.
    if let Ok(mut pending) = app.state::<PendingUpdate>().0.lock() {
        *pending = Some((update, bytes));
    }

    Ok(Some(version))
}

/// Lanza el instalador, si había algo descargado.
///
/// Se llama al salir. Va con `if let` y no con `unwrap` a propósito: un fallo
/// acá pasaría mientras la aplicación se está cerrando, donde nadie lo vería, y
/// lo peor que produce es quedarse en la versión de antes.
pub fn install_on_exit(app: &AppHandle) {
    // El `State` se ata a una variable: encadenar `.0.lock()` sobre el temporal
    // lo libera antes de terminar de usar el candado.
    let state = app.state::<PendingUpdate>();
    let Ok(mut pending) = state.0.lock() else {
        return;
    };
    let Some((update, bytes)) = pending.take() else {
        return;
    };

    match update.install(bytes) {
        Ok(()) => println!("Instalando la actualización {}.", update.version),
        Err(e) => println!("No se pudo instalar la actualización: {e}"),
    }

    /*
     * Vaciar a mano.
     *
     * Cuando la salida no es una terminal —un registro redirigido a archivo,
     * que es como se mira esto en una tienda— Rust la almacena en un búfer y
     * lo suelta al terminar el proceso. Acá no hay «al terminar»: Tauri sale
     * justo después de este gancho, y lo que quedara en el búfer se perdería.
     * Es decir: se perdería justo la línea que dice si la actualización se
     * instaló, que es la única razón por la que alguien mira este registro.
     */
    let _ = std::io::stdout().flush();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_endpoint_hangs_off_the_app_url() {
        assert_eq!(
            endpoint_for("https://app.nicore.ni"),
            "https://app.nicore.ni/updates/latest.json"
        );
    }

    #[test]
    fn a_trailing_slash_does_not_double_up() {
        // `https://app.nicore.ni//updates/...` daría 404 en casi cualquier
        // servidor, y es un fallo silencioso: la tienda no se actualiza nunca.
        assert_eq!(
            endpoint_for("https://app.nicore.ni/"),
            "https://app.nicore.ni/updates/latest.json"
        );
    }
}
