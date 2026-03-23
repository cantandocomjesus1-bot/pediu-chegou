import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MENU_CATEGORIES } from '../lib/categories'
import { canAttemptGeocode, type AddressParts } from '../lib/addressBrazil'
import {
  DAY_ORDER,
  parseBusinessHours,
  type BusinessHours,
  type DayKey,
} from '../lib/businessHours'
import { geocodeBrazil } from '../lib/geo'
import {
  supabase,
  type OrderRow,
  type OrderStatus,
  type ProductRow,
  type StoreSettingsRow,
} from '../lib/supabase'
import { sendN8nWebhook } from '../lib/n8nWebhook'
import {
  buildCustomerReadyPlainText,
  buildCustomerReadyWhatsAppText,
  orderReadyNotifyType,
  waMeUrl,
} from '../lib/whatsapp'

type Tab = 'cardapio' | 'config' | 'pedidos'

function AdminHomeLink() {
  return (
    <div className="admin-home-bar">
      <Link to="/" className="btn secondary small">
        Início
      </Link>
    </div>
  )
}

const statusOptions: { value: OrderStatus; label: string }[] = [
  { value: 'pendente', label: 'Pendente (novo)' },
  { value: 'confirmado_preparo', label: 'Confirmado — em preparo' },
  {
    value: 'na_rua',
    label: 'Pronto / a caminho (avisa o cliente)',
  },
]

export function Admin() {
  const [session, setSession] = useState<Session | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authErr, setAuthErr] = useState<string | null>(null)
  const [loadingAuth, setLoadingAuth] = useState(true)
  const [tab, setTab] = useState<Tab>('cardapio')

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ?? null)
      setLoadingAuth(false)
    })
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_e, sess) => {
      setSession(sess)
    })
    return () => subscription.unsubscribe()
  }, [])

  async function login(e: React.FormEvent) {
    e.preventDefault()
    setAuthErr(null)
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (error) setAuthErr(error.message)
  }

  async function logout() {
    await supabase.auth.signOut()
  }

  if (loadingAuth) {
    return (
      <div className="page narrow">
        <AdminHomeLink />
        <p className="muted">Carregando…</p>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="page narrow">
        <AdminHomeLink />
        <h1>Admin</h1>
        <form className="card admin-login" onSubmit={login}>
          <label className="field">
            <span>E-mail</span>
            <input
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              required
            />
          </label>
          <label className="field">
            <span>Senha</span>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          {authErr ? <p className="error-msg">{authErr}</p> : null}
          <button type="submit" className="btn primary">
            Entrar
          </button>
        </form>
      </div>
    )
  }

  return (
    <div className="page admin-page">
      <header className="admin-header">
        <h1>Painel</h1>
        <div className="admin-header-actions">
          <Link to="/" className="btn secondary">
            Início
          </Link>
          <button type="button" className="btn secondary" onClick={logout}>
            Sair
          </button>
        </div>
      </header>
      <div className="admin-tabs">
        <button
          type="button"
          className={tab === 'cardapio' ? 'active' : ''}
          onClick={() => setTab('cardapio')}
        >
          Cardápio
        </button>
        <button
          type="button"
          className={tab === 'config' ? 'active' : ''}
          onClick={() => setTab('config')}
        >
          Loja
        </button>
        <button
          type="button"
          className={tab === 'pedidos' ? 'active' : ''}
          onClick={() => setTab('pedidos')}
        >
          Pedidos
        </button>
      </div>
      {tab === 'cardapio' ? <AdminProducts /> : null}
      {tab === 'config' ? <AdminSettings /> : null}
      {tab === 'pedidos' ? <AdminOrders /> : null}
    </div>
  )
}

function parsePriceInput(raw: string): number | null {
  const n = parseFloat(raw.replace(',', '.'))
  if (!Number.isFinite(n) || n < 0) return null
  return Math.round(n * 100) / 100
}

function AdminProducts() {
  const [list, setList] = useState<ProductRow[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<Partial<ProductRow> | null>(null)
  const [productErr, setProductErr] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('sort_order', { ascending: true })
    if (!error && data) setList(data as ProductRow[])
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function saveProduct(e: React.FormEvent) {
    e.preventDefault()
    setProductErr(null)
    if (!editing || saving) return

    const name = (editing.name ?? '').trim()
    const price = parsePriceInput(String(editing.price ?? ''))
    const category = (editing.category ?? '').trim()

    if (!name) {
      setProductErr('Informe o nome do item.')
      return
    }
    if (price == null) {
      setProductErr('Informe um preço válido (use ponto ou vírgula para centavos).')
      return
    }
    if (!category) {
      setProductErr('Escolha uma categoria.')
      return
    }

    const row = {
      name,
      description: (editing.description ?? '').trim(),
      price,
      category,
      image_url: editing.image_url ?? null,
      active: editing.active !== false,
      sort_order: editing.sort_order ?? 0,
    }

    setSaving(true)
    try {
      if (editing.id) {
        const { error } = await supabase
          .from('products')
          .update(row)
          .eq('id', editing.id)
        if (error) {
          setProductErr(error.message)
          return
        }
      } else {
        const { error } = await supabase.from('products').insert(row)
        if (error) {
          setProductErr(error.message)
          return
        }
      }
      setEditing(null)
      await load()
    } finally {
      setSaving(false)
    }
  }

  async function remove(id: string) {
    if (!confirm('Remover este item?')) return
    const { error } = await supabase.from('products').delete().eq('id', id)
    if (error) alert(error.message)
    else load()
  }

  async function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file || !editing) return
    const ext = file.name.split('.').pop() ?? 'jpg'
    const path = `${crypto.randomUUID()}.${ext}`
    const { error } = await supabase.storage
      .from('menu-images')
      .upload(path, file, { upsert: true })
    if (error) {
      alert(error.message)
      return
    }
    const {
      data: { publicUrl },
    } = supabase.storage.from('menu-images').getPublicUrl(path)
    setEditing({ ...editing, image_url: publicUrl })
  }

  return (
    <div className="admin-section">
      <div className="toolbar">
        <button
          type="button"
          className="btn primary"
          onClick={() => {
            setProductErr(null)
            setEditing({
              name: '',
              description: '',
              price: 0,
              category: 'salgados',
              active: true,
              sort_order: 0,
            })
          }}
        >
          Novo item
        </button>
      </div>
      {loading ? <p className="muted">Carregando…</p> : null}
      <div className="admin-grid">
        {list.map((p) => (
          <div key={p.id} className="card admin-product">
            <div className="admin-product-thumb">
              {p.image_url ? (
                <img src={p.image_url} alt="" />
              ) : (
                <div className="product-placeholder" />
              )}
            </div>
            <div>
              <strong>{p.name}</strong>
              <p className="muted small">
                {p.category} · R$ {Number(p.price).toFixed(2)} ·{' '}
                {p.active ? 'Ativo' : 'Inativo'}
              </p>
              <div className="admin-product-actions">
                <button
                  type="button"
                  className="btn small secondary"
                  onClick={() => {
                    setProductErr(null)
                    setEditing(p)
                  }}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className="btn small danger"
                  onClick={() => remove(p.id)}
                >
                  Excluir
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {editing ? (
        <div className="modal-backdrop" role="presentation">
          <div
            className="modal card"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <h2>{editing.id ? 'Editar' : 'Novo'} item</h2>
            <form onSubmit={saveProduct} noValidate>
              {productErr ? <p className="error-msg product-form-err">{productErr}</p> : null}
              <label className="field">
                <span>Nome</span>
                <input
                  className="input"
                  name="product-name"
                  autoComplete="off"
                  value={editing.name ?? ''}
                  onChange={(e) =>
                    setEditing({ ...editing, name: e.target.value })
                  }
                />
              </label>
              <label className="field">
                <span>Descrição</span>
                <textarea
                  className="input"
                  rows={2}
                  value={editing.description ?? ''}
                  onChange={(e) =>
                    setEditing({ ...editing, description: e.target.value })
                  }
                />
              </label>
              <label className="field">
                <span>Preço (R$)</span>
                <input
                  className="input"
                  type="text"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={
                    editing.price === undefined || editing.price === null
                      ? ''
                      : String(editing.price)
                  }
                  onChange={(e) => {
                    const v = e.target.value
                    if (v.trim() === '') {
                      setEditing({ ...editing, price: undefined })
                      return
                    }
                    const p = parsePriceInput(v)
                    setEditing({
                      ...editing,
                      price: p === null ? undefined : p,
                    })
                  }}
                />
              </label>
              <label className="field">
                <span>Categoria</span>
                <select
                  className="input"
                  value={editing.category ?? 'salgados'}
                  onChange={(e) =>
                    setEditing({ ...editing, category: e.target.value })
                  }
                >
                  {MENU_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Foto do prato</span>
                <input type="file" accept="image/*" onChange={onPickFile} />
              </label>
              {editing.image_url ? (
                <img
                  src={editing.image_url}
                  alt=""
                  className="preview-img"
                />
              ) : null}
              <label className="field inline">
                <input
                  type="checkbox"
                  checked={editing.active !== false}
                  onChange={(e) =>
                    setEditing({ ...editing, active: e.target.checked })
                  }
                />
                Ativo no cardápio
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn secondary"
                  disabled={saving}
                  onClick={() => {
                    setProductErr(null)
                    setEditing(null)
                  }}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn primary" disabled={saving}>
                  {saving ? 'Salvando…' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function storeRowFromDb(row: Record<string, unknown>): StoreSettingsRow {
  const taxaPorKm =
    Number(row.delivery_fee_per_km ?? row.frete_valor_km_extra ?? 5) || 5
  const banner =
    row.home_banner_url != null &&
    String(row.home_banner_url).trim() !== ''
      ? String(row.home_banner_url).trim()
      : null
  return {
    ...(row as StoreSettingsRow),
    store_street: String(row.store_street ?? ''),
    store_number: String(row.store_number ?? ''),
    store_cep: String(row.store_cep ?? ''),
    store_neighborhood: String(row.store_neighborhood ?? ''),
    store_city: String(row.store_city ?? ''),
    store_state: String(row.store_state ?? ''),
    business_hours: parseBusinessHours(row.business_hours),
    delivery_fee_per_km: taxaPorKm,
    home_banner_url: banner,
  }
}

function AdminSettings() {
  const [s, setS] = useState<StoreSettingsRow | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saveBusy, setSaveBusy] = useState(false)
  const [geoBusy, setGeoBusy] = useState(false)
  const [settingsErr, setSettingsErr] = useState<string | null>(null)
  const [bannerPendingFile, setBannerPendingFile] = useState<File | null>(null)
  const [bannerPreviewUrl, setBannerPreviewUrl] = useState<string | null>(null)
  const [bannerBusy, setBannerBusy] = useState(false)

  useEffect(() => {
    return () => {
      if (bannerPreviewUrl) URL.revokeObjectURL(bannerPreviewUrl)
    }
  }, [bannerPreviewUrl])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const { data, error } = await supabase
          .from('store_settings')
          .select('*')
          .eq('id', 1)
          .single()
        if (cancelled) return
        setLoading(false)
        if (error) {
          setLoadError(error.message)
          return
        }
        if (!data) {
          setLoadError(
            'Não foi encontrada a configuração da loja (store_settings, id=1). Execute o SQL de schema no Supabase.',
          )
          return
        }
        try {
          setS(storeRowFromDb(data as Record<string, unknown>))
          setLoadError(null)
        } catch (e) {
          setLoadError(
            e instanceof Error ? e.message : 'Erro ao ler os dados da loja.',
          )
        }
      } catch (e) {
        if (cancelled) return
        setLoading(false)
        setLoadError(
          e instanceof Error ? e.message : 'Erro de rede ao carregar.',
        )
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  function setDayPeriods(day: DayKey, periods: BusinessHours[DayKey]['periods']) {
    setS((prev) =>
      prev
        ? {
            ...prev,
            business_hours: { ...prev.business_hours, [day]: { periods } },
          }
        : prev,
    )
  }

  function storeAddressParts(): AddressParts {
    if (!s) {
      return {
        street: '',
        number: '',
        cep: '',
        neighborhood: '',
        city: '',
        state: '',
      }
    }
    return {
      street: s.store_street,
      number: s.store_number,
      cep: s.store_cep,
      neighborhood: s.store_neighborhood,
      city: s.store_city,
      state: s.store_state,
    }
  }

  async function lookupStoreCoords() {
    if (!s) return
    setSettingsErr(null)
    const parts = storeAddressParts()
    if (!canAttemptGeocode(parts)) {
      setSettingsErr(
        'Informe o CEP completo (8 dígitos) ou cidade + UF (e, se possível, rua e número).',
      )
      return
    }
    setGeoBusy(true)
    const geo = await geocodeBrazil(parts)
    setGeoBusy(false)
    if (!geo) {
      setSettingsErr(
        'Ainda não encontramos esse endereço no OpenStreetMap. Confira CEP, cidade e UF; inclua número e bairro se puder.',
      )
      return
    }
    setS({
      ...s,
      store_lat: geo.lat,
      store_lng: geo.lon,
    })
    setSettingsErr(null)
  }

  async function save() {
    if (!s || saveBusy) return
    setSettingsErr(null)
    const parts = storeAddressParts()
    let lat = Number(s.store_lat)
    let lng = Number(s.store_lng)

    setSaveBusy(true)
    try {
      if (canAttemptGeocode(parts)) {
        const geo = await geocodeBrazil(parts)
        if (geo) {
          lat = geo.lat
          lng = geo.lon
        } else {
          setSettingsErr(
            'Não foi possível localizar o endereço no mapa. Verifique CEP (8 dígitos), cidade, UF e rua — depois salve de novo.',
          )
          return
        }
      }
      /* Sem CEP/cidade suficientes: salva texto e mantém coordenadas já na tela */

      const { error } = await supabase
        .from('store_settings')
        .update({
          store_street: s.store_street.trim(),
          store_number: s.store_number.trim(),
          store_cep: s.store_cep.replace(/\D/g, ''),
          store_neighborhood: s.store_neighborhood.trim(),
          store_city: s.store_city.trim(),
          store_state: s.store_state.trim().toUpperCase().slice(0, 2),
          business_hours: s.business_hours,
          store_lat: lat,
          store_lng: lng,
          delivery_fee_per_km: Number(s.delivery_fee_per_km) || 0,
          frete_valor_base: 0,
          frete_km_inclusos: 0,
          frete_valor_km_extra: Number(s.delivery_fee_per_km) || 0,
          store_whatsapp: onlyDigits(s.store_whatsapp),
          n8n_webhook_url: s.n8n_webhook_url || null,
          home_banner_url: s.home_banner_url?.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1)
      if (error) {
        setSettingsErr(error.message)
        return
      }
      setS((prev) =>
        prev ? { ...prev, store_lat: lat, store_lng: lng } : prev,
      )
      alert('Salvo.')
    } finally {
      setSaveBusy(false)
    }
  }

  if (loading) {
    return <p className="muted">Carregando…</p>
  }

  if (loadError) {
    return (
      <div className="card admin-settings">
        <p className="error-msg">{loadError}</p>
        <p className="muted small-gap">
          Se o erro citar coluna inexistente (ex.: store_street), abra o SQL Editor no
          Supabase e execute os arquivos em supabase/ — em especial
          migration_store_address_fields.sql e o schema da tabela store_settings.
        </p>
      </div>
    )
  }

  if (!s) {
    return <p className="muted">Carregando…</p>
  }

  function clearBannerSelection() {
    setBannerPendingFile(null)
    setBannerPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
  }

  function onBannerPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setBannerPendingFile(file)
    setBannerPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return URL.createObjectURL(file)
    })
    e.target.value = ''
  }

  async function saveBannerImage() {
    if (!bannerPendingFile || !s) return
    setBannerBusy(true)
    try {
      const ext = bannerPendingFile.name.split('.').pop() ?? 'jpg'
      const path = `home/${crypto.randomUUID()}.${ext}`
      const { error: upErr } = await supabase.storage
        .from('menu-images')
        .upload(path, bannerPendingFile, { upsert: true })
      if (upErr) {
        alert(upErr.message)
        return
      }
      const {
        data: { publicUrl },
      } = supabase.storage.from('menu-images').getPublicUrl(path)
      const { data: saved, error: dbErr } = await supabase
        .from('store_settings')
        .update({
          home_banner_url: publicUrl,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1)
        .select('home_banner_url')
        .single()
      if (dbErr) {
        alert(dbErr.message)
        return
      }
      const url = saved?.home_banner_url
        ? String(saved.home_banner_url).trim()
        : publicUrl
      setS({ ...s, home_banner_url: url })
      clearBannerSelection()
      alert('Imagem da home salva.')
    } finally {
      setBannerBusy(false)
    }
  }

  async function removeBannerImage() {
    if (!s) return
    setBannerBusy(true)
    try {
      const { error } = await supabase
        .from('store_settings')
        .update({
          home_banner_url: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1)
      if (error) {
        alert(error.message)
        return
      }
      clearBannerSelection()
      setS({ ...s, home_banner_url: null })
      alert('Foto removida da home.')
    } finally {
      setBannerBusy(false)
    }
  }

  const bannerDisplaySrc = bannerPreviewUrl ?? s.home_banner_url ?? null

  return (
    <div className="card admin-settings">
      <section className="admin-section">
        <h2 className="admin-section-title">Página inicial — foto do topo</h2>
        <p className="muted small-gap">
          Substitui o bloco &quot;Cardápio do dia&quot; na home. Escolha um arquivo e
          clique em <strong>Salvar imagem</strong> para publicar. Recomendado: imagem
          larga (ex.: 1200×500 px), JPG ou WebP.
        </p>
        <div className="admin-banner-row">
          {bannerDisplaySrc ? (
            <img
              className="admin-banner-preview"
              src={bannerDisplaySrc}
              alt=""
            />
          ) : (
            <div className="admin-banner-placeholder muted">
              Nenhuma foto — a home mostra o texto padrão.
            </div>
          )}
          <div className="admin-banner-actions">
            <label className="field">
              <span>Escolher imagem</span>
              <input
                type="file"
                accept="image/*"
                disabled={bannerBusy}
                onChange={onBannerPick}
              />
            </label>
            {bannerPendingFile ? (
              <div className="admin-banner-save-row">
                <button
                  type="button"
                  className="btn primary"
                  disabled={bannerBusy}
                  onClick={() => void saveBannerImage()}
                >
                  {bannerBusy ? 'Salvando…' : 'Salvar imagem'}
                </button>
                <button
                  type="button"
                  className="btn secondary small"
                  disabled={bannerBusy}
                  onClick={clearBannerSelection}
                >
                  Cancelar
                </button>
              </div>
            ) : null}
            {s.home_banner_url && !bannerPendingFile ? (
              <button
                type="button"
                className="btn secondary small"
                disabled={bannerBusy}
                onClick={() => void removeBannerImage()}
              >
                Remover foto da home
              </button>
            ) : null}
          </div>
        </div>
      </section>

      <section className="admin-section">
        <h2 className="admin-section-title">Endereço da loja</h2>
        <p className="muted small-gap">
          Ponto de partida do frete. A localização vem do Nominatim (OpenStreetMap),
          sem latitude/longitude manual.
        </p>
        {settingsErr ? <p className="error-msg">{settingsErr}</p> : null}
        <div className="address-grid">
          <label className="field">
            <span>Rua / logradouro</span>
            <input
              className="input"
              value={s.store_street}
              onChange={(e) => setS({ ...s, store_street: e.target.value })}
              autoComplete="street-address"
            />
          </label>
          <label className="field">
            <span>Número</span>
            <input
              className="input"
              value={s.store_number}
              onChange={(e) => setS({ ...s, store_number: e.target.value })}
            />
          </label>
          <label className="field">
            <span>CEP</span>
            <input
              className="input"
              inputMode="numeric"
              placeholder="00000-000"
              value={s.store_cep}
              onChange={(e) => setS({ ...s, store_cep: e.target.value })}
            />
          </label>
          <label className="field">
            <span>Bairro</span>
            <input
              className="input"
              value={s.store_neighborhood}
              onChange={(e) =>
                setS({ ...s, store_neighborhood: e.target.value })
              }
            />
          </label>
          <label className="field">
            <span>Cidade</span>
            <input
              className="input"
              value={s.store_city}
              onChange={(e) => setS({ ...s, store_city: e.target.value })}
              autoComplete="address-level2"
            />
          </label>
          <label className="field">
            <span>UF</span>
            <input
              className="input"
              maxLength={2}
              placeholder="SP"
              value={s.store_state}
              onChange={(e) =>
                setS({
                  ...s,
                  store_state: e.target.value.toUpperCase().slice(0, 2),
                })
              }
            />
          </label>
        </div>
        <button
          type="button"
          className="btn secondary"
          disabled={geoBusy}
          onClick={() => void lookupStoreCoords()}
        >
          {geoBusy ? 'Buscando…' : 'Buscar coordenadas no mapa'}
        </button>
      </section>

      <section className="admin-section">
        <h2 className="admin-section-title">Horários de funcionamento</h2>
        <p className="muted small-gap">
          Configure os períodos em que a loja atende em cada dia. Sem períodos = dia
          fechado. Você pode adicionar vários períodos no mesmo dia (ex.: almoço e
          jantar).
        </p>
        <div className="admin-hours">
          {DAY_ORDER.map(({ key, label }) => {
            const periods = s.business_hours[key].periods
            return (
              <div key={key} className="hours-day">
                <div className="hours-day-head">
                  <span className="hours-day-label">{label}</span>
                  {periods.length === 0 ? (
                    <span className="muted hours-closed">Fechado</span>
                  ) : null}
                </div>
                <div className="hours-periods">
                  {periods.map((p, i) => (
                    <div key={`${key}-${i}`} className="hours-period-row">
                      <input
                        className="input time-input"
                        type="time"
                        value={p.open}
                        onChange={(e) => {
                          const next = [...periods]
                          next[i] = { ...next[i], open: e.target.value }
                          setDayPeriods(key, next)
                        }}
                        aria-label={`${label} abertura ${i + 1}`}
                      />
                      <span className="hours-sep">até</span>
                      <input
                        className="input time-input"
                        type="time"
                        value={p.close}
                        onChange={(e) => {
                          const next = [...periods]
                          next[i] = { ...next[i], close: e.target.value }
                          setDayPeriods(key, next)
                        }}
                        aria-label={`${label} fechamento ${i + 1}`}
                      />
                      <button
                        type="button"
                        className="btn secondary small"
                        onClick={() =>
                          setDayPeriods(
                            key,
                            periods.filter((_, j) => j !== i),
                          )
                        }
                      >
                        Remover
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="btn secondary small hours-add"
                    onClick={() =>
                      setDayPeriods(key, [
                        ...periods,
                        { open: '09:00', close: '18:00' },
                      ])
                    }
                  >
                    + Período
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <section className="admin-section">
        <h2 className="admin-section-title">Entrega & WhatsApp</h2>
        <p className="muted small-gap">
          Frete = distância da rota em km × taxa abaixo. A distância usa o mapa (OSRM)
          entre o ponto da loja (salvo no Admin) e o endereço de entrega.
        </p>
        <label className="field">
          <span>Taxa de entrega (R$ por km)</span>
          <input
            className="input"
            type="number"
            min={0}
            step={0.01}
            value={s.delivery_fee_per_km}
            onChange={(e) =>
              setS({
                ...s,
                delivery_fee_per_km: parseFloat(e.target.value) || 0,
              })
            }
          />
        </label>
        <label className="field">
          <span>WhatsApp da loja (só números, com DDI se quiser)</span>
          <input
            className="input"
            value={s.store_whatsapp}
            onChange={(e) => setS({ ...s, store_whatsapp: e.target.value })}
          />
        </label>
        <label className="field">
          <span>URL webhook n8n (opcional — chamado ao criar pedido)</span>
          <input
            className="input"
            type="url"
            placeholder="https://..."
            value={s.n8n_webhook_url ?? ''}
            onChange={(e) =>
              setS({ ...s, n8n_webhook_url: e.target.value || null })
            }
          />
        </label>
      </section>

      <button
        type="button"
        className="btn primary"
        disabled={saveBusy}
        onClick={() => void save()}
      >
        {saveBusy ? 'Salvando…' : 'Salvar configurações'}
      </button>
    </div>
  )
}

function onlyDigits(s: string) {
  return s.replace(/\D/g, '')
}

function normalizeOrderItems(raw: unknown): OrderRow['items'] {
  if (!Array.isArray(raw)) return []
  return raw.map((item) => {
    const o = item as Record<string, unknown>
    const img = o.imageUrl ?? o.image_url
    return {
      productId: String(o.productId ?? ''),
      name: String(o.name ?? ''),
      unitPrice: Number(o.unitPrice ?? 0),
      qty: Number(o.qty ?? 0),
      imageUrl:
        typeof img === 'string' && img.length > 0 ? img : null,
    }
  })
}

/** Garante comparação com 'na_rua' mesmo se o PostgREST devolver espaços/caso estranho */
function normalizeOrderStatus(raw: unknown): OrderStatus {
  if (typeof raw !== 'string') return 'pendente'
  const s = raw.trim().toLowerCase()
  if (s === 'na_rua' || s === 'pendente' || s === 'confirmado_preparo') return s
  return 'pendente'
}

function OrderRowCellsBase({ o }: { o: OrderRow }) {
  return (
    <>
      <td>
        <strong>{o.order_number}</strong>
      </td>
      <td>{o.customer_name}</td>
      <td>
        <ul className="order-items-list">
          {o.items.map((it) => (
            <li key={it.productId}>
              {it.imageUrl ? (
                <img
                  src={it.imageUrl}
                  alt=""
                  className="order-item-thumb"
                  loading="lazy"
                />
              ) : (
                <span className="order-item-noimg" aria-hidden />
              )}
              <span>
                {it.name} × {it.qty}
              </span>
            </li>
          ))}
        </ul>
      </td>
      <td>R$ {Number(o.total).toFixed(2)}</td>
    </>
  )
}

function AdminOrders() {
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [loading, setLoading] = useState(true)
  /** Status escolhido no select antes de clicar em Salvar */
  const [statusDraft, setStatusDraft] = useState<Record<string, OrderStatus>>({})
  const [savingId, setSavingId] = useState<string | null>(null)

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status !== 'na_rua'),
    [orders],
  )
  const completedOrders = useMemo(
    () => orders.filter((o) => o.status === 'na_rua'),
    [orders],
  )

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100)
    if (!error && data) {
      setOrders(
        (data as Record<string, unknown>[]).map((r) => ({
          ...r,
          status: normalizeOrderStatus(r.status),
          items: normalizeOrderItems(r.items),
        })) as OrderRow[],
      )
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function setStatus(id: string, status: OrderStatus, order: OrderRow) {
    const prev = order.status
    const { error } = await supabase.from('orders').update({ status }).eq('id', id)
    if (error) {
      alert(error.message)
      return
    }

    if (status === 'na_rua' && prev !== 'na_rua') {
      const message = buildCustomerReadyWhatsAppText({
        orderNumber: order.order_number,
        fulfillmentMode: order.fulfillment_mode,
      })
      const messagePlain = buildCustomerReadyPlainText({
        orderNumber: order.order_number,
        fulfillmentMode: order.fulfillment_mode,
      })
      const notifyType = orderReadyNotifyType(order.fulfillment_mode)
      const waMeCustomer = waMeUrl(order.customer_whatsapp, message)

      const { data: settingsRow, error: settingsErr } = await supabase
        .from('store_settings')
        .select('n8n_webhook_url')
        .eq('id', 1)
        .single()

      if (settingsErr) {
        console.error('store_settings (n8n_webhook_url):', settingsErr.message)
      }

      const webhookUrl = settingsRow?.n8n_webhook_url?.trim() || null
      if (webhookUrl) {
        const payload = {
          event: 'order_ready' as const,
          order_id: order.id,
          order_number: order.order_number,
          customer_whatsapp: order.customer_whatsapp,
          customer_whatsapp_digits: order.customer_whatsapp.replace(/\D/g, ''),
          customer_name: order.customer_name,
          fulfillment_mode: order.fulfillment_mode,
          notify_type: notifyType,
          message_whatsapp: message,
          message_plain: messagePlain,
          wa_me_url: waMeCustomer,
        }
        const result = await sendN8nWebhook(webhookUrl, payload)
        if (!result.ok) {
          console.error('Webhook n8n:', result.error)
        }
      }
    }

    void load()
  }

  async function saveOrderStatusChange(id: string, order: OrderRow) {
    const next = statusDraft[id] ?? order.status
    if (next === order.status) {
      alert(
        'Escolha outro status no menu e depois use o botão vermelho abaixo para gravar.',
      )
      return
    }
    setSavingId(id)
    try {
      await setStatus(id, next, order)
      setStatusDraft((d) => {
        const n = { ...d }
        delete n[id]
        return n
      })
    } finally {
      setSavingId(null)
    }
  }

  if (loading) return <p className="muted">Carregando pedidos…</p>

  const ordersTableHead = (
    <thead>
      <tr>
        <th>Nº</th>
        <th>Cliente</th>
        <th>Itens</th>
        <th>Total</th>
        <th>Status</th>
      </tr>
    </thead>
  )

  return (
    <div className="orders-table-wrap">
      <p className="muted small admin-orders-hint">
        Para alterar um pedido: escolha o status no menu e toque no botão vermelho{' '}
        <strong>Gravar alteração</strong> logo abaixo. No telemóvel, deslize a tabela se
        precisar. Ao passar a <strong>Pronto / a caminho</strong>, o pedido sai desta lista e
        vai para <strong>Concluídos</strong>.
      </p>
      {orders.length === 0 ? (
        <p className="muted">Nenhum pedido ainda.</p>
      ) : (
        <>
          <h2 className="admin-orders-section-title">Pedidos ativos</h2>
          {activeOrders.length === 0 ? (
            <p className="muted">Nenhum pedido ativo — todos estão em Concluídos.</p>
          ) : (
            <table className="orders-table">
              {ordersTableHead}
              <tbody>
                {activeOrders.map((o) => (
                  <tr key={o.id}>
                    <OrderRowCellsBase o={o} />
                    <td>
                      <div className="pedido-status pedido-status--aberto">
                        <label className="pedido-status__label" htmlFor={`order-st-${o.id}`}>
                          Alterar status
                        </label>
                        <select
                          id={`order-st-${o.id}`}
                          className="input pedido-status__select"
                          value={statusDraft[o.id] ?? o.status}
                          onChange={(e) =>
                            setStatusDraft((d) => ({
                              ...d,
                              [o.id]: e.target.value as OrderStatus,
                            }))
                          }
                        >
                          {statusOptions.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="pedido-status__btn-gravar"
                          disabled={savingId === o.id}
                          onClick={() => void saveOrderStatusChange(o.id, o)}
                        >
                          {savingId === o.id ? 'A gravar…' : 'Gravar alteração'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {completedOrders.length > 0 ? (
            <details className="admin-orders-completed">
              <summary className="admin-orders-completed-summary">
                Concluídos ({completedOrders.length})
                <span className="muted small admin-orders-completed-hint">
                  Pronto / a caminho — toque para ver ou ocultar
                </span>
              </summary>
              <table className="orders-table">
                {ordersTableHead}
                <tbody>
                  {completedOrders.map((o) => (
                    <tr key={o.id}>
                      <OrderRowCellsBase o={o} />
                      <td>
                        <div className="pedido-status pedido-status--fechado">
                          <span className="pedido-status__final">
                            Pronto / a caminho — finalizado
                          </span>
                          <a
                            className="pedido-status__wa"
                            href={waMeUrl(
                              o.customer_whatsapp,
                              buildCustomerReadyWhatsAppText({
                                orderNumber: o.order_number,
                                fulfillmentMode: o.fulfillment_mode,
                              }),
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            WhatsApp do cliente — mesmo aviso
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          ) : null}

          <p className="muted small">
            Use <strong>Gravar alteração</strong> para guardar o status e (em Pronto) avisar o
            n8n. Webhook em <strong>Loja → URL n8n</strong>.
          </p>
        </>
      )}
    </div>
  )
}
