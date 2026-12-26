# House Design 3D

A walkable 3D model of the house under construction.

**Play:** open `dist/house.html` in any modern browser. It is one offline file.

- Phone: drag left side to walk, right side to look.
- Computer: WASD, mouse (click the scene), Shift run, Space jump.
- V or 1/2/3: first, second (facing the character), third person view.
- P: camera position of the main site photo. F: show or hide furniture. R: reset.

**Develop:** `npm install`, `npm test`, `npm run build`.

| File | Holds |
|---|---|
| `src/house.js` | the house and furniture as boxes and shapes |
| `src/site.js` | road, fields, heaps, poles, trees |
| `src/physics.js` | walking, stairs, collisions |
| `src/main.js` | rendering, camera views, controls |

See [docs/DIMENSIONS.md](docs/DIMENSIONS.md) for measurements and what is assumed.
The site photos are not stored in this repository.
