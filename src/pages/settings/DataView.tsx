import { useState } from 'react'
import './settings-navigation.css'
import './data-settings.css'
import { DangerZone } from '../admin/DangerZone'
import { BackupView } from './BackupView'
import { HistoryImport } from './HistoryImport'
import { SetupBlock } from './SetupBlock'
import { StatementsBlock } from './StatementsBlock'
import { StatementsImport } from './StatementsImport'

/** Everything about the family's data as a whole: copies and export, the past months from statements or a sheet, running the setup again, and starting over last. */
export function DataView() {
  const [statements, setStatements] = useState(false)
  if (statements) return <StatementsImport onClose={() => setStatements(false)} />
  return (
    <div className="general-settings data-settings">
      <BackupView />
      <StatementsBlock onOpen={() => setStatements(true)} />
      <HistoryImport />
      <SetupBlock />
      <DangerZone />
    </div>
  )
}
