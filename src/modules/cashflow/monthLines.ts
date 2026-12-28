// The Cash flow module's lines of whole months at once, for a history import (registered in ../monthLines.ts). Server only.
import { insertStatement, logStatement, nextRowid, tableColumns } from '../../server/rows'
import type { ReplaceMonthLines } from '../monthLines'

export const replaceCashflowLines: ReplaceMonthLines = async (db, actor, months, lines, ts) => {
  const [columns, first, stored] = await Promise.all([
    tableColumns(db, 'flow_lines'), nextRowid(db, 'flow_lines'),
    db.prepare('SELECT rowid, * FROM flow_lines').all().then(r => r.results),
  ])
  const rows = lines.flatMap(l => l.items.map(i => ({ date: `${l.month}-01`, bank: l.bank, member: l.member, category_id: i.categoryId, amount: i.amount })))
  return [
    ...stored.filter(r => months.has(String(r.date).slice(0, 7))).flatMap(({ rowid, ...before }) => [
      db.prepare('DELETE FROM flow_lines WHERE rowid = ?').bind(rowid),
      logStatement(db, actor, { table: 'flow_lines', rowid: Number(rowid), op: 'delete', before, afterColumns: null, ts }),
    ]),
    ...rows.map((r, i) => insertStatement(db, 'flow_lines', columns, r, first + i)),
  ]
}
