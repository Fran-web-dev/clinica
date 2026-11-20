// Shared module for common types and helpers
pub mod types;

use chrono::{Datelike, Local, NaiveDate};

fn days_in_month(year: i32, month: u32) -> u32 {
    let is_leap = (year % 4 == 0 && year % 100 != 0) || (year % 400 == 0);
    match month {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 => if is_leap { 29 } else { 28 },
        _ => 30,
    }
}

pub fn calculate_age_from_iso_date(raw: &str) -> Option<(i64, i64)> {
    let trimmed = raw.trim();
    let date_part = trimmed.get(0..10)?;
    let birth = NaiveDate::parse_from_str(date_part, "%Y-%m-%d").ok()?;
    let today = Local::now().date_naive();
    if birth > today || birth.year() < 1900 {
        return None;
    }

    let mut years = today.year() - birth.year();
    let mut months = today.month() as i32 - birth.month() as i32;
    if today.day() < birth.day() {
        months -= 1;
    }
    if months < 0 {
        years -= 1;
        months += 12;
    }

    Some((years.max(0) as i64, months.max(0) as i64))
}

pub fn resolve_display_age(
    stored_years: Option<i64>,
    stored_months: Option<i64>,
    fecha_nacimiento: Option<&str>,
) -> (Option<i64>, Option<i64>) {
    if let Some((years, months)) = fecha_nacimiento.and_then(calculate_age_from_iso_date) {
        let final_months = if years == 0 && months == 0 {
            stored_months.unwrap_or(0)
        } else {
            months
        };
        return (Some(years), Some(final_months));
    }
    (stored_years, stored_months)
}

pub fn subtract_years_clamped_iso(year: i32, month: u32, day: u32, years_to_sub: i64) -> Option<String> {
    let target_year = year - years_to_sub as i32;
    if !(1900..=2100).contains(&target_year) {
        return None;
    }
    let clamped_day = day.min(days_in_month(target_year, month));
    Some(format!("{:04}-{:02}-{:02}", target_year, month, clamped_day))
}

pub fn subtract_months_from_iso_date(raw: &str, months_to_sub: i64) -> Option<String> {
    let date_part = raw.trim().get(0..10)?;
    let d = NaiveDate::parse_from_str(date_part, "%Y-%m-%d").ok()?;
    let total_months = d.year() * 12 + (d.month() as i32 - 1) - months_to_sub as i32;
    let target_year = total_months.div_euclid(12);
    let target_month = (total_months.rem_euclid(12) + 1) as u32;
    if !(1900..=2100).contains(&target_year) {
        return None;
    }
    let clamped_day = d.day().min(days_in_month(target_year, target_month));
    Some(format!("{:04}-{:02}-{:02}", target_year, target_month, clamped_day))
}
