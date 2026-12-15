import assert from "node:assert/strict";
import test from "node:test";
import { calendarReminderPath, dailyReminderAt, dailyReminderCalendar, isReminderDue } from "../src/reminders.js";

test("A daily reminder uses the chosen local time with no late catch-up", () => {
  const now = new Date(2026, 11, 15, 17, 59, 50).getTime();
  const at = dailyReminderAt("18:00", now);
  assert.equal(at, now + 10_000);
  assert.equal(isReminderDue(at, now, at - 1), false);
  assert.equal(isReminderDue(at, now, at), true);
  assert.equal(isReminderDue(at, now, at + 59_999), true);
  assert.equal(isReminderDue(at, now, at + 60_000), false);
});

test("Opening Still with a backlog does not turn it into a fresh reminder", () => {
  const at = Date.parse("2026-12-15T12:00:00Z");
  assert.equal(isReminderDue(at, at, at + 20_000), false);
  assert.equal(isReminderDue(at, at + 1, at + 20_000), false);
  assert.equal(isReminderDue(at + 5_000, at, at + 5_000), true);
});

test("The calendar feed repeats the chosen minute and alerts at the event start", () => {
  const time = "07:03";
  assert.equal(calendarReminderPath(time), "reminders/0703.ics");
  const feed = dailyReminderCalendar(time);
  assert.match(feed, /\r\nDTSTART:20261215T070300\r\n/);
  assert.match(feed, /\r\nRRULE:FREQ=DAILY\r\n/);
  assert.match(feed, /\r\nBEGIN:VALARM\r\nTRIGGER:PT0S\r\nACTION:DISPLAY\r\n/);
  assert.throws(() => calendarReminderPath("25:10"), /valid/);
});
