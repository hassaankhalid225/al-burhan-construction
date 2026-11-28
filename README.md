# Al Burhan Construction

A multi-page static concept website for **Al Burhan Construction Co LLC**, a main contractor building residential, commercial and industrial buildings in Dubai from its base in Al Quoz Industrial Area.

The identity is **sunset over a rising tower**: dusk purple, maroon, flare orange and gold over steel and sand, set in `Big Shoulders Display` and `Public Sans`. The centrepiece is a real-time **Three.js tower that is built floor by floor as you scroll** while the sun goes down behind the city, until it tops out at night with its crown lit.

**Live site:** [https://al-burhan-construction-six.vercel.app/](https://al-burhan-construction-six.vercel.app/)

---

## Screenshots

### Desktop — the scroll-built tower
![Home hero](screenshots/home-hero.png)

| Services | Projects |
| :---: | :---: |
| ![Services page](screenshots/services.png) | ![Projects page](screenshots/projects.png) |

| Contact | Mobile (`375×812`) |
| :---: | :---: |
| ![Contact page](screenshots/contact.png) | ![Mobile home](screenshots/mobile-home.png) |

<details>
<summary>Full home page (the pinned story, stage by stage)</summary>

![Full home page](screenshots/home-full.png)

</details>

---

## Features

- **3D hero (`assets/js/scene.js`, Three.js r128 vendored at `assets/js/vendor/three.min.js`)**
  - A 40-floor tower with a wider podium and a setback top. Each floor has its own slab and columns, a curtain wall (with a per-floor band of a generated facade texture, so lit rooms differ floor to floor) and vertical fins. The concrete core climbs ahead of the slabs with a jump-form, and a climbing safety screen in the brand colours rides the top floors.
  - An external **tower crane** with lattice mast, slewing jib, counter-jib, pendants, trolley, cable and hook runs a real pick-and-place cycle: it picks formwork, rebar or a glass panel from the laydown area, slews over the tower and lowers it onto the working floor. A construction hoist climbs the opposite face.
  - The site: branded hoarding, stacked site cabins, laydown pallets, a mixer truck and floodlight masts. Around it, low Al Quoz-style warehouses and a city of towers on the horizon that light up at night.
  - Gradient sky shader with sun disc, glow and stars; glass reflects a sunset environment map; ACES tone mapping; soft PCF shadows from the low sun.
  - **Time of day follows construction**: golden hour at the first floors, dusk while the facade closes in, night at top-out (windows, city, floodlights and the crown come on).
  - **Interaction**: drag to turn the tower (horizontal swipe on touch; vertical swipes still scroll the page). Hover a floor to get its level tag; click (or tap) it to **pull the floor out like a drawer** and see the apartments inside. A *Pull out a floor* button does the same from the keyboard.
  - Hand-written post-processing pass on capable desktops (multisample render target, soft highlight bloom, vignette, faint grain, slight edge fringing). Post and then shadows are dropped automatically if frame times are poor.
- **Home scroll story**: the canvas is pinned while five stage cards scroll past. Each stage has its own camera move and render mode — a ground x-ray of piles, raft and basement (*Foundations*), the frame racing up (*Structure*), a close look at the glazing line (*Envelope*), an x-ray of core, risers, ducts and moving lift cars (*Services*), and a wide night shot as the crane comes down (*Topped out*). The HUD shows the floor count (`data-floor`) and a five-stage rail (`data-chapter`).
- **Inner page headers** reuse the model in different states: lit at night (Company), x-ray (Services), bare frame with the crane working (Projects), aerial site view (Contact) and a tower with its next floor still hanging from the crane (404, *No floor here.*).
- **Projects gallery**: four illustrated plates (G+14 residential tower, logistics warehouse, mixed-use building, villa compound) drawn in SVG at dusk. Each builds itself floor by floor (or stage by stage) when it scrolls into view, and has a **build-stage slider** to scrub the construction back and forth; the crane rides down with the slider. Filter buttons by type.
- **Services**: sticky section nav, three self-drawing section drawings (building section; below-ground shoring, dewatering, raft and piles; portal-frame warehouse with office block) with numbered callouts, and the five-stage sequence.
- **Company**: profile, main/structural contractor roles, working principles and a schematic map of the Al Quoz base.
- **Branded loading screen**: slabs stack into a tower (first visit per session, about 1.1 s, click or any key skips). Timing is pure CSS so it never blocks if JavaScript fails; it is skipped under reduced motion.
- **Page transitions**: a sunset shutter rises before internal navigation and lifts on arrival.
- **Contact form (`assets/js/main.js`)**: validates name, phone and project details, then shows a call-back confirmation (WhatsApp hand-off is supported through a `data-whatsapp` attribute on the form, not set here).
- **Performance and resilience**: WebGL support is checked before a renderer is created; without it the pages show an SVG sunset-tower illustration and the story, counter and rail still work. Rendering pauses when the canvas is off-screen or the tab is hidden. Device pixel ratio is capped at 2 (1.5 on phones); phones get no shadows, no post-processing and a lighter city.
- **Accessibility**: skip link, landmarks, `aria-pressed` toggles, labelled range sliders with `aria-valuetext`, `aria-live` form status, visible gold focus rings, full-screen mobile menu (Escape closes). `prefers-reduced-motion` turns off the loader, transitions, auto-motion and camera moves (the tower still builds with the scroll from a fixed view).
- **No build step**: plain HTML, CSS and vanilla JavaScript. No frameworks, no npm packages, no CDN scripts (Google Fonts CSS only).

---

## Pages

| File | Page | Highlights |
| :--- | :--- | :--- |
| `index.html` | Home | Pinned 3D build story in five stages, programme diagram, building types, tender CTA |
| `services.html` | Services | X-ray tower header, sticky sub-nav, three section drawings, the sequence |
| `projects.html` | Projects | Filterable gallery of building-type plates with build-stage sliders |
| `about.html` | Company | Night tower header, profile, roles, principles, Al Quoz base map |
| `contact.html` | Contact | Phone, address, hours, validated call-back form, Google Map |
| `404.html` | Not found | *No floor here.* — tower waiting for its next floor |

---

## Design tokens

- **Fonts**: `Big Shoulders Display` (display), `Public Sans` (body).
- **Colours** (`assets/css/style.css`): dusk `#2B1E3F`, maroon `#8C2F39`, flare `#F28F3B`, gold `#FFC857`, steel `#22252C`, night `#16141C`, sand `#F2E3C9`.

---

## Project structure

```text
al-burhan-construction/
├── index.html  services.html  projects.html  about.html  contact.html  404.html
├── favicon.svg
├── screenshots/            README images
└── assets/
    ├── css/style.css
    ├── img/tower-dusk.svg  no-WebGL fallback illustration
    ├── img/skyline.svg     CTA decoration
    └── js/
        ├── main.js         menu, loader, transitions, scroll story, gallery, form
        ├── scene.js        Three.js tower, crane, site and city
        └── vendor/three.min.js   (r128)
```

---

## Run locally

No install needed. Serve the folder with any static server:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Deploy

Works as-is on Vercel (framework preset **Other**, no build command, output directory `.`), Netlify or GitHub Pages.

---

## Notes

- Concept website — sample content for review. Contact details (`Near Petron Co, 4th Interchange, Al Quoz Industrial Area, Dubai (PO Box 7078)`, `04 347 8333`) are from the original brief.
- Project plates are illustrations of building types, not specific projects; references and site visits are offered on request.
