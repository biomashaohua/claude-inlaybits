export type BadgeTier = 'F' | 'O' | 'S' | 'H' | 'I'

declare module 'claude-code' {
  interface PluginState {
    'agent-model-badge': { tiers: Record<string, BadgeTier> }
  }
}
