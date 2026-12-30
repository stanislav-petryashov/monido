import { useTranslation } from 'react-i18next'
import { Card } from '../ui/Card'
import { Link } from '../ui/Link'

/** What the shell shows at an address without a page. */
export function NotFound() {
  const { t } = useTranslation()
  return (
    <Card className="page-message">
      <p>{t('nav.notFound.text')}</p>
      <Link to="/" className="btn btn--primary">{t('nav.notFound.action')}</Link>
    </Card>
  )
}
