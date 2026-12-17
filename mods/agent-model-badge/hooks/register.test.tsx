import { expect, test } from 'claude-code/testing'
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
  await spawn($, 'missing', undefined, { parentAgentId: 'opus' })
  await spawn($, 'custom', 'proxy-opus')
  await spawn($, 'denied', 'opus')
  for (const [id, expected] of Object.entries({
    opus: 'O', sonnet: 'S', haiku: 'H', fable: 'F', child: 'O', grandchild: 'O',
    rootFork: 'I', missing: '-', custom: '-', denied: '-',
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
