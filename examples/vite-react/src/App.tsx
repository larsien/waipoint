import { Header } from './components/Header'
import { PricingCard } from './components/PricingCard'

export function App() {
  return (
    <main style={{ fontFamily: 'system-ui', maxWidth: 720, margin: '40px auto' }}>
      <Header />
      <p>
        Hover any element and press <kbd>C</kbd> — the reference is copied. Paste it
        into your AI agent.
      </p>
      <div style={{ display: 'flex', gap: 16 }}>
        <PricingCard plan="Free" price="$0" />
        <PricingCard plan="Pro" price="$12" />
      </div>
    </main>
  )
}
