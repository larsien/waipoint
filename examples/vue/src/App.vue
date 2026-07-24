<script setup lang="ts">
import PricingCard from './components/PricingCard.vue'
</script>

<template>
  <main>
    <h1>wAIpoint</h1>
    <p>Hover a card and press C — the reference lands on your clipboard.</p>
    <section>
      <PricingCard plan="Free" price="$0" />
      <PricingCard plan="Pro" price="$29" />
    </section>
  </main>
</template>
