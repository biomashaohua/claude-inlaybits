import { atom, read, update, type EngineInterface, type Register } from 'claude-code'
import type { BadgeTier } from '../types'

const tiers = atom({ plugin: 'agent-model-badge', key: 'tiers' } as const, {})
const aliases = new Map<string, BadgeTier>([
  ['fable', 'F'], ['opus', 'O'], ['sonnet', 'S'], ['haiku', 'H'],
])
const levels = new Map([
  ['low', 'l'], ['medium', 'm'], ['high', 'h'], ['xhigh', 'x'], ['max', 'M'],
])

type TierMap = ReadonlyMap<string, BadgeTier>
type TierCache = { pending?: Promise<TierMap> }

function configuredTiers($: EngineInterface, cache: TierCache): Promise<TierMap> {
  return cache.pending ??= loadTiers($)
}

async function loadTiers($: EngineInterface): Promise<TierMap> {
  // The host requires literal environment names. First match wins for shared IDs.
  const defaults = [
    ['F', $.env.get('ANTHROPIC_DEFAULT_FABLE_MODEL')],
    ['O', $.env.get('ANTHROPIC_DEFAULT_OPUS_MODEL')],
    ['S', $.env.get('ANTHROPIC_DEFAULT_SONNET_MODEL')],
    ['H', $.env.get('ANTHROPIC_DEFAULT_HAIKU_MODEL')],
  ] as const
  const entries = await Promise.all(defaults.map(async ([tier, readId]) =>
    [tier, await readId.catch(() => undefined)] as const))
  const ids = new Map<string, BadgeTier>()
  for (const [tier, id] of entries) {
    if (id && !ids.has(id)) ids.set(id, tier)
  }
  return ids
}

function resolveTier(ids: TierMap, model?: string) {
  if (!model) return undefined
  const configured = ids.get(model)
  if (configured) return configured
  // Match only native IDs, not provider names containing a family name.
  const native = /^claude-(?:\d+(?:-\d+)*-)?(fable|opus|sonnet|haiku)(?:-\d+)*(?:-latest)?$/.exec(model)
  return aliases.get(native?.[1] ?? model)
}

async function savedTier($: EngineInterface, id: string): Promise<BadgeTier | undefined> {
  const values = await read($, tiers).catch(() => undefined)
  const value = values?.[id]
  if (value === 'I' || value === 'O' || value === 'F' || value === 'H' || value === 'S') return value
}

export const register: Register = on => {
  // Resolve once per plugin load, not on every terminal redraw.
  const cache: TierCache = {}

  on('agent.spawn', async ($, e, next) => {
    const result = await next(e)
    const id = result.agentId
    if (!id) return result
    const ids = await configuredTiers($, cache)
    const parent = e.parentAgentId
    const tier = resolveTier(ids, result.model) ?? (e.fork || e.model === 'inherit'
      ? resolveTier(ids, e.parentModel) ?? (parent ? await savedTier($, parent) : undefined) ?? 'I'
      : resolveTier(ids, e.model))
    if (tier) {
      // Losing a badge must not turn an already-started agent into a failure.
      await update($, tiers, current => ({ ...current, [id]: tier })).catch(() => {})
    }
    return result
  }).catch((_, e, next) => next(e))

  on('ui.render', { component: 'AgentRow' }, async ($, e, next) => {
    const row = e.props
    if (e.surface !== 'terminal' || row.isHidden || row.body !== undefined ||
        !row.label.trim() || (row.columns !== undefined && row.columns < 7)) return next(e)

    const ids = await configuredTiers($, cache)
    const model = resolveTier(ids, row.lastRequest?.model) ?? resolveTier(ids, row.model)
      ?? await savedTier($, row.id) ?? '-'
    const effort = row.lastRequest?.effort ?? row.effort
    const level = typeof effort === 'string' ? levels.get(effort) : undefined
    if (model === '-' && !level) return next(e)

    const prefix = `[${model}·${level ?? '-'}] `
    if (row.label.startsWith(prefix)) return next(e)
    return next({ ...e, props: { ...row, label: prefix + row.label } })
  })
}
