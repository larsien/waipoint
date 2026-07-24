<script setup lang="ts">
defineProps<{ plan: string; price: string }>()
</script>

<template>
  <article>
    <h2>{{ plan }}</h2>
    <strong>{{ price }}</strong>
    <button>Choose {{ plan }}</button>
  </article>
</template>
