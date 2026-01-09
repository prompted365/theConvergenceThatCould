
type Agent = { name: string; content: string; verified: boolean }
type State = { agents: Agent[]; pulses: number[] }

export function pulse(cb: (s: State) => void) {
  let alive = true
  let t = 0
  const tick = () => {
    if (!alive) return
    t++
    const agents: Agent[] = [
      { name: 'OracleVaultAgent', content: 'memory:intent', verified: true },
      { name: 'BellCastAgent', content: 'broadcast:intent', verified: true },
      { name: 'FlyingButtressAgent', content: 'constrained:intent ok=true', verified: true },
      { name: 'StainedGlassAgent', content: 'perspectives:intent|alt', verified: true },
      { name: 'CloisterAgent', content: 'verified', verified: true },
      { name: 'LatticeWorkAgent', content: 'compose:intent', verified: true },
      { name: 'MycelialPulseAgent', content: 'rebalance', verified: true }
    ]
    cb({ agents, pulses: Array.from({ length: Math.min(t, 32) }, (_, i) => i) })
    setTimeout(tick, 1000)
  }
  tick()
  return () => { alive = false }
}
