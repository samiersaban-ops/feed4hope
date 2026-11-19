import { useState } from 'react'

export default function App() {
  const [count, setCount] = useState(0)

  return (
    <main className="app">
      <h1>Live4Hope</h1>
      <p>Running in Docker with live reload. Edit <code>src/App.jsx</code> and save to see changes.</p>
      <button onClick={() => setCount((c) => c + 1)}>Clicked {count} times</button>
    </main>
  )
}
