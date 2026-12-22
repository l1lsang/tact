use crate::{
    domain::{Draft, Item, List, Workspace},
    services::{ai, schedule},
    state::AppState,
    system,
};
use serde::Serialize;
use tauri::{AppHandle, Emitter, State};

#[tauri::command]
pub fn get_workspace(state: State<'_, AppState>) -> Result<Workspace, String> {
    state.repository()?.workspace().map_err(schedule::db_error)
}

#[tauri::command]
pub fn save_item(app: AppHandle, state: State<'_, AppState>, item: Item) -> Result<Item, String> {
    let item = schedule::save(&mut *state.repository()?, item)?;
    let _ = app.emit("workspace:changed", ());
    Ok(item)
}

#[tauri::command]
pub fn delete_item(app: AppHandle, state: State<'_, AppState>, id: String) -> Result<(), String> {
    state
        .repository()?
        .delete(&id)
        .map_err(schedule::db_error)?;
    let _ = app.emit("workspace:changed", ());
    Ok(())
}

#[tauri::command]
pub fn complete_task(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
    completed: bool,
) -> Result<(), String> {
    if !state
        .repository()?
        .complete(&id, completed)
        .map_err(schedule::db_error)?
    {
        return Err("해당 할 일을 찾을 수 없습니다.".into());
    }
    let _ = app.emit("workspace:changed", ());
    Ok(())
}

#[tauri::command]
pub fn add_list(
    app: AppHandle,
    state: State<'_, AppState>,
    name: String,
    color: String,
) -> Result<List, String> {
    let name = name.trim();
    if name.is_empty()
        || name.chars().count() > 40
        || color.len() != 7
        || !color.starts_with('#')
        || !color[1..].bytes().all(|b| b.is_ascii_hexdigit())
    {
        return Err("목록 이름과 색상을 확인해 주세요.".into());
    }
    let list = state
        .repository()?
        .add_list(name, &color)
        .map_err(|_| "목록을 추가할 수 없습니다. 이미 존재하는 이름인지 확인해 주세요.")?;
    let _ = app.emit("workspace:changed", ());
    Ok(list)
}

#[tauri::command]
pub async fn parse_request(
    state: State<'_, AppState>,
    message: String,
    previous: Option<Draft>,
) -> Result<ai::ParseResult, String> {
    let lists = state.repository()?.lists().map_err(schedule::db_error)?;
    ai::parse(message, previous, lists).await
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    api_key_configured: bool,
    shortcut: Option<String>,
    autostart_enabled: bool,
}

#[tauri::command]
pub fn get_settings(
    app: AppHandle,
    shortcut: State<'_, system::CaptureShortcut>,
) -> Result<Settings, String> {
    Ok(Settings {
        api_key_configured: ai::key_configured()?,
        shortcut: shortcut.0.clone(),
        autostart_enabled: system::autostart_enabled(&app)?,
    })
}

#[tauri::command]
pub fn set_api_key(key: String) -> Result<(), String> {
    ai::set_key(&key)
}

#[tauri::command]
pub fn remove_api_key() -> Result<(), String> {
    ai::remove_key()
}

#[tauri::command]
pub fn set_autostart(app: AppHandle, enabled: bool) -> Result<bool, String> {
    system::set_autostart(&app, enabled)
}

#[tauri::command]
pub fn test_notification(app: AppHandle) -> Result<(), String> {
    system::send_notification(&app, "Tact · 알림 테스트", "일정 알림을 받을 수 있습니다.")
}

#[tauri::command]
pub fn show_capture(app: AppHandle) -> Result<(), String> {
    system::show_capture(&app)
}

#[tauri::command]
pub fn finish_capture(app: AppHandle, item: Item) -> Result<(), String> {
    system::finish_capture(&app, &item)
}
