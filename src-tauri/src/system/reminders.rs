use crate::{
    domain::{Draft, Kind},
    state::AppState,
};
use chrono::{Duration, Local, NaiveDate, NaiveDateTime, NaiveTime};
use std::{thread, time};
use tauri::{AppHandle, Manager};

pub fn start(app: AppHandle) {
    thread::spawn(move || {
        loop {
            check(&app);
            thread::sleep(time::Duration::from_secs(15));
        }
    });
}

fn check(app: &AppHandle) {
    let state = app.state::<AppState>();
    let Ok(repo) = state.repository() else {
        return;
    };
    let Ok(items) = repo.items() else {
        return;
    };
    let now = Local::now().naive_local();
    for item in items {
        let draft = &item.draft;
        if item.completed {
            continue;
        }
        for (date, start) in due_occurrences(draft, now) {
            let date_key = date.format("%Y-%m-%d").to_string();
            if !matches!(repo.delivered(&item.id, &date_key), Ok(false)) {
                continue;
            }
            let title = if draft.kind == Kind::Task {
                "Tact · 할 일 알림"
            } else {
                "Tact · 일정 알림"
            };
            let body = format!("{} · {}", draft.title, start.format("%H:%M"));
            if super::send_notification(app, title, &body).is_ok() {
                let _ = repo.mark_delivered(&item.id, &date_key);
            }
        }
    }
}

fn due_occurrences(draft: &Draft, now: NaiveDateTime) -> Vec<(NaiveDate, NaiveTime)> {
    let (Some(minutes), Some(start)) = (draft.reminder_minutes, draft.start_time.as_ref()) else {
        return Vec::new();
    };
    let Ok(start) = NaiveTime::parse_from_str(start, "%H:%M") else {
        return Vec::new();
    };
    // A reminder may be due across midnight when its lead time is up to one day.
    [
        now.date() - Duration::days(1),
        now.date(),
        now.date() + Duration::days(1),
    ]
    .into_iter()
    .filter(|&date| {
        let scheduled = date.and_time(start);
        draft.occurs_on(date)
            && now >= scheduled - Duration::minutes(minutes)
            && now <= scheduled + Duration::minutes(2)
    })
    .map(|date| (date, start))
    .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::{Kind, Recurrence};

    #[test]
    fn reminder_window_crosses_midnight_and_excludes_expired_occurrences() {
        let draft = Draft {
            kind: Kind::Event,
            title: "일정".into(),
            date: Some("2026-12-24".into()),
            start_time: Some("00:15".into()),
            end_time: Some("00:45".into()),
            list_id: None,
            reminder_minutes: Some(30),
            recurrence: Recurrence::None,
        };
        let now = |value| NaiveDateTime::parse_from_str(value, "%Y-%m-%d %H:%M").unwrap();
        assert!(due_occurrences(&draft, now("2026-12-23 23:44")).is_empty());
        assert_eq!(due_occurrences(&draft, now("2026-12-23 23:45")).len(), 1);
        assert!(due_occurrences(&draft, now("2026-12-24 00:18")).is_empty());
    }
}
