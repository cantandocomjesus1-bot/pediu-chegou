import { Link } from 'react-router-dom'

export function LandingPage() {
  const isLocal =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname.startsWith('127.'))

  return (
    <div className="page narrow">
      <h1>Pediu Chegou</h1>
      <p className="muted">
        Nenhuma loja ativa encontrada na raiz, ou há várias lojas e falta definir qual
        abrir aqui. Configure <code>VITE_DEFAULT_TENANT_SLUG</code> no ambiente ou crie uma
        loja no painel.
      </p>
      {isLocal ? (
        <p className="muted small">
          Em <strong>localhost</strong> nao ha subdominio. Para ver o cardapio no dev,
          defina no <code>.env</code>:{' '}
          <code>VITE_DEFAULT_TENANT_SLUG=</code> com o slug de uma loja ativa no Supabase
          (o mesmo da tabela <code>establishments</code>). Reinicie o{' '}
          <code>npm run dev</code>.
        </p>
      ) : null}
      <div className="card">
        <p>
          Exemplo de cardápio de uma loja:{' '}
          <strong>sua-loja.pediu-chegou.synapses-ia.com.br</strong>
        </p>
        <p className="muted small">
          Dono da plataforma: painel para cadastrar comércios e ver faturamento.
        </p>
        <Link className="btn primary" to="/admin">
          Painel da plataforma
        </Link>
      </div>
    </div>
  )
}
