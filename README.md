# Spora: a living observatory

A static landing page for a fictional digital botanical observatory. All art and 3D models are generated in code.

Run: `python3 -m http.server 5178 --bind 127.0.0.1` and open http://localhost:5178

- `index.html`, `styles.css`: layout, palette and copy
- `js/specimens.js`: the six hero specimens and their behaviours
- `js/environment.js`: the 3D forest behind the hero
- `js/particles.js`: spores, atmosphere and the grow-in effect
- `js/mycelium.js`: the click-to-grow forest floor
- `js/scenes.js`: the hero scene
- `js/main.js`: hero gauges, memberships
- `js/bench.js`, `js/drawers.js`, `js/scope.js`: growth bench, seed drawers, microscope

Three.js 0.170 is self-hosted in `vendor/three/` (MIT, licence included); the page makes no third-party requests. Figures and prices are placeholders.

The hero is a single 3D scene: `js/environment.js` (forest), `js/scenes.js` (bowl, ground cover, light) and `js/framing.js` (near and overhanging leaves) share one camera.

Five rooms share one screen: the buttons in `#explore` switch between them (`js/tabs.js`). Links such as `#studies` open the matching tab.

`js/succession.js` draws the Succession room: a fallen beech on a block of forest floor, grown from 2016 to 2026. Its figures and notes are sample content.

Type: Instrument Serif, Instrument Sans and IBM Plex Mono, self-hosted in `fonts/` with their SIL Open Font License files.

The hero runs as a slideshow (7 s per grown specimen; arrows and pause in the switcher; off with reduced motion).

The header is one compact centred glass bar (logo mark and links; on narrow screens only the logo shows). The two hero cards are liquid-glass blobs whose outlines and wave lines are animated in `js/main.js`; they can be dragged, and shrink on narrow screens.

The five rooms sit in a centred block with a compact glass switcher centred above them, under the section subtitle. A page refresh returns to the hero.

Two quiet sections frame the rooms: an introduction with three still plates (after the hero) and a misty landscape (before the footer). Both are drawn once by `js/still.js`; the plant drawings live in `js/press.js`.

Every specimen has a glass interior (`js/glass.js`): it arrives see-through with sap rising from its roots, fills with life, and the cursor is a lens that sees inside. Parts without their own `aGrow` / `aInk` attributes get them from their height and their `GLASS` kind (`js/specimens.js`). The particle assembly is no longer used, except for the still view with reduced motion.

The footer sits below ground: a large wordmark resting above the closing line.

Below the hero, sections rise softly into view as you scroll (`js/reveal.js`); nothing animates with reduced motion.
