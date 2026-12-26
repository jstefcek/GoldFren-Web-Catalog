export function formatActivityDate(value) {
  const date = new Date(value);
  const pad = (part, length = 2) => String(part).padStart(length, "0");
  const day = pad(date.getDate());
  const month = pad(date.getMonth() + 1);
  const year = pad(date.getFullYear(), 4);
  const time = [date.getHours(), date.getMinutes(), date.getSeconds()].map((part) => pad(part)).join(":");
  return `${day}.${month}.${year} ${time}`;
}
