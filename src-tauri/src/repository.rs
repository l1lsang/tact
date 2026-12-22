use crate::domain::{Draft, Item, Kind, List, Recurrence, Workspace};
use rusqlite::{Connection, Row, params};
use std::path::Path;

pub struct Repository(Connection);

impl Repository {
    pub fn open(path: &Path) -> rusqlite::Result<Self> {
        let connection = Connection::open(path)?;
        connection.execute_batch("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;")?;
        let version: i64 = connection.pragma_query_value(None, "user_version", |row| row.get(0))?;
        if version == 0 {
            let transaction = connection.unchecked_transaction()?;
            transaction.execute_batch(include_str!("../migrations/001_initial.sql"))?;
            transaction.pragma_update(None, "user_version", 1)?;
            transaction.commit()?;
        }
        Ok(Self(connection))
    }

    pub fn workspace(&self) -> rusqlite::Result<Workspace> {
        Ok(Workspace {
            items: self.items()?,
            lists: self.lists()?,
        })
    }

    pub fn items(&self) -> rusqlite::Result<Vec<Item>> {
        let mut statement = self.0.prepare("SELECT id, kind, title, date, start_time, end_time, list_id, completed, reminder_minutes, recurrence FROM items ORDER BY date, start_time, title")?;
        statement.query_map([], read_item)?.collect()
    }

    pub fn lists(&self) -> rusqlite::Result<Vec<List>> {
        let mut statement = self
            .0
            .prepare("SELECT id, name, color FROM lists ORDER BY id")?;
        statement
            .query_map([], |row| {
                Ok(List {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    color: row.get(2)?,
                })
            })?
            .collect()
    }

    pub fn save(&mut self, item: &Item) -> rusqlite::Result<()> {
        let transaction = self.0.transaction()?;
        let draft = &item.draft;
        // Recalculate reminders when the scheduled time or recurrence changes.
        transaction.execute("DELETE FROM reminder_deliveries WHERE item_id = ?1 AND EXISTS (SELECT 1 FROM items WHERE id = ?1 AND (date IS NOT ?2 OR start_time IS NOT ?3 OR reminder_minutes IS NOT ?4 OR recurrence IS NOT ?5))", params![item.id, draft.date, draft.start_time, draft.reminder_minutes, draft.recurrence.as_str()])?;
        transaction.execute(
            "INSERT INTO items (id, kind, title, date, start_time, end_time, list_id, completed, reminder_minutes, recurrence) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
             ON CONFLICT(id) DO UPDATE SET kind=excluded.kind, title=excluded.title, date=excluded.date, start_time=excluded.start_time, end_time=excluded.end_time, list_id=excluded.list_id, completed=excluded.completed, reminder_minutes=excluded.reminder_minutes, recurrence=excluded.recurrence",
            params![item.id, draft.kind.as_str(), draft.title, draft.date, draft.start_time, draft.end_time, draft.list_id, item.completed, draft.reminder_minutes, draft.recurrence.as_str()],
        )?;
        transaction.commit()
    }

    pub fn delete(&self, id: &str) -> rusqlite::Result<()> {
        self.0.execute("DELETE FROM items WHERE id = ?", [id])?;
        Ok(())
    }

    pub fn complete(&self, id: &str, completed: bool) -> rusqlite::Result<bool> {
        Ok(self.0.execute(
            "UPDATE items SET completed = ?1 WHERE id = ?2 AND kind = 'task'",
            params![completed, id],
        )? == 1)
    }

    pub fn add_list(&self, name: &str, color: &str) -> rusqlite::Result<List> {
        self.0.execute(
            "INSERT INTO lists (name, color) VALUES (?1, ?2)",
            params![name, color],
        )?;
        Ok(List {
            id: self.0.last_insert_rowid(),
            name: name.into(),
            color: color.into(),
        })
    }

    pub fn delivered(&self, id: &str, date: &str) -> rusqlite::Result<bool> {
        self.0.query_row("SELECT EXISTS(SELECT 1 FROM reminder_deliveries WHERE item_id = ?1 AND occurrence_date = ?2)", params![id, date], |row| row.get(0))
    }

    pub fn mark_delivered(&self, id: &str, date: &str) -> rusqlite::Result<()> {
        self.0.execute(
            "INSERT OR IGNORE INTO reminder_deliveries VALUES (?1, ?2)",
            params![id, date],
        )?;
        Ok(())
    }
}

fn read_item(row: &Row<'_>) -> rusqlite::Result<Item> {
    Ok(Item {
        id: row.get(0)?,
        draft: Draft {
            kind: if row.get::<_, String>(1)? == "event" {
                Kind::Event
            } else {
                Kind::Task
            },
            title: row.get(2)?,
            date: row.get(3)?,
            start_time: row.get(4)?,
            end_time: row.get(5)?,
            list_id: row.get(6)?,
            reminder_minutes: row.get(8)?,
            recurrence: match row.get::<_, String>(9)?.as_str() {
                "daily" => Recurrence::Daily,
                "weekly" => Recurrence::Weekly,
                _ => Recurrence::None,
            },
        },
        completed: row.get(7)?,
    })
}
