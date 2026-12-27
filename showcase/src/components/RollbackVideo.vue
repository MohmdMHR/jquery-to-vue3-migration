<template>
  <figure class="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4">
    <video class="w-full rounded-lg border border-border" controls muted playsinline preload="metadata" :poster="'./videos/rollback-poster.jpg'" aria-describedby="rollback-transcript">
      <source :src="'./videos/rollback.mp4'" type="video/mp4" />
      <source :src="'./videos/rollback.webm'" type="video/webm" />
    </video>
    <figcaption id="rollback-transcript" class="text-sm text-ink-700">
      <strong>19 seconds, recorded on the running app.</strong>
      1) <code>/quotes/create</code> shows the Vue 3 quote builder inside the Blade page.
      2) <code>php artisan flags:set quotes.vue off</code>.
      3) The same URL serves the untouched jQuery page.
      4) <code>flags:set quotes.vue on</code>.
      5) Vue again. No deploy at any point.
    </figcaption>
  </figure>
</template>
