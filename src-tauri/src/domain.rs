use chrono::{Datelike, NaiveDate, NaiveTime};
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Event,
    Task,
}

impl Kind {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Event => "event",
            Self::Task => "task",
        }
    }
}

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Recurrence {
    None,
    Daily,
    Weekly,
}

impl Recurrence {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::None => "none",
            Self::Daily => "daily",
            Self::Weekly => "weekly",
        }
    }
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Draft {
    pub kind: Kind,
    pub title: String,
    pub date: Option<String>,
    pub start_time: Option<String>,
    pub end_time: Option<String>,
    pub list_id: Option<i64>,
    pub reminder_minutes: Option<i64>,
    pub recurrence: Recurrence,
}

impl Draft {
    pub fn validate(&mut self) -> Result<(), String> {
        self.title = self.title.trim().to_owned();
        if self.title.is_empty() || self.title.chars().count() > 200 {
            return Err("이름을 1~200자로 입력해 주세요.".into());
        }
        if let Some(date) = &self.date {
            let parsed =
                NaiveDate::parse_from_str(date, "%Y-%m-%d").map_err(|_| "날짜를 확인해 주세요.")?;
            if !(1..=9999).contains(&parsed.year())
                || parsed.format("%Y-%m-%d").to_string() != *date
            {
                return Err("날짜를 확인해 주세요.".into());
            }
        }
        let start = parse_time(&self.start_time)?;
        let end = parse_time(&self.end_time)?;
        if self.kind == Kind::Event {
            if self.date.is_none() {
                return Err("일정 날짜를 선택해 주세요.".into());
            }
            match (start, end) {
                (None, None) => {}
                (Some(start), Some(end)) if start < end => {}
                _ => return Err("종료 시간은 시작 시간보다 늦어야 합니다.".into()),
            }
        } else if end.is_some()
            || (start.is_some() && self.date.is_none())
            || self.recurrence != Recurrence::None
        {
            return Err("할 일의 기한과 반복 설정을 확인해 주세요.".into());
        }
        if let Some(minutes) = self.reminder_minutes
            && (!(0..=1440).contains(&minutes) || start.is_none() || self.date.is_none())
        {
            return Err("날짜와 시간이 있는 항목에 0~1440분 전 알림을 설정할 수 있습니다.".into());
        }
        Ok(())
    }

    pub fn occurs_on(&self, date: NaiveDate) -> bool {
        let Some(start) = self
            .date
            .as_deref()
            .and_then(|d| NaiveDate::parse_from_str(d, "%Y-%m-%d").ok())
        else {
            return false;
        };
        date >= start
            && match self.recurrence {
                Recurrence::None => date == start,
                Recurrence::Daily => true,
                Recurrence::Weekly => date.weekday() == start.weekday(),
            }
    }
}

fn parse_time(value: &Option<String>) -> Result<Option<NaiveTime>, String> {
    value
        .as_ref()
        .map(|value| {
            let parsed =
                NaiveTime::parse_from_str(value, "%H:%M").map_err(|_| "시간을 확인해 주세요.")?;
            if parsed.format("%H:%M").to_string() != *value {
                return Err("시간을 확인해 주세요.".to_owned());
            }
            Ok(parsed)
        })
        .transpose()
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Item {
    pub id: String,
    #[serde(flatten)]
    pub draft: Draft,
    pub completed: bool,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct List {
    pub id: i64,
    pub name: String,
    pub color: String,
}

#[derive(Debug, Serialize)]
pub struct Workspace {
    pub items: Vec<Item>,
    pub lists: Vec<List>,
}
