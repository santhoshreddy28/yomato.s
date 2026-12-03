import { defineConfig } from 'vite';
// Relative base so the same build works on any static host and inside Capacitor (https://localhost).
// One bundle serves students (/) and staff (/?staff) — the account role decides what opens.
export default defineConfig({
  base: './',
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2020' },
});
