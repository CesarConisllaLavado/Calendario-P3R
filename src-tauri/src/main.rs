// Creado: 2026-12-13 22:13
// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    p3_calendar_desktop_lib::run()
}
