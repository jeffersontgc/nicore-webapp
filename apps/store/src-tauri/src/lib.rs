pub mod devices;
pub mod updater;

use std::net::{TcpStream, ToSocketAddrs};
use std::time::Duration;

use tauri::{WebviewUrl, WebviewWindowBuilder};

/// De dónde se sirve la aplicación.
///
/// ─── Por qué es una variable de compilación y no una constante ──────────────
///
/// El ejecutable **no lleva la interfaz dentro**: es una ventana nativa que
/// carga la aplicación web ya desplegada. Esa fue la decisión de fondo, y la
/// razón es que las tiendas no tengan que descargar un instalador nuevo cada
/// vez que cambia un color o se corrige un texto.
///
/// Por defecto apunta al servidor de desarrollo, así que `tauri dev` funciona
/// sin configurar nada. **Para el instalador que se publica hay que ponerla**:
///
/// ```bash
/// NICORE_APP_URL=https://app.tudominio.com yarn tauri:build
/// ```
///
/// Si se olvida, el ejecutable sale apuntando a `localhost` y no abre en
/// ninguna computadora que no sea esta. Por eso la pantalla de error muestra la
/// dirección que intentó: un instalador mal compilado se reconoce de un
/// vistazo en vez de parecer un problema de internet.
const APP_URL: &str = match option_env!("NICORE_APP_URL") {
    Some(url) => url,
    None => "http://localhost:3001",
};

/// Lo que se ejecuta dentro de la página antes de que cargue nada suyo.
///
/// Acá es donde aparece `window.__nicoreDevices`, que es lo que
/// `lib/device-bridge.ts` busca para saber si está dentro de la aplicación de
/// escritorio. **Se inyecta desde el proceso nativo a propósito**: así la
/// aplicación web no necesita ni una línea de código de Tauri, sigue
/// funcionando igual en un navegador, y el día que se sirva desde otro sitio no
/// hay que volver a tocarla.
///
/// Los nombres de los argumentos van en camelCase porque es como Tauri se los
/// pasa a Rust; el de la orden, en snake_case, porque es el nombre de la
/// función.
fn bridge_script() -> String {
    format!(
        r#"(function () {{
  if (!window.__TAURI_INTERNALS__) return;
  var invoke = function (command, args) {{
    return window.__TAURI_INTERNALS__.invoke(command, args);
  }};

  window.__nicoreAppUrl = {url};

  window.__nicoreDevices = {{
    discover: function (transport) {{
      return invoke("discover", {{ transport: transport || null }});
    }},
    pair: function (identifier) {{
      return invoke("pair", {{ identifier: identifier }});
    }},
    probe: function (identifier, kind) {{
      return invoke("probe", {{ identifier: identifier, kind: kind }});
    }},
    printTest: function (identifier, paperWidthMm) {{
      return invoke("print_test", {{
        identifier: identifier,
        paperWidthMm: paperWidthMm,
      }});
    }},
  }};
}})();"#,
        url = serde_json::to_string(APP_URL).unwrap_or_else(|_| "\"\"".into()),
    )
}

/// Si se puede llegar al servidor antes de intentar cargarlo.
///
/// Se comprueba con una conexión TCP y no con una petición HTTP porque lo que
/// se quiere distinguir es «no hay red / el servidor está caído» de «el
/// servidor contestó algo». Un 500 significa que llegamos, y ahí la aplicación
/// web sabe explicarse mejor que esta pantalla.
///
/// Dos segundos: es un arranque, y a partir de ahí la espera se nota.
fn is_reachable(url: &str) -> bool {
    let rest = match url.split_once("://") {
        Some((scheme, rest)) => {
            let default_port = if scheme == "https" { 443 } else { 80 };
            let authority = rest.split(['/', '?', '#']).next().unwrap_or(rest);
            match authority.rsplit_once(':') {
                Some((host, port)) => match port.parse::<u16>() {
                    Ok(port) => (host.to_string(), port),
                    // Un `:` que no era un puerto (una IPv6 pelada). Que lo
                    // resuelva el sistema.
                    Err(_) => (authority.to_string(), default_port),
                },
                None => (authority.to_string(), default_port),
            }
        }
        None => return false,
    };

    let (host, port) = rest;
    let Ok(addresses) = (host.as_str(), port).to_socket_addrs() else {
        return false;
    };

    addresses
        .into_iter()
        .any(|address| TcpStream::connect_timeout(&address, Duration::from_secs(2)).is_ok())
}

pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(updater::PendingUpdate::default())
        .invoke_handler(tauri::generate_handler![
            devices::discover,
            devices::pair,
            devices::probe,
            devices::print_test,
        ])
        .setup(|app| {
            let reachable = is_reachable(APP_URL);

            // Si no se llega, se abre la pantalla local que explica qué pasó.
            // Sin esto WebView2 muestra su propio error, en inglés y con jerga
            // de navegador, que en un mostrador no le sirve a nadie.
            let target = if reachable {
                WebviewUrl::External(APP_URL.parse()?)
            } else {
                WebviewUrl::App("index.html".into())
            };

            WebviewWindowBuilder::new(app, "main", target)
                .title("Nicore POS")
                .inner_size(1360.0, 860.0)
                // Por debajo de esto la pantalla de cobro empieza a apretarse.
                .min_inner_size(1024.0, 640.0)
                .center()
                // Arranca maximizada: es un punto de venta, vive a pantalla
                // completa y nadie lo va a poner al lado de otra cosa.
                .maximized(true)
                .initialization_script(bridge_script())
                .build()?;

            // Se comprueba después de crear la ventana, no antes: la
            // aplicación tiene que estar utilizable aunque el servidor de
            // actualizaciones no conteste.
            updater::check_in_background(
                app.handle().clone(),
                updater::endpoint_for(APP_URL),
            );

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("no se pudo arrancar la aplicación");

    /*
     * El instalador se lanza al salir.
     *
     * Es lo que permite que actualizar no interrumpa una venta: durante la
     * jornada solo se descarga, y lo que cambia el ejecutable pasa cuando ya
     * no hay nadie cobrando.
     */
    app.run(|handle, event| {
        if matches!(event, tauri::RunEvent::Exit) {
            updater::install_on_exit(handle);
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_script_declares_the_four_functions() {
        let script = bridge_script();
        for name in ["discover", "pair", "probe", "printTest"] {
            assert!(script.contains(name), "falta {name} en el puente");
        }
        // El nombre de la orden en Rust es snake_case; el del puente, camelCase.
        assert!(script.contains("\"print_test\""));
    }

    #[test]
    fn the_url_goes_in_as_json_and_not_pasted() {
        // Si se pegara sin escapar, una comilla en la dirección rompería el
        // script entero y el puente no existiría, sin ningún error visible.
        assert!(bridge_script().contains("window.__nicoreAppUrl = \""));
    }

    #[test]
    fn nonsense_is_not_reachable() {
        assert!(!is_reachable("no-es-una-direccion"));
        assert!(!is_reachable(""));
    }
}
