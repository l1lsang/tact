use tauri::AppHandle;

/// Wait for Windows to accept the toast before a reminder is marked as sent.
#[cfg(windows)]
pub fn send_notification(app: &AppHandle, title: &str, body: &str) -> Result<(), String> {
    use std::path::Path;
    use tauri_winrt_notification::Toast;

    let executable =
        tauri::utils::platform::current_exe().map_err(|_| "Tact 실행 파일을 찾을 수 없습니다.")?;
    let development = executable.parent().is_some_and(|directory| {
        directory.ends_with(Path::new("target/debug"))
            || directory.ends_with(Path::new("target/release"))
    });
    let app_id = if development {
        Toast::POWERSHELL_APP_ID
    } else {
        &app.config().identifier
    };
    Toast::new(app_id)
        .title(title)
        .text1(body)
        .show()
        .map_err(|_| {
            "Windows 알림을 표시할 수 없습니다. 설치된 Tact와 Windows 알림 설정을 확인해 주세요."
                .into()
        })
}

#[cfg(not(windows))]
pub fn send_notification(app: &AppHandle, title: &str, body: &str) -> Result<(), String> {
    use tauri_plugin_notification::NotificationExt;
    app.notification()
        .builder()
        .title(title)
        .body(body)
        .show()
        .map_err(|_| "알림을 표시할 수 없습니다.".into())
}
