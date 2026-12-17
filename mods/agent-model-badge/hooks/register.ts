import { atom, read, update, type EngineInterface, type Register } from 'claude-code'
import type { BadgeTier } from '../types'

const tiers = atom({ plugin: 'agent-model-badge', key: 'tiers' } as const, {})
const aliases = new Map<string, BadgeTier>([
  ['fable', 'F'], ['opus', 'O'], ['sonnet', 'S'], ['haiku', 'H'],
])
const levels = new Map([
  ['low', 'l'], ['medium', 'm'], ['high', 'h'], ['xhigh', 'x'], ['max', 'M'],
])

async function savedTier($: EngineInterface, id: string): Promise<BadgeTier | undefined> {
  const values = await read($, tiers).catch(() => undefined)
  const value = values?.[id]
  if (value === 'I' || value === 'O' || value === 'F' || value === 'H' || value === 'S') return value
}

export const register: Register = on => {
  on('agent.spawn', async ($, e, next) => {
    let tier = aliases.get(e.model ?? '')
    if (e.fork || e.model === 'inherit') {
      // parentModel is a resolved ID, not evidence of the original alias.
      const parent = e.parentAgentId
      tier = (parent && await savedTier($, parent)) || 'I'
    }
    const result = await next(e)
    const id = result.agentId
    if (id && tier) {
      const letter = tier
      // Losing a badge must not turn an already-started agent into a failure.
      await update($, tiers, current => ({ ...current, [id]: letter })).catch(() => {})
    }
    return result
  }).catch((_, e, next) => next(e))

  on('ui.render', { component: 'AgentRow' }, async ($, e, next) => {
    const row = e.props
    if (e.surface !== 'terminal' || row.isHidden || row.body !== undefined ||
        !row.label.trim() || (row.columns !== undefined && row.columns < 7)) return next(e)

    const model = (await savedTier($, row.id)) ?? '-'
    const effort = row.lastRequest?.effort ?? row.effort
    const level = typeof effort === 'string' ? levels.get(effort) : undefined
    if (model === '-' && !level) return next(e)

    const prefix = `[${model}·${level ?? '-'}] `
    if (row.label.startsWith(prefix)) return next(e)
    return next({ ...e, props: { ...row, label: prefix + row.label } })
  })
}
