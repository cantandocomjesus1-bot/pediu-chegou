import { Home } from './Home'
import { LandingPage } from './LandingPage'
import { useTenant } from '../context/TenantContext'

export function Index() {
  const { loading, establishment } = useTenant()
  if (loading) {
    return (
      <div className="page narrow">
        <p className="muted">Carregando…</p>
      </div>
    )
  }
  if (!establishment) return <LandingPage />
  return <Home />
}
