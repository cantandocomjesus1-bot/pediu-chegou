import { Link, NavLink, Outlet } from 'react-router-dom'
import { useTenant } from '../context/TenantContext'
import { FloatingWhatsApp } from './FloatingWhatsApp'

type Props = { storeWhatsapp: string }

export function Layout({ storeWhatsapp }: Props) {
  const { establishment } = useTenant()
  const brandName = establishment?.name?.trim() || 'Pediu Chegou'

  return (
    <div className="layout">
      <header className="header">
        <Link to="/" className="logo">
          <span className="logo-mark">●</span>
          {brandName}
        </Link>
        <nav className="nav">
          <NavLink to="/" end className="nav-link">
            Início
          </NavLink>
          <NavLink to="/pedido" className="nav-link">
            Buscar pedido
          </NavLink>
        </nav>
      </header>
      <main className="main">
        <Outlet />
      </main>
      <FloatingWhatsApp phoneDigits={storeWhatsapp} />
    </div>
  )
}
