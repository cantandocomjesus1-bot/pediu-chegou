import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1'

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

  if (!supabaseUrl || !anonKey || !serviceKey) {
    return new Response(JSON.stringify({ error: 'Missing Supabase env' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  let payload: Record<string, unknown>
  try {
    payload = (await req.json()) as Record<string, unknown>
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const authHeader = req.headers.get('Authorization')
  let allowed = false

  if (authHeader?.startsWith('Bearer ')) {
    const supabaseUser = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const {
      data: { user },
    } = await supabaseUser.auth.getUser()
    if (user) allowed = true
  }

  if (!allowed && payload.event === 'order_created') {
    const orderNumber = payload.order_number
    const establishmentId = payload.establishment_id
    if (typeof orderNumber === 'string' && orderNumber.trim() !== '') {
      const admin = createClient(supabaseUrl, serviceKey)
      let query = admin
        .from('orders')
        .select('id, establishment_id')
        .eq('order_number', orderNumber.trim())
      if (typeof establishmentId === 'string' && establishmentId.trim() !== '') {
        query = query.eq('establishment_id', establishmentId.trim())
      }
      const { data: order } = await query.maybeSingle()
      if (order) allowed = true
    }
  }

  if (!allowed) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const admin = createClient(supabaseUrl, serviceKey)
  const establishmentId =
    typeof payload.establishment_id === 'string' ? payload.establishment_id.trim() : ''
  let settingsQuery = admin.from('store_settings').select('n8n_webhook_url')
  if (establishmentId) settingsQuery = settingsQuery.eq('establishment_id', establishmentId)
  const { data: row, error: rowErr } = await settingsQuery.maybeSingle()

  if (rowErr) {
    return new Response(JSON.stringify({ error: rowErr.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const n8nUrl = row?.n8n_webhook_url?.trim()
  if (!n8nUrl) {
    return new Response(JSON.stringify({ error: 'n8n_webhook_url not configured' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const res = await fetch(n8nUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

  const text = await res.text()

  if (!res.ok) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: `n8n HTTP ${res.status}`,
        body: text.slice(0, 500),
      }),
      {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    )
  }

  return new Response(
    JSON.stringify({ ok: true, n8nStatus: res.status }),
    {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    },
  )
})
