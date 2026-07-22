export function PricingCard({ plan, price }: { plan: string; price: string }) {
  return (
    <section style={{ border: '1px solid #ccc', borderRadius: 8, padding: 16, flex: 1 }}>
      <h2>{plan}</h2>
      <p style={{ fontSize: 24 }}>{price}</p>
      <button onClick={() => console.log(`${plan} selected`)}>Choose {plan}</button>
    </section>
  )
}
