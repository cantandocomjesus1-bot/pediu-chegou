import { supabase } from './supabase'

type FnJson = { ok?: boolean; error?: string; body?: string }

/**
 * Chama a Edge Function `forward-n8n-webhook` via fetch direto (não `functions.invoke`).
 * O invoke do SDK falhava com "Failed to send a request to the Edge Function" em alguns
 * browsers/rede; o POST explícito ao URL do projeto é o mesmo pedido, mas mais estável.
 */
export async function sendN8nWebhook(
  _settingsUrl: string | null | undefined,
  payload: Record<string, unknown>,
): Promise<{ ok: boolean; error?: string }> {
  const base = import.meta.env.VITE_SUPABASE_URL?.trim().replace(/\/+$/, '') ?? ''
  const anon = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''

  if (!base || !anon) {
    return {
      ok: false,
      error:
        'Faltam VITE_SUPABASE_URL ou VITE_SUPABASE_ANON_KEY no .env usado no `npm run build`. Rebuild necessário.',
    }
  }

  const fnUrl = `${base}/functions/v1/forward-n8n-webhook`
  try {
    // valida URL
    void new URL(fnUrl)
  } catch {
    return { ok: false, error: 'VITE_SUPABASE_URL inválido no .env.' }
  }

  const {
    data: { session },
  } = await supabase.auth.getSession()
  const bearer = session?.access_token ?? anon

  try {
    const res = await fetch(fnUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anon,
        Authorization: `Bearer ${bearer}`,
      },
      body: JSON.stringify(payload),
    })

    const text = await res.text()
    let data: FnJson = {}
    try {
      data = text ? (JSON.parse(text) as FnJson) : {}
    } catch {
      return {
        ok: false,
        error: `Resposta não-JSON (HTTP ${res.status}): ${text.slice(0, 160)}`,
      }
    }

    if (res.ok && data.ok === true) return { ok: true }

    const detail =
      data.error ??
      (typeof data.body === 'string' ? data.body.slice(0, 120) : undefined) ??
      `HTTP ${res.status}`
    return { ok: false, error: detail }
  } catch (e) {
    const host = (() => {
      try {
        return new URL(base).hostname
      } catch {
        return 'supabase'
      }
    })()
    const msg =
      e instanceof TypeError
        ? `${e.message} — Verifique rede, URL do projeto no .env, firewall ou extensões que bloqueiem ${host}.`
        : e instanceof Error
          ? e.message
          : String(e)
    return { ok: false, error: msg }
  }
}
