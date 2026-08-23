//! El puente con los aparatos del mostrador.
//!
//! Es la implementación de las cuatro funciones que `device-bridge.ts` declara
//! y no implementa: `discover`, `pair`, `probe` y `printTest`. La interfaz ya
//! está escrita contra este contrato y detecta sola si el puente está o no, así
//! que **ninguna pantalla cambia** por que esto exista.
//!
//! Tres caminos, y cuál se usa lo decide el prefijo del identificador:
//!
//! | Prefijo    | Por dónde     | Para qué |
//! |------------|---------------|----------|
//! | `serial:`  | `serial.rs`   | Puerto COM, cable o bluetooth ya emparejado |
//! | `printer:` | `spooler.rs`  | Impresora instalada en Windows |
//! | `bt:`      | `bluetooth.rs`| Emparejar uno nuevo |

pub mod bluetooth;
pub mod escpos;
pub mod model;
pub mod serial;
pub mod spooler;

use model::{DiscoveredDevice, ProbeResult, Target};

/// Qué hay alrededor.
///
/// `transport` acota la búsqueda a lo que el usuario eligió en la pantalla. Sin
/// filtro salen todos, que es lo que hace falta cuando no se sabe por dónde
/// está enchufada la impresora —que es lo normal cuando algo dejó de funcionar
/// y se está averiguando por qué—.
///
/// **Rastrear el aire tarda**, así que el bluetooth solo se rastrea si se pidió
/// bluetooth o no se pidió nada. Meterlo en cada búsqueda de USB serían ocho
/// segundos de espera por una lista que ya estaba.
#[tauri::command]
pub fn discover(transport: Option<String>) -> Vec<DiscoveredDevice> {
    let wanted = transport.unwrap_or_default();
    let all = wanted.is_empty();

    let mut found: Vec<DiscoveredDevice> = Vec::new();

    if all || wanted == "serial" || wanted == "usb" || wanted == "bluetooth" {
        found.extend(serial::discover());
    }
    if all || wanted == "usb" || wanted == "network" {
        found.extend(spooler::discover());
    }
    if all || wanted == "bluetooth" {
        found.extend(bluetooth::discover());
    }

    // El filtro se aplica al final y sobre lo que dijo el sistema, no sobre lo
    // que se buscó: un puerto COM puede resultar ser bluetooth, y esconderlo
    // porque se pidió «serie» dejaría fuera justo el que se estaba buscando.
    if !all {
        found.retain(|device| device.transport == wanted);
    }

    // Dos fuentes pueden dar el mismo aparato —una USB instalada aparece en la
    // cola de impresión y a veces también como puerto—. Se deja la primera:
    // el orden de arriba pone antes la que sabe hablarle directo.
    found.dedup_by(|a, b| a.identifier == b.identifier);
    found
}

/// Empareja a nivel de sistema.
///
/// Solo tiene sentido en bluetooth. Para lo demás devuelve que sí, y no es una
/// mentira piadosa: un cable **está** emparejado por el hecho de estar
/// enchufado, y hacer que la pantalla trate ese caso aparte sería complicarla
/// por una distinción que al usuario no le dice nada.
#[tauri::command]
pub fn pair(identifier: String) -> ProbeResult {
    match Target::parse(&identifier) {
        Err(message) => ProbeResult::failed(message),
        Ok(Target::Bluetooth(mac)) => match bluetooth::pair(&mac) {
            Ok(()) => ProbeResult::ok(),
            Err(message) => ProbeResult::failed(message),
        },
        Ok(_) => ProbeResult::ok(),
    }
}

/// Manda algo mínimo y dice si el aparato lo aceptó.
#[tauri::command]
pub fn probe(identifier: String, kind: String) -> ProbeResult {
    // Un lector de códigos no se prueba desde acá y decirlo es más útil que
    // inventar una prueba: se comporta como un teclado, así que la única
    // comprobación de verdad es escanear algo en un campo con el foco puesto.
    if kind == "BARCODE_SCANNER" {
        return ProbeResult::failed(
            "Un lector de códigos no se puede probar desde acá: para el sistema es un teclado. \
             Poné el cursor en el buscador de productos y escaneá algo; si escribe, funciona.",
        );
    }

    let target = match Target::parse(&identifier) {
        Ok(target) => target,
        Err(message) => return ProbeResult::failed(message),
    };

    // A la gaveta se le manda el pulso de apertura en vez del despertador: el
    // clic se oye, y eso es una prueba que no necesita mirar la pantalla.
    let payload: &[u8] = if kind == "CASH_DRAWER" {
        escpos::DRAWER_KICK
    } else {
        escpos::INIT
    };

    match send(&target, payload) {
        Ok(()) => ProbeResult::ok(),
        Err(message) => ProbeResult::failed(message),
    }
}

/// Imprime una prueba que se pueda leer con la mano.
#[tauri::command]
pub fn print_test(identifier: String, paper_width_mm: u32) -> ProbeResult {
    let target = match Target::parse(&identifier) {
        Ok(target) => target,
        Err(message) => return ProbeResult::failed(message),
    };

    let stamp = chrono::Local::now().format("%d/%m/%Y %H:%M").to_string();
    let ticket = escpos::test_ticket(paper_width_mm, &stamp);

    match send(&target, &ticket) {
        Ok(()) => ProbeResult::ok(),
        Err(message) => ProbeResult::failed(message),
    }
}

/// Manda unos bytes a donde toque.
fn send(target: &Target, payload: &[u8]) -> Result<(), String> {
    match target {
        Target::Serial(port) => serial::write(port, payload),
        Target::Printer(name) => spooler::write(name, payload),
        // Emparejado no es lo mismo que alcanzable: Windows le da a la
        // impresora un puerto COM propio y es a ese puerto al que hay que
        // escribir. Se dice con todas las letras en vez de fallar con un error
        // del sistema que no explica qué hacer.
        Target::Bluetooth(mac) => Err(format!(
            "{mac} está emparejada, pero para imprimir hay que usar el puerto COM que \
             Windows le asignó. Buscá de nuevo eligiendo «Serie» y elegí ese puerto.",
        )),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_scanner_says_why_it_cannot_be_probed() {
        let result = probe("serial:COM3".into(), "BARCODE_SCANNER".into());
        assert!(!result.ok);
        assert!(result.error.unwrap().contains("teclado"));
    }

    #[test]
    fn a_cable_needs_no_pairing() {
        assert!(pair("serial:COM3".into()).ok);
        assert!(pair("printer:Epson".into()).ok);
    }

    #[test]
    fn an_empty_identifier_is_an_error_and_not_a_panic() {
        assert!(!pair("".into()).ok);
        assert!(!probe("".into(), "RECEIPT_PRINTER".into()).ok);
        assert!(!print_test("".into(), 80).ok);
    }

    #[test]
    fn a_paired_bluetooth_says_where_to_print() {
        let result = print_test("bt:AA:BB:CC:DD:EE:FF".into(), 80);
        assert!(!result.ok);
        assert!(result.error.unwrap().contains("COM"));
    }
}
