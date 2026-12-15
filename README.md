# Portfolio (3D starter)

Blank-canvas Next.js portfolio scaffold with a working Three.js pipeline.

## Stack

- **Next.js** (App Router) + TypeScript
- **Three.js** via `@react-three/fiber` + `@react-three/drei`
- **Tailwind CSS** for layout/UI chrome
- **Zustand** + **maath** for scene state and math helpers

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Click the page to pointer-lock, then look with the mouse and walk with **WASD** / arrow keys (**Esc** to release). You should see a sky, a grid ground plane, and a first-person eye-level camera.

## Scripts

| Command              | Description                |
| -------------------- | -------------------------- |
| `npm run dev`        | Start the dev server       |
| `npm run build`      | Production build           |
| `npm run start`      | Serve the production build |
| `npm run type-check` | TypeScript check           |
| `npm run format`     | Format with Prettier       |
