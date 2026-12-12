// Verity automated audit script.
// Runs four checks one after another, continuing even if one fails, and writes
// every result plus a summary into the .audit/ folder. No extra dependencies.
//
// Usage: node scripts/audit.mjs   (from the repo root)
//
// Checks:
//   1. tsc --noEmit          -> .audit/tsc.txt
//   2. eslint . -f json      -> .audit/eslint.json
//   3. vitest run --reporter=json -> .audit/tests.json
//   4. npm run build:all     -> .audit/build.txt
//
// Also writes .audit/summary.json with the exit code of each check.

import { execSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.cwd()
const AUDIT_DIR = join(ROOT, '.audit')

mkdirSync(AUDIT_DIR, { recursive: true })

/**
 * Run a shell command, never throw. Captures stdout + stderr and the exit code.
 */
function run(command, cwd = ROOT) {
  try {
    const result = execSync(command, {
      cwd,
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
      shell: true,
    })
    return { exitCode: 0, output: result.stdout ?? '' }
  } catch (err) {
    const stdout = err.stdout != null ? err.stdout : ''
    const stderr = err.stderr != null ? err.stderr : ''
    return {
      exitCode: typeof err.status === 'number' ? err.status : 1,
      output: stdout + stderr,
    }
  }
}

function write(fileName, text) {
  writeFileSync(join(AUDIT_DIR, fileName), text, 'utf8')
}

const checks = {}

// ─────────────────────────────────────────────────────────────────────────────
// 1. tsc --noEmit  (root has no tsconfig, so type-check each package that has one)
// ─────────────────────────────────────────────────────────────────────────────
let tscOutput = ''
let tscExitCode = 0
for (const dir of ['client', 'server']) {
  const result = run('npx tsc --noEmit', join(ROOT, dir))
  tscOutput += `=== tsc --noEmit in ${dir} (exit ${result.exitCode}) ===\n${result.output}\n\n`
  if (result.exitCode !== 0 && tscExitCode === 0) tscExitCode = result.exitCode
}
write('tsc.txt', tscOutput)
checks.tsc = {
  exitCode: tscExitCode,
  command: 'tsc --noEmit (client + server)',
  outputFile: '.audit/tsc.txt',
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. eslint . -f json
// ─────────────────────────────────────────────────────────────────────────────
const eslintResult = run('npx eslint . -f json')
write('eslint.json', eslintResult.output)
checks.eslint = {
  exitCode: eslintResult.exitCode,
  command: 'eslint . -f json',
  outputFile: '.audit/eslint.json',
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. vitest run (json reporter) — run from root so vite/vitest resolve here.
//    Default test include picks up tests under client/ (node_modules excluded).
//    When stdout is piped, vitest writes the JSON report to a file instead of
//    stdout, so we read that file when stdout does not look like JSON.
// ─────────────────────────────────────────────────────────────────────────────
const vitestResult = run('npx vitest run --reporter=json')
let vitestOutput = vitestResult.output.trim()
const jsonReport = join(ROOT, '.vitest', 'json', 'output.json')
if (!/^\s*\{/.test(vitestOutput) && existsSync(jsonReport)) {
  vitestOutput = readFileSync(jsonReport, 'utf8')
  try {
    // .vitest/json is a transient vitest artifact; remove it after capturing
    require('node:fs').unlinkSync(jsonReport)
  } catch {
    // ignore
  }
}
write('tests.json', vitestOutput)
checks.vitest = {
  exitCode: vitestResult.exitCode,
  command: 'vitest run --reporter=json',
  outputFile: '.audit/tests.json',
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. the project's build (npm run build:all: rust-core + server + client)
// ─────────────────────────────────────────────────────────────────────────────
const buildResult = run('npm run build:all')
write('build.txt', buildResult.output)
checks.build = {
  exitCode: buildResult.exitCode,
  command: 'npm run build:all',
  outputFile: '.audit/build.txt',
}

// ─────────────────────────────────────────────────────────────────────────────
// Summary
// ─────────────────────────────────────────────────────────────────────────────
const exitCodes = Object.values(checks).map((c) => c.exitCode)
const summary = {
  auditedAt: new Date().toISOString(),
  checks,
  overallExitCode: exitCodes.length > 0 ? Math.max(...exitCodes) : 0,
}

write('summary.json', JSON.stringify(summary, null, 2))

console.log(`Audit complete. Overall exit code: ${summary.overallExitCode}`)
for (const [name, check] of Object.entries(checks)) {
  console.log(`  ${name}: exit ${check.exitCode} -> ${check.outputFile}`)
}
