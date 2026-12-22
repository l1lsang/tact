use crate::repository::Repository;
use std::sync::{Mutex, MutexGuard};

pub struct AppState(pub Mutex<Repository>);

impl AppState {
    pub fn repository(&self) -> Result<MutexGuard<'_, Repository>, String> {
        self.0
            .lock()
            .map_err(|_| "로컬 데이터베이스를 열 수 없습니다.".into())
    }
}
