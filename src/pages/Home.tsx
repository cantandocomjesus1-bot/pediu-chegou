import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { MENU_CATEGORIES, categoryLabel } from '../lib/categories'
import {
  formatBusinessHoursForFooter,
  parseBusinessHours,
} from '../lib/businessHours'
import { formatAddressLine, type AddressParts } from '../lib/addressBrazil'
import { supabase, type ProductRow } from '../lib/supabase'
import { useCart } from '../context/CartContext'
import { useTenant } from '../context/TenantContext'

type StoreFooterInfo = {
  addressLine: string
  hoursRows: { day: string; hours: string }[]
}

export function Home() {
  const { establishment } = useTenant()
  const location = useLocation()
  const [products, setProducts] = useState<ProductRow[]>([])
  const [loading, setLoading] = useState(true)
  const [cat, setCat] = useState<string | 'todos'>('todos')
  const [storeInfo, setStoreInfo] = useState<StoreFooterInfo | null>(null)
  const [homeBannerUrl, setHomeBannerUrl] = useState<string | null>(null)
  /** Muda a cada fetch para forçar o navegador a recarregar a imagem (evita cache antigo). */
  const [bannerCacheKey, setBannerCacheKey] = useState(0)
  /** Na vista "Todos", cada categoria pode expandir além dos 4 primeiros itens */
  const [categoryMoreOpen, setCategoryMoreOpen] = useState<Record<string, boolean>>(
    {},
  )
  const { addProduct, itemCount, subtotal } = useCart()

  useEffect(() => {
    if (!establishment) return
    let cancelled = false
    ;(async () => {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('establishment_id', establishment.id)
        .eq('active', true)
        .order('sort_order', { ascending: true })
        .order('name', { ascending: true })
      if (!cancelled) {
        if (!error && data) setProducts(data as ProductRow[])
        setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [establishment])

  const applyStoreRow = useCallback((row: Record<string, unknown>) => {
    const parts: AddressParts = {
      street: String(row.store_street ?? ''),
      number: String(row.store_number ?? ''),
      cep: String(row.store_cep ?? ''),
      neighborhood: String(row.store_neighborhood ?? ''),
      city: String(row.store_city ?? ''),
      state: String(row.store_state ?? ''),
    }
    const addressLine = formatAddressLine(parts).trim()
    const bh = parseBusinessHours(row.business_hours)
    const hoursRows = formatBusinessHoursForFooter(bh)
    setStoreInfo({ addressLine, hoursRows })
    const hb = row.home_banner_url
    setHomeBannerUrl(
      typeof hb === 'string' && hb.trim() !== '' ? hb.trim() : null,
    )
    setBannerCacheKey(Date.now())
  }, [])

  useEffect(() => {
    if (!establishment) return
    let cancelled = false
    void supabase
      .from('store_settings')
      .select('*')
      .eq('establishment_id', establishment.id)
      .single()
      .then(({ data, error }) => {
        if (cancelled) return
        if (error || !data) {
          if (error)
            console.warn(
              '[Home] store_settings:',
              error.message,
              '— confira se migration_home_banner.sql foi aplicada no Supabase.',
            )
          setHomeBannerUrl(null)
          return
        }
        applyStoreRow(data as Record<string, unknown>)
      })
    return () => {
      cancelled = true
    }
  }, [applyStoreRow, location.pathname, location.key, establishment])

  useEffect(() => {
    if (!establishment) return
    const establishmentId = establishment.id
    function run() {
      void supabase
        .from('store_settings')
        .select('*')
        .eq('establishment_id', establishmentId)
        .single()
        .then(({ data, error }) => {
          if (error || !data) return
          applyStoreRow(data as Record<string, unknown>)
        })
    }
    function onVisible() {
      if (document.visibilityState === 'visible') run()
    }
    window.addEventListener('focus', run)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('focus', run)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [applyStoreRow, establishment])

  const filtered = useMemo(() => {
    if (cat === 'todos') return products
    return products.filter((p) => p.category === cat)
  }, [products, cat])

  const byCategory = useMemo(() => {
    const m = new Map<string, ProductRow[]>()
    for (const p of filtered) {
      const k = p.category
      if (!m.has(k)) m.set(k, [])
      m.get(k)!.push(p)
    }
    return m
  }, [filtered])

  return (
    <div className="home">
      <section
        className={
          homeBannerUrl ? 'hero-banner hero-banner--photo' : 'hero-banner'
        }
      >
        {homeBannerUrl ? (
          <>
            <div className="hero-banner-image-wrap">
              <img
                key={bannerCacheKey}
                src={`${homeBannerUrl}${homeBannerUrl.includes('?') ? '&' : '?'}v=${bannerCacheKey}`}
                alt=""
                className="hero-banner-image"
                loading="eager"
              />
            </div>
            {establishment ? (
              <div className="hero-under-brand">
                {establishment.logo_url ? (
                  <img
                    src={establishment.logo_url}
                    alt=""
                    className="hero-under-brand-logo"
                  />
                ) : null}
                <h2 className="hero-under-brand-title">{establishment.name}</h2>
              </div>
            ) : null}
          </>
        ) : (
          <div className="hero-inner">
            {establishment?.logo_url ? (
              <img
                src={establishment.logo_url}
                alt=""
                className="hero-establishment-logo"
              />
            ) : null}
            <h1>
              {establishment?.name?.trim()
                ? establishment.name.trim()
                : 'Cardápio do dia'}
            </h1>
            <p className="hero-sub">
              Pratos do dia, salgados, doces, sobremesas, bebidas e combos — entrega ou
              retirada.
            </p>
          </div>
        )}
      </section>

      <div className="category-strip">
        <button
          type="button"
          className={cat === 'todos' ? 'chip active' : 'chip'}
          onClick={() => setCat('todos')}
        >
          Todos
        </button>
        {MENU_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            className={cat === c.id ? 'chip active' : 'chip'}
            onClick={() => setCat(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="muted center">Carregando cardápio…</p>
      ) : products.length === 0 ? (
        <p className="muted center">
          Nenhum item no cardápio ainda. O admin pode cadastrar no painel.
        </p>
      ) : cat === 'todos' ? (
        MENU_CATEGORIES.map((c) => {
          const list = products.filter((p) => p.category === c.id)
          if (list.length === 0) return null
          const expanded = categoryMoreOpen[c.id] === true
          const hasOverflow = list.length > 4
          const shown =
            !hasOverflow || expanded ? list : list.slice(0, 4)
          const usePreviewGrid = !hasOverflow || !expanded
          return (
            <section key={c.id} className="menu-section" id={`cat-${c.id}`}>
              <h2 className="section-title">{c.label}</h2>
              <div
                className={
                  usePreviewGrid
                    ? 'product-grid product-grid--home product-grid--preview'
                    : 'product-grid product-grid--home'
                }
              >
                {shown.map((p) => (
                  <ProductCard key={p.id} product={p} onAdd={() => addProduct(p)} />
                ))}
              </div>
              {hasOverflow ? (
                <div className="menu-section-more">
                  <button
                    type="button"
                    className="menu-section-more-btn"
                    onClick={() =>
                      setCategoryMoreOpen((prev) => ({
                        ...prev,
                        [c.id]: !expanded,
                      }))
                    }
                  >
                    {expanded ? 'Ver menos' : 'Ver mais'}
                  </button>
                </div>
              ) : null}
            </section>
          )
        })
      ) : (
        <section className="menu-section">
          <h2 className="section-title">{categoryLabel(cat)}</h2>
          {(byCategory.get(cat) ?? []).length === 0 ? (
            <p className="muted center">Nenhum item nesta categoria.</p>
          ) : (
            <div className="product-grid product-grid--home">
              {(byCategory.get(cat) ?? []).map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  onAdd={() => addProduct(p)}
                />
              ))}
            </div>
          )}
        </section>
      )}

      <footer className="site-footer">
        {storeInfo ? (
          <div className="site-footer-inner">
            {storeInfo.addressLine ? (
              <section className="site-footer-block">
                <h3 className="site-footer-title">Endereço</h3>
                <p className="site-footer-text">{storeInfo.addressLine}</p>
              </section>
            ) : null}
            <section className="site-footer-block">
              <h3 className="site-footer-title">Horário de funcionamento</h3>
              <ul className="site-footer-hours">
                {storeInfo.hoursRows.map((row) => (
                  <li key={row.day}>
                    <span className="site-footer-day">{row.day}</span>
                    <span className="site-footer-hour">{row.hours}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        ) : null}
        <p className="site-footer-credit">Criado por Caio Borges</p>
      </footer>

      <footer className="cart-bar">
        <div className="cart-bar-inner">
          <div>
            <strong>{itemCount}</strong>{' '}
            {itemCount === 1 ? 'item' : 'itens'} · R${' '}
            {subtotal.toFixed(2)}
          </div>
          <Link className="btn primary" to="/checkout">
            Ver carrinho
          </Link>
        </div>
      </footer>
    </div>
  )
}

function ProductCard({
  product,
  onAdd,
}: {
  product: ProductRow
  onAdd: () => void
}) {
  return (
    <article className="product-card product-card--compact">
      <div className="product-photo">
        {product.image_url ? (
          <img src={product.image_url} alt="" loading="lazy" />
        ) : (
          <div className="product-placeholder" aria-hidden />
        )}
      </div>
      <div className="product-body">
        <h3>{product.name}</h3>
        {product.description ? (
          <p className="product-desc">{product.description}</p>
        ) : null}
        <div className="product-footer">
          <span className="price">R$ {Number(product.price).toFixed(2)}</span>
          <button type="button" className="btn small" onClick={onAdd}>
            Adicionar
          </button>
        </div>
      </div>
    </article>
  )
}
