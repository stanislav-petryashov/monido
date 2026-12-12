// The cashflow module's own entries of a month: category lines of an account (flow_lines) or spending by category
// (category_spending). Either means the family recorded what the month's income and expenses were made of.
import type { MonthEntries } from '../monthEntries'

export const cashflowMonthEntries: MonthEntries = async (month, { db }) => {
  // a range, not LIKE or substr(): the date index serves it
  const [from, to] = [`${month}-01`, `${month}-31`]
  return (await db.prepare('SELECT 1 FROM flow_lines WHERE date BETWEEN ? AND ? UNION ALL SELECT 1 FROM category_spending WHERE date BETWEEN ? AND ? LIMIT 1').bind(from, to, from, to).first()) != null
}
