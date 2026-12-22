mod commands;
mod domain;
mod repository;
mod services;
mod state;
mod system;

use std::sync::Mutex;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, _| {
            if !args.iter().any(|arg| arg == "--autostart") {
                system::show_main(app);
            }
        }))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--autostart"]),
        ))
        .setup(|app| {
            let directory = app.path().app_data_dir()?;
            std::fs::create_dir_all(&directory)?;
            let repository = repository::Repository::open(&directory.join("tact.db"))?;
            app.manage(state::AppState(Mutex::new(repository)));
            system::setup(app)?;
            if !std::env::args().any(|arg| arg == "--autostart") {
                system::show_main(app.handle());
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_workspace,
            commands::save_item,
            commands::delete_item,
            commands::complete_task,
            commands::add_list,
            commands::parse_request,
            commands::get_settings,
            commands::set_api_key,
            commands::remove_api_key,
            commands::set_autostart,
            commands::test_notification,
            commands::show_capture,
            commands::finish_capture,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
