mod notifications;
mod reminders;

pub use notifications::send_notification;

use crate::domain::Item;
use tauri::{
    App, AppHandle, Emitter, Manager,
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

pub struct CaptureShortcut(pub Option<String>);

pub fn autostart_enabled(app: &AppHandle) -> Result<bool, String> {
    app.autolaunch()
        .is_enabled()
        .map_err(|_| "시작프로그램 등록 상태를 확인할 수 없습니다.".into())
}

pub fn set_autostart(app: &AppHandle, enabled: bool) -> Result<bool, String> {
    let manager = app.autolaunch();
    if enabled {
        manager
            .enable()
            .map_err(|_| "시작프로그램에 등록할 수 없습니다.")?;
    } else {
        manager
            .disable()
            .map_err(|_| "시작프로그램 등록을 해제할 수 없습니다.")?;
    }
    autostart_enabled(app)
}

pub(crate) fn show_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

pub fn show_capture(app: &AppHandle) -> Result<(), String> {
    let window = app
        .get_webview_window("capture")
        .ok_or("빠른 추가 창을 찾을 수 없습니다.")?;
    window
        .center()
        .map_err(|_| "빠른 추가 창을 표시할 수 없습니다.")?;
    window
        .show()
        .map_err(|_| "빠른 추가 창을 표시할 수 없습니다.")?;
    let _ = window.set_focus();
    let _ = app.emit_to("capture", "capture:focus", ());
    Ok(())
}

pub fn finish_capture(app: &AppHandle, item: &Item) -> Result<(), String> {
    if let Some(capture) = app.get_webview_window("capture") {
        let _ = capture.hide();
    }
    show_main(app);
    app.emit_to("main", "capture:saved", item)
        .map_err(|_| "메인 화면을 갱신할 수 없습니다.".into())
}

pub fn setup(app: &mut App) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "Tact 열기", true, None::<&str>)?;
    let capture = MenuItem::with_id(app, "capture", "빠른 추가", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "종료", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open, &capture, &quit])?;
    let mut tray = TrayIconBuilder::new()
        .tooltip("Tact")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => show_main(app),
            "capture" => {
                let _ = show_capture(app);
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;

    let shortcuts = app.global_shortcut();
    let registered = ["Alt+Space", "Ctrl+Alt+Space"]
        .into_iter()
        .find(|shortcut| {
            shortcuts
                .on_shortcut(*shortcut, |app, _, event| {
                    if event.state == ShortcutState::Pressed {
                        let _ = show_capture(app);
                    }
                })
                .is_ok()
        });
    app.manage(CaptureShortcut(registered.map(str::to_owned)));
    reminders::start(app.handle().clone());
    Ok(())
}
