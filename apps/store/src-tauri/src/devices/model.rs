use serde::{Deserialize, Serialize};

/// Lo que el sistema encontró: un candidato a emparejar.
///
/// Es el espejo exacto de `DiscoveredDevice` en
/// `apps/store/lib/device-bridge.ts`. Si cambia uno tiene que cambiar el otro:
/// no hay nada que lo compruebe en tiempo de compilación, así que el contrato
/// se sostiene por los dos comentarios y por la auditoría.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscoveredDevice {
    /// Cómo se anuncia. Es lo que lee quien está eligiendo su impresora, así
    /// que va limpio: sin códigos ni rutas.
    pub name: String,
    /// A quién hay que hablarle. Lleva prefijo porque el mismo texto no basta
    /// para saber por dónde se llega: `serial:COM3`, `printer:EPSON TM-T20III`,
    /// `bt:AA:BB:CC:DD:EE:FF`.
    pub identifier: String,
    pub transport: String,
    /// Si el sistema ya lo tiene emparejado.
    pub paired: bool,
    /// Señas para que el catálogo lo reconozca solo: el `vid:pid`, el
    /// fabricante, el producto. Van aparte del nombre para no ensuciarlo.
    pub hints: Vec<String>,
}

/// El resultado de intentar algo con un aparato.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProbeResult {
    pub ok: bool,
    /// Qué falló, en el idioma del sistema. Se guarda tal cual en el reporte,
    /// porque es lo que le sirve a quien va a trabajar el soporte.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

impl ProbeResult {
    pub fn ok() -> Self {
        Self { ok: true, error: None }
    }

    pub fn failed(message: impl Into<String>) -> Self {
        Self { ok: false, error: Some(message.into()) }
    }
}

/// Por dónde se llega a un aparato.
///
/// Se deduce del prefijo del identificador. Que sea un enum y no una cadena
/// suelta es lo que hace que añadir un transporte nuevo rompa la compilación
/// en todos los sitios donde hay que atenderlo, en vez de pasar callando.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Target {
    /// Un puerto serie: `COM3`. **También los bluetooth ya emparejados**, que
    /// en Windows se presentan como puerto COM.
    Serial(String),
    /// Una impresora instalada en el sistema, por su nombre en la cola.
    Printer(String),
    /// Un bluetooth clásico todavía sin emparejar, por su MAC.
    Bluetooth(String),
}

impl Target {
    /// Lee el identificador que mandó la interfaz.
    ///
    /// Un identificador sin prefijo se toma como puerto serie: es lo que
    /// escribe a mano quien registra su impresora sin buscarla, y «COM3» es lo
    /// único que se sabe de memoria.
    pub fn parse(identifier: &str) -> Result<Self, String> {
        let raw = identifier.trim();
        if raw.is_empty() {
            return Err("No se dijo a qué aparato.".into());
        }

        match raw.split_once(':') {
            Some(("serial", rest)) => Ok(Self::Serial(rest.trim().to_string())),
            Some(("printer", rest)) => Ok(Self::Printer(rest.trim().to_string())),
            Some(("bt", rest)) => Ok(Self::Bluetooth(rest.trim().to_uppercase())),
            // `COM3`, y también una MAC pelada por si alguien la copió.
            _ if looks_like_mac(raw) => Ok(Self::Bluetooth(raw.to_uppercase())),
            _ => Ok(Self::Serial(raw.to_string())),
        }
    }
}

fn looks_like_mac(text: &str) -> bool {
    let parts: Vec<&str> = text.split(':').collect();
    parts.len() == 6
        && parts
            .iter()
            .all(|p| p.len() == 2 && p.chars().all(|c| c.is_ascii_hexdigit()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_prefixes() {
        assert_eq!(Target::parse("serial:COM3"), Ok(Target::Serial("COM3".into())));
        assert_eq!(
            Target::parse("printer:EPSON TM-T20III"),
            Ok(Target::Printer("EPSON TM-T20III".into()))
        );
        assert_eq!(
            Target::parse("bt:aa:bb:cc:dd:ee:ff"),
            Ok(Target::Bluetooth("AA:BB:CC:DD:EE:FF".into()))
        );
    }

    #[test]
    fn a_bare_com_port_is_serial() {
        assert_eq!(Target::parse("COM7"), Ok(Target::Serial("COM7".into())));
    }

    #[test]
    fn a_bare_mac_is_bluetooth() {
        assert_eq!(
            Target::parse("AA:BB:CC:DD:EE:FF"),
            Ok(Target::Bluetooth("AA:BB:CC:DD:EE:FF".into()))
        );
    }

    #[test]
    fn nothing_is_an_error_and_not_a_panic() {
        assert!(Target::parse("   ").is_err());
    }
}
