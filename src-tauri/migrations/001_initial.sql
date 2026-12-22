CREATE TABLE IF NOT EXISTS lists (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    color TEXT NOT NULL
);

INSERT OR IGNORE INTO lists (id, name, color) VALUES
    (1, '편입 공부', '#4052b5'),
    (2, '개인', '#506977'),
    (3, '개발', '#80647e');

CREATE TABLE IF NOT EXISTS items (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('event', 'task')),
    title TEXT NOT NULL,
    date TEXT,
    start_time TEXT,
    end_time TEXT,
    list_id INTEGER REFERENCES lists(id),
    completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
    reminder_minutes INTEGER,
    recurrence TEXT NOT NULL DEFAULT 'none' CHECK (recurrence IN ('none', 'daily', 'weekly'))
);

CREATE INDEX IF NOT EXISTS items_date ON items(date);

CREATE TABLE IF NOT EXISTS reminder_deliveries (
    item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    occurrence_date TEXT NOT NULL,
    PRIMARY KEY (item_id, occurrence_date)
);
