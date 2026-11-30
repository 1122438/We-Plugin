/**
 * 本地性能基线（非 CI 门槛）。
 * 运行：node tools/bench.mjs
 */
import { performance } from 'node:perf_hooks'
import { normalizeState, renderFullCard, DEFAULT_ROLES } from '../src/store.js'

const roles = Array.from({ length: 50 }, (_, index) => {
  const base = DEFAULT_ROLES[index % DEFAULT_ROLES.length]
  return {
    ...base,
    id: `bench-${index}`,
    name: `${base.name}-${index}`,
  }
})
const iterations = 200
const state = normalizeState({ enabled: true, roles, sessions: {} })

const t0 = performance.now()
for (let i = 0; i < iterations; i += 1) normalizeState(state)
const t1 = performance.now()

const rendered = []
const t2 = performance.now()
for (let i = 0; i < iterations; i += 1) {
  for (const role of state.roles) rendered.push(renderFullCard(role))
}
const t3 = performance.now()

const totalChars = rendered.reduce((sum, text) => sum + text.length, 0)
console.log(JSON.stringify({
  roles: state.roles.length,
  iterations,
  normalizeTotalMs: +(t1 - t0).toFixed(2),
  renderTotalMs: +(t3 - t2).toFixed(2),
  renderPerCardMs: +((t3 - t2) / (iterations * state.roles.length)).toFixed(4),
  renderedChars: totalChars,
}, null, 2))
