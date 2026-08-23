use std::io::Write;
use std::time::Duration;

use super::model::DiscoveredDevice;

/// Velocidad por defecto del puerto.
///
/// Para un bluetooth emparejado da igual —el puerto es virtual y el número no
/// llega a ninguna parte—, así que este valor solo importa en un serie de
/// verdad. 9600 es lo que traen de fábrica las térmicas y las básculas de
/// mostrador; una que venga a 19200 no contestará, y eso sale en el reporte con
/// su mensaje del sistema, que es justo lo que hace falta para arreglarlo.
const BAUD: u32 = 9600;

/// Cuánto se espera a que el aparato acepte los bytes.
///
/// Corto a propósito: si una impresora no admite unos pocos bytes en tres
/// segundos, está apagada o sin papel. Esperar más solo deja al cajero mirando
/// una rueda girar delante de un cliente.
const TIMEOUT: Duration = Duration::from_secs(3);

/// Los puertos serie del equipo.
///
/// **Incluye los bluetooth ya emparejados**: Windows los presenta como un
/// puerto COM más, y eso es lo que hace que una térmica bluetooth se pueda usar
/// sin escribir una sola línea de pila bluetooth. Por eso este camino cubre los
/// dos transportes y `transport` se decide por lo que diga el sistema, no por
/// lo que eligió el usuario en la pantalla.
pub fn discover() -> Vec<DiscoveredDevice> {
    let ports = match serialport::available_ports() {
        Ok(ports) => ports,
        // Que no se pueda enumerar no es un error que valga la pena propagar:
        // significa que no hay puertos, y la pantalla ya sabe decir «no se
        // encontró nada».
        Err(_) => return Vec::new(),
    };

    ports
        .into_iter()
        .map(|port| {
            let mut hints: Vec<String> = Vec::new();
            let mut name = String::new();
            let mut transport = "serial";

            match &port.port_type {
                serialport::SerialPortType::UsbPort(usb) => {
                    // El `vid:pid` en minúsculas y a cuatro dígitos: es
                    // exactamente el formato de los `match_patterns` del
                    // catálogo («04b8:0e28»), y de ahí sale que el aparato se
                    // reconozca solo en vez de escribir la marca a mano.
                    hints.push(format!("{:04x}:{:04x}", usb.vid, usb.pid));
                    if let Some(product) = &usb.product {
                        hints.push(product.clone());
                        name = product.clone();
                    }
                    if let Some(maker) = &usb.manufacturer {
                        hints.push(maker.clone());
                        if name.is_empty() {
                            name = maker.clone();
                        }
                    }
                }
                serialport::SerialPortType::BluetoothPort => {
                    transport = "bluetooth";
                }
                _ => {}
            }

            if name.is_empty() {
                name = match transport {
                    "bluetooth" => format!("Bluetooth en {}", port.port_name),
                    _ => format!("Puerto {}", port.port_name),
                };
            } else {
                // El puerto acompaña al nombre porque con dos impresoras del
                // mismo modelo enchufadas es lo único que las distingue.
                name = format!("{name} ({})", port.port_name);
            }

            DiscoveredDevice {
                name,
                identifier: format!("serial:{}", port.port_name),
                transport: transport.to_string(),
                // Un puerto que ya existe es un aparato al que el sistema ya
                // llega: no hay nada que emparejar.
                paired: true,
                hints,
            }
        })
        .collect()
}

/// Manda unos bytes por el puerto y espera a que salgan.
///
/// El `flush` no es de adorno: sin él la función vuelve con los bytes todavía
/// en el buffer del sistema, y `probe` diría «funcionó» de una impresora
/// apagada. Lo que se está midiendo es que el aparato los aceptara.
pub fn write(port_name: &str, payload: &[u8]) -> Result<(), String> {
    let mut port = serialport::new(port_name, BAUD)
        .timeout(TIMEOUT)
        .open()
        .map_err(|e| format!("No se pudo abrir {port_name}: {e}"))?;

    port.write_all(payload)
        .map_err(|e| format!("No se pudo escribir en {port_name}: {e}"))?;
    port.flush()
        .map_err(|e| format!("{port_name} no terminó de recibir: {e}"))?;
    Ok(())
}
