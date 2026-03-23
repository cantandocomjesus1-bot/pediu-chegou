import { Link, NavLink, Outlet } from 'react-router-dom'
import { FloatingWhatsApp } from './FloatingWhatsApp'

type Props = { storeWhatsapp: string }

export function Layout({ storeWhatsapp }: Props) {
  return (
    <div className="layout">
      <header className="header">
        <Link to="/" className="logo">
          <span className="logo-mark">●</span>DELIVERY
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
