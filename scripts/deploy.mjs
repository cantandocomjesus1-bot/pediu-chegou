#!/usr/bin/env node
/**
 * Deploy: build → scp dist/ → supabase functions deploy
 *
 * Ficheiros: .env (VITE_*) e deploy.env (DEPLOY_USER, DEPLOY_HOST, DEPLOY_PATH)
 *
 * Opcional: DEPLOY_SKIP_VPS=1 | DEPLOY_SKIP_SUPABASE=1 | DEPLOY_NO_PURGE=1
 *           DEPLOY_PORT=22
 * Passo 3 (functions deploy): use SUPABASE_PROJECT_REF no .env e, se o CLI não
 * tiver login, SUPABASE_ACCESS_TOKEN (sbp_...) no .env ou na variável de ambiente.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function parseEnvFile(filePath) {
  const abs = join(root, filePath)
  if (!existsSync(abs)) return {}
  const out = {}
  for (const line of readFileSync(abs, 'utf8').split('\n')) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const i = t.indexOf('=')
    if (i === -1) continue
    let val = t.slice(i + 1).trim()
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1)
    }
    out[t.slice(0, i).trim()] = val
  }
  return out
}

function pick(env, key) {
  return (process.env[key] ?? env[key] ?? '').toString().trim()
}

const merged = {
  ...parseEnvFile('deploy.env'),
  ...parseEnvFile('.env'),
}

function fail(msg) {
  console.error(`[deploy] ${msg}`)
  process.exit(1)
}

function publicUrl() {
  const a = pick(merged, 'DEPLOY_PUBLIC_URL')
  if (a) return a.replace(/\/+$/, '')
  const b = pick(merged, 'VITE_PUBLIC_URL')
  if (b) return b.replace(/\/+$/, '')
  const host = pick(merged, 'DEPLOY_HOST')
  if (!host) return ''
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ? `http://${host}` : `https://${host}`
}

function bundleFromIndex(html) {
  const m = html.match(/\/assets\/index-[A-Za-z0-9_-]+\.js/)
  return m ? m[0] : null
}

// --- validação .env app
const envPath = join(root, '.env')
if (!existsSync(envPath)) fail('Crie .env (veja .env.example).')
const appEnv = parseEnvFile('.env')
if (!appEnv.VITE_SUPABASE_URL?.trim() || !appEnv.VITE_SUPABASE_ANON_KEY?.trim()) {
  fail('No .env: VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY são obrigatórios para o build.')
}

const skipVps = pick(merged, 'DEPLOY_SKIP_VPS') === '1' || pick(merged, 'DEPLOY_SKIP_VPS') === 'true'
const skipSb =
  pick(merged, 'DEPLOY_SKIP_SUPABASE') === '1' || pick(merged, 'DEPLOY_SKIP_SUPABASE') === 'true'

// --- 1) build
console.log('[deploy] 1/3 npm run build')
const b = spawnSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit', shell: true })
if (b.status !== 0) process.exit(b.status ?? 1)

const indexHtml = join(root, 'dist', 'index.html')
if (!existsSync(indexHtml)) fail('dist/index.html não encontrado após o build.')

// --- 2) VPS
if (!skipVps) {
  const user = pick(merged, 'DEPLOY_USER')
  const host = pick(merged, 'DEPLOY_HOST')
  const remotePath = pick(merged, 'DEPLOY_PATH')
  const port = pick(merged, 'DEPLOY_PORT') || '22'

  if (!user || !host || !remotePath) {
    fail('Em deploy.env: DEPLOY_USER, DEPLOY_HOST e DEPLOY_PATH (ex.: deploy.env.example).')
  }
  if (!/^[/a-zA-Z0-9._-]+$/.test(remotePath)) {
    fail('DEPLOY_PATH inválido (só letras, números, /, _, -, .).')
  }

  const ssh = ['ssh', '-o', 'StrictHostKeyChecking=accept-new']
  if (port !== '22') ssh.push('-p', port)

  const noPurge =
    pick(merged, 'DEPLOY_NO_PURGE') === '1' || pick(merged, 'DEPLOY_NO_PURGE') === 'true'
  if (!noPurge) {
    console.log(`[deploy] 2/3 limpar remoto ${remotePath}`)
    const p = spawnSync(ssh[0], [...ssh.slice(1), `${user}@${host}`, `rm -rf ${remotePath}/*`], {
      stdio: 'inherit',
      shell: true,
    })
    if (p.status !== 0) {
      fail('SSH (limpeza) falhou.')
    }
  }

  console.log(`[deploy] 2/3 scp dist/ → ${user}@${host}:${remotePath}`)
  const scp = ['scp', '-r', '-o', 'StrictHostKeyChecking=accept-new']
  if (port !== '22') scp.push('-P', port)
  scp.push('dist/.', `${user}@${host}:${remotePath}`)
  const u = spawnSync(scp[0], scp.slice(1), { cwd: root, stdio: 'inherit', shell: true })
  if (u.status !== 0) fail('scp falhou.')

  const localHtml = readFileSync(indexHtml, 'utf8')
  const localB = bundleFromIndex(localHtml)
  if (localB) console.log(`[deploy] bundle local: ${localB}`)
  const probe = spawnSync(
    ssh[0],
    [...ssh.slice(1), `${user}@${host}`, `grep -oE '/assets/index-[A-Za-z0-9_-]+\\.js' ${remotePath}/index.html | head -1`],
    { encoding: 'utf8', shell: true },
  )
  const remoteB = (probe.stdout || '').trim()
  if (remoteB) {
    console.log(`[deploy] bundle remoto: ${remoteB}`)
    if (localB && remoteB !== localB) {
      fail(
        'index.html no servidor ≠ build local. Confirme DocumentRoot HTTPS = DEPLOY_PATH.',
      )
    }
    if (localB === remoteB) console.log('[deploy] OK — mesmo JS local e remoto.')
  } else {
    console.error('[deploy] aviso: não confirmei o bundle no servidor (ssh/grep).')
  }

  spawnSync(ssh[0], [...ssh.slice(1), `${user}@${host}`, `chown -R www-data:www-data ${remotePath}`], {
    stdio: 'inherit',
    shell: true,
  })
} else {
  console.log('[deploy] 2/3 VPS ignorado (DEPLOY_SKIP_VPS=1)')
}

// --- 3) Supabase
if (!skipSb) {
  const projectRef = pick(merged, 'SUPABASE_PROJECT_REF')
  const tokenFromFile = pick(merged, 'SUPABASE_ACCESS_TOKEN')
  const deployEnv = {
    ...process.env,
    ...(tokenFromFile ? { SUPABASE_ACCESS_TOKEN: tokenFromFile } : {}),
  }

  const args = [
    '--yes',
    'supabase@latest',
    'functions',
    'deploy',
    'forward-n8n-webhook',
  ]
  if (projectRef) {
    args.push('--project-ref', projectRef)
  }

  console.log('[deploy] 3/3 supabase functions deploy forward-n8n-webhook')
  if (!projectRef) {
    console.warn(
      '[deploy] aviso: SUPABASE_PROJECT_REF ausente no .env — deploy da função pode falhar sem projeto ligado.',
    )
  }
  const s = spawnSync('npx', args, {
    cwd: root,
    stdio: 'inherit',
    shell: true,
    env: deployEnv,
  })
  if (s.status !== 0) process.exit(s.status ?? 1)
} else {
  console.log('[deploy] 3/3 Supabase ignorado (DEPLOY_SKIP_SUPABASE=1)')
}

console.log('[deploy] feito.')
const u = publicUrl()
if (u) {
  console.log('')
  console.log(`  Site: ${u}`)
  console.log('')
} else {
  console.log('  (Defina VITE_PUBLIC_URL no .env para mostrar o URL aqui.)')
}

process.exit(0)
