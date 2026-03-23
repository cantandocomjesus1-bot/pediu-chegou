#!/usr/bin/env node
/**
 * Primeira vez: supabase link --project-ref (SUPABASE_PROJECT_REF no .env)
 */
import { readFileSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

function parseEnv(path) {
  if (!existsSync(path)) return {}
  const out = {}
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const i = t.indexOf('=')
    if (i === -1) continue
    let v = t.slice(i + 1).trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
      v = v.slice(1, -1)
    out[t.slice(0, i).trim()] = v
  }
  return out
}

const env = parseEnv('.env')
const ref = (process.env.SUPABASE_PROJECT_REF || env.SUPABASE_PROJECT_REF || '').trim()

if (!ref) {
  console.error('Defina SUPABASE_PROJECT_REF no .env (Supabase → Settings → General → Reference ID).')
  process.exit(1)
}

if (!existsSync('supabase/functions/forward-n8n-webhook/index.ts')) {
  console.error('supabase/functions/forward-n8n-webhook não encontrada.')
  process.exit(1)
}

const r = spawnSync('npx', ['--yes', 'supabase@latest', 'link', '--project-ref', ref], {
  stdio: 'inherit',
  shell: true,
})
process.exit(r.status === null ? 1 : r.status)
