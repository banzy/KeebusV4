'use strict';
const moment = require('moment-timezone');
const { investigate, LINES } = require('./investigate');
const { buildBaseline } = require('./baselines');

async function discover(db, { lines, date, timezone }) {
  if (!Array.isArray(lines) || !lines.length || lines.length > 4 || new Set(lines).size !== lines.length || !lines.every(line => LINES.includes(line))) throw Object.assign(new Error('Choose one to four configured lines.'), { statusCode: 400 });
  if (!moment.tz.zone(timezone) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !moment(date, 'YYYY-MM-DD', true).isValid()) throw Object.assign(new Error('Choose a valid date and timezone.'), { statusCode: 400 });
  const day = moment.tz(date, 'YYYY-MM-DD', timezone).startOf('day');
  const period = offset => ({ from: day.clone().subtract(offset, 'days').toISOString(), to: day.clone().subtract(offset, 'days').add(1, 'day').toISOString() });
  const results = [];
  for (const line of lines) {
    const current = await investigate(db, { line, ...period(0) });
    const references = [];
    for (let offset = 1; offset <= 3; offset++) references.push(await investigate(db, { line, ...period(offset) }));
    const baseline = buildBaseline(current, references);
    results.push({ line, current, references, baseline });
  }
  return { date, timezone, results, limitation: 'Comparison with the previous three calendar days. Product mix, working schedules, maintenance and holidays are not controlled. Missing data can prevent comparisons. This is not a diagnosis.' };
}
module.exports = { discover };
