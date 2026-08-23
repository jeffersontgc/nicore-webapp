// La consola no se enseña en release: un punto de venta que abre una ventana
// negra detrás parece que se rompió. En desarrollo sí, que es donde se leen los
// mensajes del proceso nativo.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    nicore_pos_lib::run()
}
