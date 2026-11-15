//! 账号资料合并。只处理收藏、关注和观看记录，不读写静音、音量、滑动切集等偏好。
//! 规则参照 HGhubX `aedd153` 的账号同步（PolyForm Noncommercial 1.0.0，HGhubX contributors）：
//! 空的远端不能清掉本地；较新的观看记录保留；调用方按 origin+用户隔离，本函数不跨账号。

use serde_json::{json, Value};

pub fn merge_library(local: &Value, remote: &Value) -> Value {
    json!({
        "likes": union_ids(local.get("likes"), remote.get("likes")),
        "favs": union_ids(local.get("favs"), remote.get("favs")),
        "follows": union_ids(local.get("follows"), remote.get("follows")),
        "history": merge_history(local.get("history"), remote.get("history")),
    })
}

fn union_ids(local: Option<&Value>, remote: Option<&Value>) -> Vec<i64> {
    let mut out = Vec::new();
    for value in [local, remote].into_iter().flatten() {
        let Some(items) = value.as_array() else { continue };
        for item in items {
            let Some(id) = item.as_i64().filter(|id| *id > 0) else { continue };
            if !out.contains(&id) {
                out.push(id);
            }
        }
    }
    out.truncate(500);
    out
}

fn merge_history(local: Option<&Value>, remote: Option<&Value>) -> Vec<Value> {
    let mut rows: Vec<Value> = Vec::new();
    let mut push = |item: &Value, remote_row: bool| {
        let id = item.get("id").and_then(Value::as_i64).or_else(|| item.get("video_id").and_then(Value::as_i64)).filter(|id| *id > 0);
        let Some(id) = id else { return };
        let at = if remote_row {
            parse_time(item.get("updated_at").and_then(Value::as_str).unwrap_or("")).unwrap_or(0)
        } else {
            item.get("at").and_then(Value::as_i64).unwrap_or(0)
        };
        let ep = item.get("ep").and_then(Value::as_u64).or_else(|| item.get("last_ep").and_then(Value::as_u64)).unwrap_or(1).max(1);
        let t = if remote_row { 0 } else { item.get("t").and_then(Value::as_i64).unwrap_or(0).max(0) };
        let dur = if remote_row { 0 } else { item.get("dur").and_then(Value::as_i64).unwrap_or(0).max(0) };
        if let Some(existing) = rows.iter_mut().find(|row| row.get("id").and_then(Value::as_i64) == Some(id)) {
            let old = existing.get("at").and_then(Value::as_i64).unwrap_or(0);
            if at >= old {
                *existing = json!({"id": id, "ep": ep, "t": t, "dur": dur, "at": at});
            }
            return;
        }
        rows.push(json!({"id": id, "ep": ep, "t": t, "dur": dur, "at": at}));
    };
    if let Some(items) = local.and_then(Value::as_array) {
        for item in items { push(item, false); }
    }
    if let Some(items) = remote.and_then(Value::as_array) {
        for item in items { push(item, true); }
    }
    rows.sort_by_key(|row| std::cmp::Reverse(row.get("at").and_then(Value::as_i64).unwrap_or(0)));
    rows.truncate(80);
    rows
}

fn parse_time(text: &str) -> Option<i64> {
    if text.is_empty() { return None; }
    if let Ok(value) = text.parse::<i64>() { return Some(value); }
    let bytes = text.as_bytes();
    if bytes.len() < 19 { return None; }
    let number = |start: usize, end: usize| std::str::from_utf8(&bytes[start..end]).ok()?.parse::<i64>().ok();
    let year = number(0, 4)?;
    let month = number(5, 7)?;
    let day = number(8, 10)?;
    let hour = number(11, 13)?;
    let minute = number(14, 16)?;
    let second = number(17, 19)?;
    let days = civil_days(year, month, day)?;
    Some((days * 86400 + hour * 3600 + minute * 60 + second) * 1000)
}

fn civil_days(year: i64, month: i64, day: i64) -> Option<i64> {
    if !(1..=12).contains(&month) || !(1..=31).contains(&day) { return None; }
    let year = if month <= 2 { year - 1 } else { year };
    let era = if year >= 0 { year } else { year - 399 } / 400;
    let yoe = year - era * 400;
    let mp = if month > 2 { month - 3 } else { month + 9 };
    let doy = (153 * mp + 2) / 5 + day - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    Some(era * 146097 + doe - 719468)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn empty_remote_keeps_local_and_newer_history_wins() {
        let local = json!({
            "likes": [1], "favs": [2], "follows": [9],
            "muted": true,
            "history": [{"id": 7, "ep": 2, "t": 15, "dur": 90, "at": 2_000_000_000_000_i64}]
        });
        let remote = json!({
            "likes": [3], "favs": [], "follows": [4],
            "history": [
                {"video_id": 7, "last_ep": 1, "updated_at": "2020-01-01T00:00:00Z"},
                {"video_id": 8, "last_ep": 3, "updated_at": "2026-01-02T03:04:05Z"}
            ]
        });
        let merged = merge_library(&local, &remote);
        assert!(merged.get("muted").is_none());
        assert_eq!(merged["likes"], json!([1, 3]));
        assert_eq!(merged["favs"], json!([2]));
        assert_eq!(merged["follows"], json!([9, 4]));
        assert_eq!(merged["history"][0]["id"], 7);
        assert_eq!(merged["history"][0]["ep"], 2);
        assert_eq!(merged["history"][0]["t"], 15);
        assert_eq!(merged["history"][1]["id"], 8);
    }
}
