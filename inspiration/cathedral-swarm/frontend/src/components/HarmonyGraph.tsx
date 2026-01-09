
type Props = { swarmState: any }
export function HarmonyGraph({ swarmState }: Props) {
  const agents = swarmState.agents ?? []
  return (
    <div className="rounded-2xl bg-neutral-900 p-4 shadow">
      <h2 className="text-lg font-semibold mb-2">Harmonic Swarm View</h2>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {agents.map((a: any, i: number) => (
          <div key={i} className="rounded-xl p-3 bg-neutral-800">
            <div className="text-sm opacity-70">{a.name}</div>
            <div className="text-xs opacity-60">verified: {String(a.verified)}</div>
            <div className="mt-1 text-xs">{a.content}</div>
          </div>
        ))}
        {agents.length === 0 && <div className="opacity-60 text-sm">No agents yet — pulsing…</div>}
      </div>
    </div>
  )
}
