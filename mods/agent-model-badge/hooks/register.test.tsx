import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { AgentSpawnInput, On, RenderPropsOf } from 'claude-code'

function spawn($: Engine, id: string, model?: string, extra: Partial<AgentSpawnInput> = {}) {
  return $.agent.spawn({
    tool_use_id: `call-${id}`, prompt: 'Read', description: id, subagentType: 'Explore',
    provider: { plugin: 'engine', tier: 'core' }, parentModel: 'mapped',
    background: true, fork: false, model, ...extra,
  })
}

type Row = RenderPropsOf['AgentRow']
function row(id: string, extra: Partial<Row> = {}): Row {
  return {
    id, type: 'Explore', kind: 'local_agent', status: 'running', taskStatus: 'running',
    description: id, label: 'Reading', cwd: '/', startTime: 0, tokenCount: 0, tokenSamples: [],
    hasRow: true, rowIds: [id], isHidden: false, ...extra,
  }
}

async function render($: Engine, props: Row) {
  const ui = await $.ui.mount({
    plugin: 'agent-model-badge', component: 'AgentRow', surface: 'terminal', requestId: props.id, props,
  })
  await ui.unmount()
}

function observe(on: On) {
  let label = ''
  on('ui.render', { component: 'AgentRow' }, ($, e) => {
    label = e.props.label
    const { Text } = $.ui.resolve(e)
    return <Text>{label}</Text>
  })
  return () => label
}

test('a mounted row reacts when its spawn finishes after another agent', async ($, on) => {
  const label = observe(on)
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  on('agent.spawn', async (_, e) => {
    if (e.description === 'slow') await gate
    return { agentId: e.description, model: 'mapped' }
  })
  const slow = spawn($, 'slow', 'opus')
  await spawn($, 'fast', 'sonnet')
  const ui = await $.ui.mount({
    plugin: 'agent-model-badge', component: 'AgentRow', surface: 'terminal', requestId: 'slow',
    props: row('slow', { effort: 'xhigh' }),
  })
  expect(label()).toBe('[-·x] Reading')
  release()
  await slow
  expect((await ui.find({ type: 'Text' }))?.text).toBe('[O·x] Reading')
  await ui.unmount()
  await render($, row('fast'))
  expect(label()).toBe('[S·-] Reading')
})

test('reads a compatible state snapshot without duplicating a badge', async ($, on) => {
  const label = observe(on)
  on('state.get', () => ({ value: { value: { saved: 'F' }, version: 1 } }))
  await render($, row('saved'))
  expect(label()).toBe('[F·-] Reading')
  await render($, row('saved', { label: label() }))
  expect(label()).toBe('[F·-] Reading')
})

test('tracks aliases by ID and resolves nested forks without reversing provider IDs', async ($, on) => {
  on('agent.spawn', (_, e) => e.description === 'denied'
    ? { deny: 'blocked' } : { agentId: e.description, model: 'mapped' })
  const label = observe(on)
  await Promise.all(['opus', 'sonnet', 'haiku', 'fable'].map(alias => spawn($, alias, alias)))
  await spawn($, 'child', 'haiku', { fork: true, parentAgentId: 'opus' })
  await spawn($, 'grandchild', 'inherit', { parentAgentId: 'child' })
  await spawn($, 'rootFork', undefined, { fork: true })
  await spawn($, 'inherited', 'inherit')
  await spawn($, 'missing', undefined, { parentAgentId: 'opus' })
  await spawn($, 'custom', 'proxy-opus')
  await spawn($, 'denied', 'opus')
  for (const [id, expected] of Object.entries({
    opus: 'O', sonnet: 'S', haiku: 'H', fable: 'F', child: 'O', grandchild: 'O',
    rootFork: 'I', inherited: 'I', missing: '-', custom: '-', denied: '-',
  })) {
    await render($, row(id, { effort: 'low' }))
    expect(label()).toBe(`[${expected}·l] Reading`)
  }
})

test('refreshes effort and summaries and leaves unavailable rows alone', async ($, on) => {
  const label = observe(on)
  on('agent.spawn', () => ({ agentId: 'a', model: 'mapped' }))
  await render($, row('a'))
  expect(label()).toBe('Reading')
  await spawn($, 'a', 'opus')
  const request = { at: 1, model: 'mapped' }
  const cases: [Partial<Row>, string][] = [
    [{}, '[O·-] Reading'], [{ effort: 50 }, '[O·-] Reading'],
    [{ effort: 'medium' }, '[O·m] Reading'], [{ effort: 'max' }, '[O·M] Reading'],
    [{ effort: 'xhigh', lastRequest: request }, '[O·x] Reading'],
    [{ label: 'Testing', effort: 'xhigh', lastRequest: { ...request, effort: 'high' } }, '[O·h] Testing'],
    [{ columns: 6 }, 'Reading'], [{ isHidden: true }, 'Reading'],
    [{ body: 'Custom' }, 'Reading'], [{ label: '' }, ''],
  ]
  for (const [props, expected] of cases) {
    await render($, row('a', props))
    expect(label()).toBe(expected)
  }
})

test('ignores malformed cached letters and prototype keys', async ($, on) => {
  const label = observe(on)
  on('state.get', () => ({ value: { value: { stale: 'custom-model' }, version: 1 } }))
  for (const id of ['stale', 'constructor']) {
    await render($, row(id))
    expect(label()).toBe('Reading')
  }
})

test('resolves concurrent defaults without a tool model override', async ($, on) => {
  mock.env(on, {
    ANTHROPIC_DEFAULT_FABLE_MODEL: 'gateway/alpha',
    ANTHROPIC_DEFAULT_OPUS_MODEL: 'gateway/beta',
    ANTHROPIC_DEFAULT_SONNET_MODEL: 'gateway/gamma',
    ANTHROPIC_DEFAULT_HAIKU_MODEL: 'gateway/delta',
  })
  const label = observe(on)
  on('agent.spawn', (_, e) => ({ agentId: e.description, model: `gateway/${e.description}` }))
  await Promise.all(['alpha', 'beta', 'gamma', 'delta'].map(id => spawn($, id, undefined, {
    subagentType: id === 'beta' ? 'pr-review-toolkit:code-reviewer' : 'general-purpose',
  })))
  for (const [id, tier] of Object.entries({ alpha: 'F', beta: 'O', gamma: 'S', delta: 'H' })) {
    await render($, row(id, { effort: 'medium' }))
    expect(label()).toBe(`[${tier}·m] Reading`)
  }
})

test('tracks request and row changes ahead of the launch model and alias', async ($, on) => {
  mock.env(on, { ANTHROPIC_DEFAULT_SONNET_MODEL: 'provider/custom' })
  const label = observe(on)
  on('agent.spawn', () => ({ agentId: 'a', model: 'claude-opus-5-5' }))
  await spawn($, 'a', 'haiku')
  await render($, row('a'))
  expect(label()).toBe('[O·-] Reading')
  await render($, row('a', { model: 'provider/custom' }))
  expect(label()).toBe('[S·-] Reading')
  await render($, row('a', { model: 'provider/custom', lastRequest: {
    at: 1, model: 'claude-fable-5-2', effort: 'high',
  } }))
  expect(label()).toBe('[F·h] Reading')
})

test('shared IDs use the highest configured tier even with a lower requested alias', async ($, on) => {
  mock.env(on, { ANTHROPIC_DEFAULT_OPUS_MODEL: 'same', ANTHROPIC_DEFAULT_HAIKU_MODEL: 'same' })
  const label = observe(on)
  on('agent.spawn', (_, e) => ({ agentId: e.description, model: 'same' }))
  await spawn($, 'explicit', 'haiku')
  await render($, row('explicit', { model: 'same' }))
  expect(label()).toBe('[O·-] Reading')
  await spawn($, 'implicit')
  await render($, row('implicit'))
  expect(label()).toBe('[O·-] Reading')
})

test('a request shared by all four tiers displays Fable', async ($, on) => {
  mock.env(on, {
    ANTHROPIC_DEFAULT_FABLE_MODEL: 'shared', ANTHROPIC_DEFAULT_OPUS_MODEL: 'shared',
    ANTHROPIC_DEFAULT_SONNET_MODEL: 'shared', ANTHROPIC_DEFAULT_HAIKU_MODEL: 'shared',
  })
  const label = observe(on)
  await render($, row('review', { lastRequest: { at: 1, model: 'shared', effort: 'medium' } }))
  expect(label()).toBe('[F·m] Reading')
})

test('distinguishes saved inheritance from unknown IDs', async ($, on) => {
  const label = observe(on)
  on('state.get', () => ({ value: { value: { inherited: 'I' }, version: 1 } }))
  await render($, row('inherited', { effort: 'medium' }))
  expect(label()).toBe('[I·m] Reading')
  await render($, row('inherited', { model: 'claude-opus-5-5', effort: 'medium' }))
  expect(label()).toBe('[O·m] Reading')
  for (const model of ['proxy/claude-opus-5-5', 'claude-opus-custom']) {
    await render($, row('unknown', { model, effort: 'medium' }))
    expect(label()).toBe('[-·m] Reading')
  }
  await render($, row('native', { model: 'claude-3-5-sonnet-20241022' }))
  expect(label()).toBe('[S·-] Reading')
})

test('a fork can inherit a mapped main model without a saved parent', async ($, on) => {
  mock.env(on, { ANTHROPIC_DEFAULT_FABLE_MODEL: 'gateway/main' })
  const label = observe(on)
  on('agent.spawn', (_, e) => ({ agentId: e.description, model: 'unavailable' }))
  await spawn($, 'fork', undefined, { fork: true, parentModel: 'gateway/main' })
  await render($, row('fork'))
  expect(label()).toBe('[F·-] Reading')
})

test('one unavailable default does not hide other mappings or disrupt spawn', async ($, on) => {
  mock.env(on, { ANTHROPIC_DEFAULT_OPUS_MODEL: 'gateway/blue' })
  on('agent.spawn', (_, e) => ({ agentId: e.description, model: 'unmapped' }))
  const label = observe(on)
  await spawn($, 'a', 'sonnet')
  await render($, row('a'))
  expect(label()).toBe('[S·-] Reading')
  await render($, row('a', { model: 'claude-haiku-4-5' }))
  expect(label()).toBe('[H·-] Reading')
  await render($, row('a', { model: 'gateway/blue' }))
  expect(label()).toBe('[O·-] Reading')
})

test('unknown request models fall back to the row then launch tier, retaining effort', async ($, on) => {
  const label = observe(on)
  on('agent.spawn', () => ({ agentId: 'a', model: 'claude-opus-5-5' }))
  await spawn($, 'a')
  const lastRequest = { at: 1, model: 'unknown', effort: 'high' } as const
  await render($, row('a', { model: 'claude-sonnet-4-5', lastRequest }))
  expect(label()).toBe('[S·h] Reading')
  await render($, row('a', { model: 'unknown', lastRequest }))
  expect(label()).toBe('[O·h] Reading')
})

test('an exact configured tier takes priority over native model spelling', async ($, on) => {
  mock.env(on, { ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-opus-5-5' })
  const label = observe(on)
  await render($, row('a', { model: 'claude-opus-5-5' }))
  expect(label()).toBe('[S·-] Reading')
})
