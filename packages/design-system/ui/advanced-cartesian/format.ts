/**
 * The source chart formatters in en-US, written out so web and Hermes print
 * the same text: `shortDate` ("Jan 15"), `weekdayDate` ("Wed, Jan 15"),
 * `groupedInteger` ("1,284") and `axisValue` ("1.5k").
 */
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function shortDate(date: Date) {
  return `${months[date.getMonth()] ?? ''} ${date.getDate()}`;
}

export function weekdayDate(date: Date) {
  return `${weekdays[date.getDay()] ?? ''}, ${shortDate(date)}`;
}

export function groupedInteger(value: number) {
  const rounded = Math.round(value);
  const digits = String(Math.abs(rounded));
  const grouped = digits.replaceAll(/\B(?=(\d{3})+(?!\d))/gu, ',');
  return rounded < 0 ? `-${grouped}` : grouped;
}

/** A y-axis label: thousands get one decimal, so 1500 reads "1.5k" and not a second "2k". */
export function axisValue(value: number) {
  return value >= 1000 ? `${Number((value / 1000).toFixed(1))}k` : String(value);
}
