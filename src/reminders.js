export const reminderTimePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const reminderGrace = 60_000;

export function dailyReminderAt(time, now) {
  const [hours, minutes] = time.split(":").map(Number);
  const date = new Date(now);
  return date.setHours(hours, minutes, 0, 0);
}

export function isReminderDue(at, armedAt, now) {
  return at > armedAt && at <= now && now - at < reminderGrace;
}

function reminderClock(time) {
  if (!reminderTimePattern.test(time)) throw new Error("Choose a valid daily reminder time.");
  return time.replace(":", "");
}

export function calendarReminderPath(time) {
  return `reminders/${reminderClock(time)}.ics`;
}

export function dailyReminderCalendar(time) {
  const clock = reminderClock(time);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Still//Daily Practice//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:Still daily practice at ${time}`,
    "BEGIN:VEVENT",
    `UID:still-daily-${clock}@maybealexander17-pixel.github.io`,
    "DTSTAMP:20261215T000000Z",
    `DTSTART:20261215T${clock}00`,
    "DURATION:PT5M",
    "RRULE:FREQ=DAILY",
    "TRANSP:TRANSPARENT",
    "SUMMARY:Practice in Still",
    "URL:https://maybealexander17-pixel.github.io/Still/",
    "BEGIN:VALARM",
    "TRIGGER:PT0S",
    "ACTION:DISPLAY",
    "DESCRIPTION:Time to practice in Still",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    ""
  ].join("\r\n");
}
