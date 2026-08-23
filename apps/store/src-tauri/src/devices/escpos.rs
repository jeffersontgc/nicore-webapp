//! ESC/POS: lo mínimo para saber si una impresora está viva.
//!
//! No es una biblioteca de impresión. Los tickets los compone y los manda el
//! servidor; acá solo hacen falta dos cosas: **despertarla** —para `probe`— y
//! **una prueba que se pueda leer con la mano** —para `printTest`—.
//!
//! El juego de caracteres es el 858 (`ESC t 19`), que es el que trae la tilde y
//! la eñe en las térmicas del mercado. Sin eso «impresión» sale «impresi¾n» y
//! parece que el aparato está roto cuando lo que está mal es la tabla.

/// Despierta la impresora y la deja en su estado por defecto.
pub const INIT: &[u8] = &[0x1B, 0x40];

/// Página de códigos 858 (latín-1 con el símbolo del euro).
const CODEPAGE_858: &[u8] = &[0x1B, 0x74, 19];

const ALIGN_CENTER: &[u8] = &[0x1B, 0x61, 1];
const ALIGN_LEFT: &[u8] = &[0x1B, 0x61, 0];
const BOLD_ON: &[u8] = &[0x1B, 0x45, 1];
const BOLD_OFF: &[u8] = &[0x1B, 0x45, 0];

/// Corte parcial dejando papel para agarrarlo.
const CUT: &[u8] = &[0x1D, 0x56, 66, 0x00];

/// El ancho en caracteres, según los milímetros del papel.
///
/// 32 y 48 son los dos únicos valores que se ven en la calle: 58 mm y 80 mm con
/// la fuente A. Cualquier otra medida se aproxima, que para una línea de
/// guiones es suficiente.
pub fn columns_for(paper_width_mm: u32) -> usize {
    match paper_width_mm {
        0..=60 => 32,
        61..=76 => 42,
        _ => 48,
    }
}

/// Pasa el texto a la tabla 858.
///
/// Mandar UTF-8 crudo a una térmica es lo que produce los tickets con símbolos
/// raros: la impresora lee byte a byte contra su tabla y un carácter de dos
/// bytes le sale como dos basuras. Lo que no está en la tabla cae a su letra
/// sin tilde antes que a un signo de interrogación, porque «Leon» se entiende y
/// «Le?n» parece un fallo.
fn encode(text: &str) -> Vec<u8> {
    text.chars()
        .map(|c| match c {
            'á' => 0xA0, 'é' => 0x82, 'í' => 0xA1, 'ó' => 0xA2, 'ú' => 0xA3,
            'Á' => 0xB5, 'É' => 0x90, 'Í' => 0xD6, 'Ó' => 0xE0, 'Ú' => 0xE9,
            'ñ' => 0xA4, 'Ñ' => 0xA5, 'ü' => 0x81, 'Ü' => 0x9A,
            '¿' => 0xA8, '¡' => 0xAD, '°' => 0xF8, '«' => 0xAE, '»' => 0xAF,
            c if c.is_ascii() => c as u8,
            // Lo que no está en la tabla: mejor sin tilde que un interrogante.
            'à' | 'â' | 'ä' => b'a',
            'è' | 'ê' | 'ë' => b'e',
            'ì' | 'î' | 'ï' => b'i',
            'ò' | 'ô' | 'ö' => b'o',
            'ù' | 'û' => b'u',
            _ => b'?',
        })
        .collect()
}

/// El ticket de prueba.
///
/// Se imprime para responder a una pregunta concreta —«¿esta impresora sirve?»—
/// así que dice las tres cosas que hacen falta para contestarla sin volver a la
/// pantalla: que salió, cuándo salió y con qué ancho. El corte va al final
/// porque una impresora que imprime pero no corta es un fallo distinto, y así
/// se ve cuál de los dos pasó.
pub fn test_ticket(paper_width_mm: u32, stamp: &str) -> Vec<u8> {
    let columns = columns_for(paper_width_mm);
    let rule = "-".repeat(columns);

    let mut out: Vec<u8> = Vec::with_capacity(256);
    out.extend_from_slice(INIT);
    out.extend_from_slice(CODEPAGE_858);

    out.extend_from_slice(ALIGN_CENTER);
    out.extend_from_slice(BOLD_ON);
    out.extend_from_slice(&encode("NICORE\n"));
    out.extend_from_slice(BOLD_OFF);
    out.extend_from_slice(&encode("Prueba de impresion\n"));
    out.extend_from_slice(&encode(&format!("{rule}\n")));

    out.extend_from_slice(ALIGN_LEFT);
    out.extend_from_slice(&encode(&format!("Fecha:  {stamp}\n")));
    out.extend_from_slice(&encode(&format!("Papel:  {paper_width_mm} mm\n")));
    out.extend_from_slice(&encode(&format!("Ancho:  {columns} caracteres\n")));
    // Con tildes y eñe a propósito: si esta línea sale mal, el problema es la
    // tabla de caracteres y no el aparato.
    out.extend_from_slice(&encode("Acentos: áéíóú ñÑ ¿? ¡!\n"));

    out.extend_from_slice(ALIGN_CENTER);
    out.extend_from_slice(&encode(&format!("{rule}\n")));
    out.extend_from_slice(&encode("Si lees esto, la impresora sirve.\n"));

    out.extend_from_slice(b"\n\n\n\n");
    out.extend_from_slice(CUT);
    out
}

/// Abre la gaveta. El pulso va por el conector de la impresora.
pub const DRAWER_KICK: &[u8] = &[0x1B, 0x70, 0x00, 0x19, 0xFA];

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_usual_widths() {
        assert_eq!(columns_for(58), 32);
        assert_eq!(columns_for(80), 48);
        // Una medida rara no revienta ni devuelve cero.
        assert_eq!(columns_for(72), 42);
        assert_eq!(columns_for(0), 32);
    }

    #[test]
    fn accents_become_one_byte_each() {
        // Es el fallo que se quiere evitar: en UTF-8 «ñ» son dos bytes y la
        // impresora los lee como dos caracteres distintos.
        assert_eq!(encode("ñ"), vec![0xA4]);
        assert_eq!(encode("á"), vec![0xA0]);
        assert_eq!(encode("abc").len(), 3);
    }

    #[test]
    fn what_is_not_in_the_table_falls_back_to_a_letter() {
        assert_eq!(encode("à"), vec![b'a']);
    }

    #[test]
    fn the_ticket_starts_by_waking_it_and_ends_by_cutting() {
        let ticket = test_ticket(80, "23/08/2026 14:05");
        assert!(ticket.starts_with(INIT));
        assert!(ticket.ends_with(CUT));
    }
}
