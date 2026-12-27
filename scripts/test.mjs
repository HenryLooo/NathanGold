// On Windows, starting from "c:\" instead of "C:\" makes Vitest load itself twice and fail.
// Use the real path casing before starting it.
import { realpathSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const cwd = realpathSync.native(process.cwd())
const r = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', ...process.argv.slice(2)], { cwd, stdio: 'inherit' })
process.exit(r.status ?? 1)
