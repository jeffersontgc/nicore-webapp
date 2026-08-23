//! Bluetooth clásico.
//!
//! ─── Por qué clásico y no BLE ───────────────────────────────────────────────
//!
//! Casi toda térmica de mostrador usa **Bluetooth clásico con perfil de puerto
//! serie (SPP)**. BLE es la minoría y además es lo único que ve un navegador,
//! que es de donde viene todo el malentendido: se prueba con Web Bluetooth, no
//! aparece la impresora, y parece un fallo cuando es que el navegador no puede
//! verla.
//!
//! ─── Qué hace este archivo y qué no ─────────────────────────────────────────
//!
//! Solo **encontrar y emparejar**. Imprimir no pasa por acá: una vez
//! emparejada, Windows le da a la impresora un puerto COM y a partir de ahí es
//! `serial.rs` quien le habla. Escribir una pila SPP propia cuando el sistema
//! ya expone el puerto sería trabajo de sobra y una fuente de fallos nueva.
//!
//! El PIN lo pide el sistema con su propio diálogo. Es a propósito: es la
//! pantalla que la gente ya reconoce, y reimplementarla significaría manejar
//! claves de emparejamiento, que es justo lo que no se quiere hacer a mano.

use super::model::DiscoveredDevice;

#[cfg(windows)]
mod windows_impl {
    use windows::Win32::Devices::Bluetooth::{
        BluetoothAuthenticateDeviceEx, BluetoothFindDeviceClose, BluetoothFindFirstDevice,
        BluetoothFindNextDevice, BLUETOOTH_DEVICE_INFO, BLUETOOTH_DEVICE_SEARCH_PARAMS,
        MITMProtectionNotRequired,
    };
    use windows::Win32::Foundation::HANDLE;

    use super::super::model::DiscoveredDevice;

    /// Cuánto se rastrea el aire, en unidades de 1,28 segundos.
    ///
    /// Seis son casi ocho segundos. Menos y una impresora que tarda en
    /// anunciarse no llega a salir; más y el cajero cree que se colgó.
    const INQUIRY_UNITS: u8 = 6;

    /// Los parámetros de búsqueda, ya rellenos.
    ///
    /// Se piden **las cuatro categorías** —emparejadas, recordadas, conectadas
    /// y desconocidas— porque las dos situaciones reales son distintas: la
    /// impresora nueva que nunca se emparejó, y la de siempre que hoy no
    /// responde. Si solo se pidieran las desconocidas, la segunda no saldría en
    /// la lista y no habría forma de volver a intentarlo desde la pantalla.
    fn search_params(inquire: bool) -> BLUETOOTH_DEVICE_SEARCH_PARAMS {
        BLUETOOTH_DEVICE_SEARCH_PARAMS {
            dwSize: std::mem::size_of::<BLUETOOTH_DEVICE_SEARCH_PARAMS>() as u32,
            fReturnAuthenticated: true.into(),
            fReturnRemembered: true.into(),
            fReturnUnknown: inquire.into(),
            fReturnConnected: true.into(),
            fIssueInquiry: inquire.into(),
            cTimeoutMultiplier: if inquire { INQUIRY_UNITS } else { 0 },
            // Nulo: que use todas las radios del equipo. Un portátil con
            // bluetooth interno más un adaptador USB tiene dos, y elegir una
            // sería adivinar cuál.
            hRadio: HANDLE::default(),
        }
    }

    fn empty_info() -> BLUETOOTH_DEVICE_INFO {
        let mut info = BLUETOOTH_DEVICE_INFO {
            dwSize: std::mem::size_of::<BLUETOOTH_DEVICE_INFO>() as u32,
            ..Default::default()
        };
        info.dwSize = std::mem::size_of::<BLUETOOTH_DEVICE_INFO>() as u32;
        info
    }

    /// La MAC como la escribe todo el mundo: `AA:BB:CC:DD:EE:FF`.
    ///
    /// Windows la guarda como un entero, así que los bytes salen al revés de
    /// como se leen. Sin darles la vuelta, la dirección que muestra la pantalla
    /// no coincide con la que trae pegada el aparato y nadie puede comprobar
    /// que está emparejando el suyo.
    fn format_mac(address: u64) -> String {
        let bytes = address.to_le_bytes();
        format!(
            "{:02X}:{:02X}:{:02X}:{:02X}:{:02X}:{:02X}",
            bytes[5], bytes[4], bytes[3], bytes[2], bytes[1], bytes[0]
        )
    }

    fn read_name(raw: &[u16; 248]) -> String {
        let end = raw.iter().position(|&c| c == 0).unwrap_or(raw.len());
        String::from_utf16_lossy(&raw[..end]).trim().to_string()
    }

    /// Recorre lo que haya y lo devuelve.
    fn collect(inquire: bool) -> Vec<DiscoveredDevice> {
        let mut found: Vec<DiscoveredDevice> = Vec::new();
        let params = search_params(inquire);
        let mut info = empty_info();

        unsafe {
            let handle = match BluetoothFindFirstDevice(&params, &mut info) {
                Ok(handle) if !handle.is_invalid() => handle,
                // Sin radio, o sin nada alrededor. No es un fallo que haya que
                // contar: la pantalla ya sabe decir «no se encontró nada».
                _ => return found,
            };

            loop {
                let address = info.Address.Anonymous.ullLong;
                let mac = format_mac(address);
                let name = read_name(&info.szName);
                let paired = info.fAuthenticated.as_bool();

                found.push(DiscoveredDevice {
                    name: if name.is_empty() {
                        format!("Aparato bluetooth {mac}")
                    } else {
                        name.clone()
                    },
                    identifier: format!("bt:{mac}"),
                    transport: "bluetooth".to_string(),
                    paired,
                    // El nombre anunciado es la única seña que da el bluetooth
                    // clásico —no hay vid:pid— y suele traer el modelo dentro
                    // («XP-58IIH»), que es lo que el catálogo compara.
                    hints: if name.is_empty() { Vec::new() } else { vec![name] },
                });

                info = empty_info();
                if BluetoothFindNextDevice(handle, &mut info).is_err() {
                    break;
                }
            }

            let _ = BluetoothFindDeviceClose(handle);
        }

        found
    }

    pub fn discover() -> Vec<DiscoveredDevice> {
        collect(true)
    }

    /// Empareja, enseñando el diálogo del sistema si hace falta un PIN.
    pub fn pair(mac: &str) -> Result<(), String> {
        // Hay que volver a encontrarlo: la API empareja sobre la ficha que
        // devolvió la búsqueda, no sobre una dirección suelta.
        let params = search_params(true);
        let mut info = empty_info();

        unsafe {
            let handle = match BluetoothFindFirstDevice(&params, &mut info) {
                Ok(handle) if !handle.is_invalid() => handle,
                _ => return Err("No hay bluetooth disponible en este equipo.".into()),
            };

            let mut target: Option<BLUETOOTH_DEVICE_INFO> = None;
            loop {
                if format_mac(info.Address.Anonymous.ullLong) == mac {
                    target = Some(info);
                    break;
                }
                info = empty_info();
                if BluetoothFindNextDevice(handle, &mut info).is_err() {
                    break;
                }
            }
            let _ = BluetoothFindDeviceClose(handle);

            let mut device = target.ok_or_else(|| {
                format!("No se encontró {mac}. Encendelo y dejalo visible, y probá de nuevo.")
            })?;

            if device.fAuthenticated.as_bool() {
                return Ok(());
            }

            // `None` en las credenciales es lo que hace que salga el diálogo
            // del sistema. Pasar un PIN acá significaría adivinarlo, y el 0000
            // de las térmicas chinas no es universal.
            let code = BluetoothAuthenticateDeviceEx(
                None,
                None,
                &mut device,
                None,
                MITMProtectionNotRequired,
            );

            if code == 0 {
                Ok(())
            } else {
                Err(format!(
                    "No se pudo emparejar {mac} (error {code} del sistema)."
                ))
            }
        }
    }
}

#[cfg(not(windows))]
mod windows_impl {
    use super::super::model::DiscoveredDevice;

    pub fn discover() -> Vec<DiscoveredDevice> {
        Vec::new()
    }

    pub fn pair(_mac: &str) -> Result<(), String> {
        Err("El emparejamiento bluetooth solo está resuelto en Windows.".into())
    }
}

/// Lo que hay alrededor y lo que ya está emparejado.
pub fn discover() -> Vec<DiscoveredDevice> {
    windows_impl::discover()
}

/// Empareja a nivel de sistema. El PIN lo pide el sistema, no nosotros.
pub fn pair(mac: &str) -> Result<(), String> {
    windows_impl::pair(mac)
}
