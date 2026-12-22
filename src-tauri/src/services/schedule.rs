use crate::{
    domain::{Item, Kind},
    repository::Repository,
};

pub fn save(repo: &mut Repository, mut item: Item) -> Result<Item, String> {
    if item.id.is_empty() || item.id.len() > 100 {
        return Err("항목 ID가 올바르지 않습니다.".into());
    }
    item.draft.validate()?;
    if let Some(id) = item.draft.list_id
        && !repo
            .lists()
            .map_err(db_error)?
            .iter()
            .any(|list| list.id == id)
    {
        return Err("목록을 다시 선택해 주세요.".into());
    }
    if item.draft.kind == Kind::Event {
        item.completed = false;
    }
    repo.save(&item).map_err(db_error)?;
    Ok(item)
}

pub fn db_error(_: rusqlite::Error) -> String {
    "로컬 데이터베이스 작업에 실패했습니다.".into()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::{Draft, Recurrence};
    use chrono::NaiveDate;
    use std::path::Path;

    fn event() -> Item {
        Item {
            id: "test-item".into(),
            draft: Draft {
                kind: Kind::Event,
                title: "미적분 공부".into(),
                date: Some("2026-12-23".into()),
                start_time: Some("14:00".into()),
                end_time: Some("16:00".into()),
                list_id: Some(1),
                reminder_minutes: Some(10),
                recurrence: Recurrence::Weekly,
            },
            completed: false,
        }
    }

    #[test]
    fn save_retries_update_one_row_and_recalculate_reminders() {
        let mut repo = Repository::open(Path::new(":memory:")).unwrap();
        let mut item = event();
        save(&mut repo, item.clone()).unwrap();
        save(&mut repo, item.clone()).unwrap();
        assert_eq!(repo.workspace().unwrap().items.len(), 1);

        repo.mark_delivered(&item.id, "2026-12-23").unwrap();
        item.draft.title = "미적분 복습".into();
        save(&mut repo, item.clone()).unwrap();
        assert!(repo.delivered(&item.id, "2026-12-23").unwrap());
        item.draft.start_time = Some("15:00".into());
        save(&mut repo, item.clone()).unwrap();
        assert!(!repo.delivered(&item.id, "2026-12-23").unwrap());
        assert_eq!(repo.items().unwrap()[0].draft.title, "미적분 복습");
        repo.delete(&item.id).unwrap();
        assert!(repo.items().unwrap().is_empty());
    }

    #[test]
    fn rejects_invalid_dates_and_lists_and_completes_tasks() {
        let mut repo = Repository::open(Path::new(":memory:")).unwrap();
        let mut item = event();
        item.draft.date = Some("2026-02-30".into());
        assert!(save(&mut repo, item).is_err());
        let mut item = event();
        item.draft.list_id = Some(999);
        assert!(save(&mut repo, item).is_err());
        assert!(repo.items().unwrap().is_empty());

        let mut task = event();
        task.draft.kind = Kind::Task;
        task.draft.date = None;
        task.draft.start_time = None;
        task.draft.end_time = None;
        task.draft.reminder_minutes = None;
        task.draft.recurrence = Recurrence::None;
        save(&mut repo, task.clone()).unwrap();
        assert!(repo.complete(&task.id, true).unwrap());
        assert!(repo.items().unwrap()[0].completed);
    }

    #[test]
    fn recurring_events_start_on_their_first_date() {
        let item = event();
        assert!(
            item.draft
                .occurs_on(NaiveDate::from_ymd_opt(2026, 12, 30).unwrap())
        );
        assert!(
            !item
                .draft
                .occurs_on(NaiveDate::from_ymd_opt(2026, 12, 16).unwrap())
        );
        assert!(
            !item
                .draft
                .occurs_on(NaiveDate::from_ymd_opt(2026, 12, 24).unwrap())
        );
    }
}
