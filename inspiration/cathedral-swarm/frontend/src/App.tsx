
import { useEffect, useState } from 'react'
import { Button } from './components/ui/button'
import { HarmonyGraph } from './components/HarmonyGraph'
import { StatesViewer } from './components/StatesViewer'
import { pulse } from './lib/pulseChannel'

export default function App() {
  const [state, setState] = useState<any>({ agents: [], pulses: [] })

  useEffect(() => {
    const unsub = pulse((s) => setState(s))
    return () => unsub()
  }, [])

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Cathedral Swarm</h1>
        <Button onClick={() => window.location.reload()}>Reset</Button>
      </header>

      <HarmonyGraph swarmState={state} />
      <StatesViewer data={state} />
    </div>
  )
}
