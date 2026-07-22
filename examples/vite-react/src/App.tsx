import { Header } from './components/Header'
import { PricingCard } from './components/PricingCard'

export function App() {
  return (
    <main style={{ fontFamily: 'system-ui', maxWidth: 720, margin: '40px auto' }}>
      <Header />
      <p>
        Hover any element for 500ms — a bubble appears. Click the bubble, paste the
        reference into your AI agent.
      </p>
      <div style={{ display: 'flex', gap: 16 }}>
        <PricingCard plan="Free" price="$0" />
        <PricingCard plan="Pro" price="$12" />
      </div>
    </main>
  )
}
