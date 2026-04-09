import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { isPlatformHostname } from '../lib/platformConfig'
import { supabase, type EstablishmentRow } from '../lib/supabase'
import { getEffectiveTenantSlug } from '../lib/tenant'

type TenantContextValue = {
  slug: string | null
  establishment: EstablishmentRow | null
  loading: boolean
  notFound: boolean
}

const TenantContext = createContext<TenantContextValue | null>(null)

export function TenantProvider({ children }: { children: ReactNode }) {
  const hostname = typeof window !== 'undefined' ? window.location.hostname : ''
  const slugFromConfig = getEffectiveTenantSlug(hostname)

  const [loading, setLoading] = useState(true)
  const [establishment, setEstablishment] = useState<EstablishmentRow | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [slug, setSlug] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function loadBySlug(s: string) {
      setLoading(true)
      const { data, error } = await supabase
        .from('establishments')
        .select('*')
        .eq('slug', s)
        .eq('status', 'active')
        .maybeSingle()
      if (cancelled) return
      if (error || !data) {
        setEstablishment(null)
        setSlug(null)
        setNotFound(true)
        setLoading(false)
        return
      }
      setEstablishment(data as EstablishmentRow)
      setSlug(s)
      setNotFound(false)
      setLoading(false)
    }

    async function run() {
      if (slugFromConfig) {
        await loadBySlug(slugFromConfig)
        return
      }

      if (isPlatformHostname(hostname)) {
        setLoading(true)
        const { data: list, error } = await supabase
          .from('establishments')
          .select('*')
          .eq('status', 'active')
          .order('created_at', { ascending: true })
          .limit(2)
        if (cancelled) return
        if (error) {
          setEstablishment(null)
          setSlug(null)
          setNotFound(true)
          setLoading(false)
          return
        }
        if (!list || list.length === 0) {
          setEstablishment(null)
          setSlug(null)
          setNotFound(false)
          setLoading(false)
          return
        }
        if (list.length === 1) {
          const row = list[0] as EstablishmentRow
          setEstablishment(row)
          setSlug(row.slug)
          setNotFound(false)
          setLoading(false)
          return
        }
        setEstablishment(null)
        setSlug(null)
        setNotFound(false)
        setLoading(false)
        return
      }

      setEstablishment(null)
      setSlug(null)
      setNotFound(false)
      setLoading(false)
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [slugFromConfig, hostname])

  const value = useMemo(
    () => ({ slug, establishment, loading, notFound }),
    [slug, establishment, loading, notFound],
  )

  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>
}

export function useTenant() {
  const ctx = useContext(TenantContext)
  if (!ctx) throw new Error('useTenant must be used within TenantProvider')
  return ctx
}
