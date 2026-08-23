//! Las impresoras instaladas en Windows.
//!
//! ─── Por qué hay dos caminos y no uno ───────────────────────────────────────
//!
//! Una térmica se puede alcanzar de dos maneras y las dos hacen falta:
//!
//! - **Por puerto serie** (`serial.rs`), hablándole directo. Es lo que sirve
//!   para las bluetooth y para las de puerto serie de verdad.
//! - **Por la cola de impresión**, que es como está instalada la mayoría de las
//!   USB en un mostrador: alguien puso el controlador del fabricante y desde
//!   entonces el sistema la tiene tomada. **WebUSB no puede reclamar un aparato
//!   así**, y ese es justamente el motivo por el que este proyecto necesita un
//!   proceso nativo.
//!
//! Se manda con tipo de datos `RAW` para que el spooler pase los bytes tal cual
//! y no intente dibujar una página: los códigos ESC/POS tienen que llegar
//! enteros o la impresora escupe la basura en vez de obedecerla.

use super::model::DiscoveredDevice;

#[cfg(windows)]
mod windows_impl {
    use std::ffi::c_void;

    use windows::core::{HSTRING, PCWSTR, PWSTR};
    use windows::Win32::Foundation::HANDLE;
    use windows::Win32::Graphics::Printing::{
        ClosePrinter, EndDocPrinter, EndPagePrinter, EnumPrintersW, OpenPrinterW,
        StartDocPrinterW, StartPagePrinter, WritePrinter, DOC_INFO_1W, PRINTER_ENUM_CONNECTIONS,
        PRINTER_ENUM_LOCAL, PRINTER_INFO_2W,
    };

    use super::super::model::DiscoveredDevice;

    /// Lee una cadena de Windows terminada en cero.
    unsafe fn read(text: PWSTR) -> String {
        if text.is_null() {
            return String::new();
        }
        text.to_string().unwrap_or_default()
    }

    pub fn discover() -> Vec<DiscoveredDevice> {
        unsafe {
            let flags = PRINTER_ENUM_LOCAL | PRINTER_ENUM_CONNECTIONS;
            let mut needed: u32 = 0;
            let mut count: u32 = 0;

            // Primera pasada solo para que diga cuánto ocupa. Falla siempre
            // —con ERROR_INSUFFICIENT_BUFFER— y por eso el error se descarta:
            // lo que interesa es `needed`.
            let _ = EnumPrintersW(flags, PCWSTR::null(), 2, None, &mut needed, &mut count);
            if needed == 0 {
                return Vec::new();
            }

            let mut buffer: Vec<u8> = vec![0; needed as usize];
            if EnumPrintersW(
                flags,
                PCWSTR::null(),
                2,
                Some(&mut buffer),
                &mut needed,
                &mut count,
            )
            .is_err()
            {
                return Vec::new();
            }

            let entries =
                std::slice::from_raw_parts(buffer.as_ptr() as *const PRINTER_INFO_2W, count as usize);

            entries
                .iter()
                .map(|entry| {
                    let name = read(entry.pPrinterName);
                    let port = read(entry.pPortName);
                    let driver = read(entry.pDriverName);

                    // El controlador es la mejor seña que da Windows de qué
                    // aparato es: suele traer la marca y el modelo tal cual
                    // («EPSON TM-T20III Receipt»), que es lo que el catálogo
                    // compara contra sus patrones.
                    let mut hints: Vec<String> = Vec::new();
                    if !driver.is_empty() {
                        hints.push(driver);
                    }
                    if !port.is_empty() {
                        hints.push(port.clone());
                    }

                    // Un puerto `USB00x` o `COMx` dice cómo está enchufada;
                    // cualquier otra cosa —`WSD`, una IP— es de red.
                    let transport = if port.starts_with("USB") {
                        "usb"
                    } else if port.starts_with("COM") {
                        "serial"
                    } else if port.starts_with("BTH") || port.contains("Bluetooth") {
                        "bluetooth"
                    } else {
                        "network"
                    };

                    DiscoveredDevice {
                        name: name.clone(),
                        identifier: format!("printer:{name}"),
                        transport: transport.to_string(),
                        paired: true,
                        hints,
                    }
                })
                .filter(|device| !device.name.is_empty())
                .collect()
        }
    }

    pub fn write(printer_name: &str, payload: &[u8]) -> Result<(), String> {
        unsafe {
            let wide = HSTRING::from(printer_name);
            let mut handle = HANDLE::default();

            OpenPrinterW(PCWSTR(wide.as_ptr()), &mut handle, None)
                .map_err(|e| format!("No se pudo abrir «{printer_name}»: {e}"))?;

            // Desde acá cualquier salida tiene que cerrar el handle, así que el
            // trabajo va en un cierre y el cierre se hace siempre. Dejar un
            // handle abierto deja la impresora tomada hasta reiniciar.
            let result = (|| -> Result<(), String> {
                let doc_name = HSTRING::from("Nicore POS");
                let datatype = HSTRING::from("RAW");
                let info = DOC_INFO_1W {
                    pDocName: PWSTR(doc_name.as_ptr() as *mut u16),
                    pOutputFile: PWSTR::null(),
                    // `RAW` es lo que hace que los códigos ESC/POS lleguen
                    // enteros en vez de que el spooler intente dibujarlos.
                    pDatatype: PWSTR(datatype.as_ptr() as *mut u16),
                };

                let job = StartDocPrinterW(handle, 1, &info);
                if job == 0 {
                    return Err(format!(
                        "«{printer_name}» no aceptó el trabajo: {}",
                        std::io::Error::last_os_error()
                    ));
                }

                StartPagePrinter(handle)
                    .ok()
                    .map_err(|e| format!("«{printer_name}» no abrió la página: {e}"))?;

                let mut written: u32 = 0;
                let sent = WritePrinter(
                    handle,
                    payload.as_ptr() as *const c_void,
                    payload.len() as u32,
                    &mut written,
                );

                let _ = EndPagePrinter(handle);
                let _ = EndDocPrinter(handle);

                if !sent.as_bool() {
                    return Err(format!(
                        "No se pudo escribir en «{printer_name}»: {}",
                        std::io::Error::last_os_error()
                    ));
                }
                if written as usize != payload.len() {
                    return Err(format!(
                        "«{printer_name}» solo recibió {written} de {} bytes.",
                        payload.len()
                    ));
                }
                Ok(())
            })();

            let _ = ClosePrinter(handle);
            result
        }
    }
}

#[cfg(not(windows))]
mod windows_impl {
    use super::super::model::DiscoveredDevice;

    pub fn discover() -> Vec<DiscoveredDevice> {
        Vec::new()
    }

    pub fn write(_printer_name: &str, _payload: &[u8]) -> Result<(), String> {
        Err("La cola de impresión solo existe en Windows.".into())
    }
}

/// Las impresoras que el sistema tiene instaladas.
pub fn discover() -> Vec<DiscoveredDevice> {
    windows_impl::discover()
}

/// Manda los bytes crudos a una impresora instalada.
pub fn write(printer_name: &str, payload: &[u8]) -> Result<(), String> {
    windows_impl::write(printer_name, payload)
}
