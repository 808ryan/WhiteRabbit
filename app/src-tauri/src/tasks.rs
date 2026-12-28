use chrono::NaiveDate;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use tauri::State;

use crate::error::{AppError, AppResult};
use crate::state::AppState;

#[derive(Deserialize, Serialize)]
pub struct TaskList {
    id: String,
    name: String,
    color: String,
}

#[derive(Deserialize, Serialize)]
struct Step {
    id: String,
    title: String,
    done: bool,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Task {
    id: String,
    title: String,
    notes: String,
    list_id: Option<String>,
    due_date: Option<NaiveDate>,
    starred: bool,
    steps: Vec<Step>,
    created_at: i64,
    completed_at: Option<i64>,
}

#[derive(Serialize)]
pub struct Workspace {
    lists: Vec<TaskList>,
    tasks: Vec<Task>,
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Change {
    SaveTask { task: Task },
    SaveList { list: TaskList },
    DeleteTask { id: String },
    DeleteList { id: String },
}

fn load(conn: &Connection) -> AppResult<Workspace> {
    let mut statement = conn.prepare("SELECT id, name, color FROM task_lists ORDER BY rowid")?;
    let lists = statement
        .query_map([], |row| {
            Ok(TaskList {
                id: row.get(0)?,
                name: row.get(1)?,
                color: row.get(2)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let mut statement = conn.prepare(
        "SELECT id, title, notes, list_id, due_date, starred, steps, created_at, completed_at
         FROM tasks ORDER BY created_at DESC, rowid DESC",
    )?;
    let mut rows = statement.query([])?;
    let mut tasks = Vec::new();
    while let Some(row) = rows.next()? {
        let due: Option<String> = row.get(4)?;
        tasks.push(Task {
            id: row.get(0)?,
            title: row.get(1)?,
            notes: row.get(2)?,
            list_id: row.get(3)?,
            due_date: due
                .map(|value| {
                    value
                        .parse()
                        .map_err(|_| AppError::InvalidInput("Invalid due date".into()))
                })
                .transpose()?,
            starred: row.get(5)?,
            steps: serde_json::from_str(&row.get::<_, String>(6)?)?,
            created_at: row.get(7)?,
            completed_at: row.get(8)?,
        });
    }
    Ok(Workspace { lists, tasks })
}

fn apply(conn: &Connection, change: Change) -> AppResult<()> {
    match change {
        Change::SaveTask { task } => {
            if task.title.trim().is_empty()
                || task.steps.iter().any(|step| step.title.trim().is_empty())
            {
                return Err(AppError::InvalidInput("Enter a title".into()));
            }
            conn.execute(
                "INSERT INTO tasks (id, title, notes, list_id, due_date, starred, steps, created_at, completed_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
                 ON CONFLICT(id) DO UPDATE SET title=excluded.title, notes=excluded.notes,
                 list_id=excluded.list_id, due_date=excluded.due_date, starred=excluded.starred,
                 steps=excluded.steps, completed_at=excluded.completed_at",
                params![task.id, task.title, task.notes, task.list_id, task.due_date.map(|d| d.to_string()),
                    task.starred, serde_json::to_string(&task.steps)?, task.created_at, task.completed_at],
            )?;
        }
        Change::SaveList { list } => {
            if list.name.trim().is_empty() {
                return Err(AppError::InvalidInput("Enter a list name".into()));
            }
            conn.execute(
                "INSERT INTO task_lists (id, name, color) VALUES (?1, ?2, ?3)
                 ON CONFLICT(id) DO UPDATE SET name=excluded.name, color=excluded.color",
                params![list.id, list.name, list.color],
            )?;
        }
        Change::DeleteTask { id } => {
            conn.execute("DELETE FROM tasks WHERE id = ?1", [id])?;
        }
        Change::DeleteList { id } => {
            // ON DELETE SET NULL returns open and completed tasks to the Inbox.
            conn.execute("DELETE FROM task_lists WHERE id = ?1", [id])?;
        }
    }
    Ok(())
}

#[tauri::command]
pub fn tasks_load(state: State<'_, AppState>) -> Result<Workspace, String> {
    let conn = state
        .connection
        .lock()
        .map_err(|_| "Database unavailable")?;
    load(&conn).map_err(|err| err.to_string())
}

#[tauri::command]
pub fn tasks_apply(state: State<'_, AppState>, change: Change) -> Result<(), String> {
    let conn = state
        .connection
        .lock()
        .map_err(|_| "Database unavailable")?;
    apply(&conn, change).map_err(|err| err.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn database() -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        crate::db::run_migrations(&conn).unwrap();
        conn
    }

    fn task() -> Task {
        serde_json::from_value(json!({
            "id": "one", "title": "Review", "notes": "First\nSecond",
            "listId": null, "dueDate": "2028-02-29", "starred": true,
            "steps": [{"id":"s", "title":"Read", "done":true}],
            "createdAt": 100, "completedAt": null
        }))
        .unwrap()
    }

    #[test]
    fn accepts_frontend_changes_and_rejects_invalid_dates_and_blank_titles() {
        let conn = database();
        let mut payload = json!({ "kind": "saveTask", "task": task() });
        apply(&conn, serde_json::from_value(payload.clone()).unwrap()).unwrap();
        payload["task"]["dueDate"] = json!("2027-02-29");
        assert!(serde_json::from_value::<Change>(payload).is_err());

        let mut blank = task();
        blank.title = "   ".into();
        assert!(apply(&conn, Change::SaveTask { task: blank }).is_err());
        assert_eq!(load(&conn).unwrap().tasks[0].title, "Review");
    }

    #[test]
    fn changes_survive_migration_and_do_not_create_time_entries() {
        let conn = database();
        apply(&conn, Change::SaveTask { task: task() }).unwrap();
        let mut edited = task();
        edited.completed_at = Some(123);
        edited.title = "Review draft".into();
        let expected = serde_json::to_value(&edited).unwrap();
        apply(&conn, Change::SaveTask { task: edited }).unwrap();
        crate::db::run_migrations(&conn).unwrap();
        assert_eq!(
            serde_json::to_value(load(&conn).unwrap().tasks).unwrap(),
            json!([expected])
        );
        apply(&conn, Change::DeleteTask { id: "one".into() }).unwrap();
        assert!(load(&conn).unwrap().tasks.is_empty());
        assert_eq!(
            conn.query_row("SELECT COUNT(*) FROM timesheet_entries", [], |r| r
                .get::<_, i64>(0))
                .unwrap(),
            0
        );
    }

    #[test]
    fn removing_a_list_preserves_its_tasks() {
        let conn = database();
        let mut item = task();
        item.list_id = Some("work".into());
        assert!(apply(&conn, Change::SaveTask { task: item }).is_err());
        for name in ["Work", "Projects"] {
            apply(
                &conn,
                Change::SaveList {
                    list: TaskList {
                        id: "work".into(),
                        name: name.into(),
                        color: "blue".into(),
                    },
                },
            )
            .unwrap();
            let mut item = task();
            item.list_id = Some("work".into());
            apply(&conn, Change::SaveTask { task: item }).unwrap();
        }
        assert_eq!(load(&conn).unwrap().lists[0].name, "Projects");
        apply(&conn, Change::DeleteList { id: "work".into() }).unwrap();
        let saved = load(&conn).unwrap();
        assert!(saved.lists.is_empty());
        assert_eq!(saved.tasks[0].list_id, None);
    }
}
