
export function StatesViewer({ data }: { data: any }) {
  return (
    <div className="rounded-2xl bg-neutral-900 p-4 shadow">
      <h2 className="text-lg font-semibold mb-2">States</h2>
      <pre className="text-xs overflow-auto max-h-[300px]">{JSON.stringify(data, null, 2)}</pre>
    </div>
  )
}
