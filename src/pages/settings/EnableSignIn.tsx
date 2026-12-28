import { useTranslation } from 'react-i18next'

/** "Turning sign-in on" of the deployment guide, in the published repository */
const ENABLE_SIGN_IN_URL = 'https://github.com/stanislav-petryashov/monido/blob/master/docs/deploy-docker.md#turning-sign-in-on'

/** While sign-in is off (`AUTH_MODE=none`): who can turn it on, and how. No screen can. */
export function EnableSignIn() {
  const { t } = useTranslation()
  return (
    <p className="note note--help">
      {t('users.signIn.enableWho')}{' '}
      <a className="link-accent" href={ENABLE_SIGN_IN_URL} target="_blank" rel="noopener noreferrer">{t('users.signIn.enableHow')}</a>
    </p>
  )
}
