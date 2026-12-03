/* ==========================================================================
   Forno Vero — motor de randare SVG procedural pentru pizza.
   Fiecare pizza este generată din configurația ei (sos, brânză, ingrediente),
   folosind un generator pseudo-aleator determinist: aceeași configurație
   produce mereu exact aceeași imagine, fără niciun fișier imagine extern.
   ========================================================================== */
"use strict";

const PizzaRenderer = (() => {
  const R_CRUST = 100; // raza blatului
  const R_SAUCE = 86; // raza sosului
  const R_PLACE = 74; // raza maximă în care plasăm ingrediente

  /** Hash FNV-1a pe 32 de biți: transformă un șir într-o sămânță numerică. */
  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  /** Mulberry32: PRNG mic, rapid și cu distribuție bună, ideal pentru grafică. */
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const f = (n) => Math.round(n * 10) / 10; // scurtează numerele din SVG

  /* ---------- Forme pentru fiecare ingredient (centrate în 0,0) ---------- */
  const SHAPES = {
    pepperoni: (r) =>
      `<circle r="9.5" fill="#b02e1c"/><circle r="9.5" fill="url(#fv-pepperoni)"/>` +
      `<circle cx="${f(r() * 6 - 3)}" cy="${f(r() * 6 - 3)}" r="1.3" fill="#7d1d10"/>` +
      `<circle cx="${f(r() * 6 - 3)}" cy="${f(r() * 6 - 3)}" r="1" fill="#e8a088" opacity=".8"/>`,
    ham: () =>
      `<path d="M-8-6 Q0-8 8-5 Q9 0 7 6 Q0 8-7 6 Q-9 0-8-6Z" fill="#eb9e97"/>` +
      `<path d="M-5-3 Q0-4 5-2" stroke="#f7c8c2" stroke-width="1.5" fill="none"/>`,
    prosciutto: () =>
      `<path d="M-13-3 Q-6-9 2-5 Q9-9 13-2 Q8 4 2 2 Q-5 7-13-3Z" fill="#c9574f" opacity=".92"/>` +
      `<path d="M-9-3 Q-3-6 2-3 Q7-5 10-2" stroke="#f3d1c6" stroke-width="1.6" fill="none"/>`,
    nduja: (r) =>
      `<path d="M${f(-6 - r() * 2)} 0 Q-4 ${f(-6 - r() * 2)} 2 -5 Q${f(7 + r() * 2)} -2 5 4 Q0 ${f(7 + r())} -5 4Z" fill="#8f1d12"/>` +
      `<circle cx="-1" cy="-1" r="2" fill="#c13a20" opacity=".7"/>`,
    tuna: () =>
      `<path d="M-7-2 Q-4-7 2-6 Q7-3 6 3 Q2 7-4 5 Q-8 3-7-2Z" fill="#c9a98c"/>` +
      `<path d="M-4-2 L3 1 M-3 2 L4-3" stroke="#a6866b" stroke-width=".8"/>`,
    mushroom: () =>
      `<path d="M-9 1 Q-9-9 0-9 Q9-9 9 1 Z" fill="#dcc6a0" stroke="#a88a62" stroke-width="1"/>` +
      `<path d="M-3 1 L-3 8 Q0 10 3 8 L3 1Z" fill="#ead9bb" stroke="#a88a62" stroke-width="1"/>` +
      `<path d="M-6-1 Q0-4 6-1" stroke="#b89a70" stroke-width=".8" fill="none"/>`,
    pepper: () =>
      `<path d="M-8 3 Q0-10 8 3" stroke="#3f8f33" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
    redpepper: () =>
      `<path d="M-8 3 Q0-10 8 3" stroke="#d8382a" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
    onion: () =>
      `<path d="M-7 4 Q0-9 7 4" stroke="#9c4f8f" stroke-width="2" fill="none" stroke-linecap="round"/>` +
      `<path d="M-4 4 Q0-4 4 4" stroke="#c78cbc" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
    olive: () => `<circle r="4.2" fill="none" stroke="#24201d" stroke-width="3"/><circle cx="-1" cy="-1.6" r=".9" fill="#6b625b"/>`,
    tomato: () =>
      `<circle r="8" fill="#e0452f"/><circle r="6.2" fill="#ef6a4f"/>` +
      `<g fill="#f7d9a6"><circle cx="-3" cy="-1" r="1"/><circle cx="2.5" cy="-2" r="1"/><circle cx="0" cy="3" r="1"/></g>` +
      `<path d="M0-6V6M-5.2-3 5.2 3M-5.2 3 5.2-3" stroke="#e0452f" stroke-width=".8"/>`,
    corn: () => `<ellipse rx="2.6" ry="3.1" fill="#f3c230"/><ellipse cx="-.7" cy="-.9" rx=".8" ry="1" fill="#fbe48a"/>`,
    artichoke: () =>
      `<path d="M0-9 Q8-4 6 6 Q0 9-6 6 Q-8-4 0-9Z" fill="#9aa864"/>` +
      `<path d="M0-6 Q4-2 3 5 M0-6 Q-4-2-3 5" stroke="#6f7c3d" stroke-width="1" fill="none"/>`,
    pineapple: () =>
      `<path d="M-7-5 L7-5 L5 6 L-5 6Z" fill="#f5d34f" stroke="#e0b52e" stroke-width="1"/>` +
      `<path d="M-4-2H4M-3 2H3" stroke="#e8c23f" stroke-width="1"/>`,
    jalapeno: () =>
      `<circle r="5.6" fill="#6aae45" stroke="#3a7a26" stroke-width="1.6"/>` +
      `<g fill="#e7f0c8"><circle cx="-1.5" cy="-1" r=".9"/><circle cx="1.6" cy="-.6" r=".9"/><circle cx="0" cy="1.8" r=".9"/></g>`,
    basil: () =>
      `<path d="M-9 0 Q0-8 9 0 Q0 8-9 0Z" fill="#3c8f3a"/><path d="M-8 0H8" stroke="#2a6a28" stroke-width=".9"/>` +
      `<path d="M-3 0 L-1-3 M1 0 L3-3 M-3 0 L-1 3 M1 0 L3 3" stroke="#2a6a28" stroke-width=".5"/>`,
    arugula: () =>
      `<path d="M-10 0 L-7-3 L-5 0 L-2-4 L0 0 L3-4 L5 0 L8-3 L10 0 L8 3 L5 1 L3 4 L0 1 L-2 4 L-5 1 L-7 3Z" fill="#4f8f36"/>` +
      `<path d="M-10 0H10" stroke="#2f6a20" stroke-width=".8"/>`,
    mozz: (r) =>
      `<path d="M${f(-11 - r() * 2)} 0 Q-9 ${f(-10 - r() * 2)} 0 -10 Q${f(10 + r() * 2)} -9 11 0 Q9 10 0 ${f(10 + r() * 2)} Q-10 9 -11 0Z" fill="#fffaf0"/>` +
      `<ellipse cx="-3" cy="-3" rx="4" ry="2.5" fill="#fff" opacity=".9"/>`,
    gorgonzola: (r) =>
      `<path d="M-8 0 Q-7-8 0-8 Q8-7 8 0 Q7 8 0 8 Q-8 7-8 0Z" fill="#f6efd9"/>` +
      `<g fill="#6f86a6" opacity=".75"><circle cx="${f(r() * 6 - 3)}" cy="${f(r() * 6 - 3)}" r="1.3"/>` +
      `<circle cx="${f(r() * 6 - 3)}" cy="${f(r() * 6 - 3)}" r="1"/><circle cx="${f(r() * 6 - 3)}" cy="${f(r() * 6 - 3)}" r=".8"/></g>`,
    parmesan: () => `<path d="M-4-2 L3-3 L4 2 L-2 3Z" fill="#fbf3dc" stroke="#e8d9b0" stroke-width=".6"/>`,
    truffle: () => `<path d="M-4-1 Q0-4 4-1 Q3 3 0 2 Q-3 3-4-1Z" fill="#3b2a20"/><path d="M-2 0 Q0-1 2 0" stroke="#7a604f" stroke-width=".5" fill="none"/>`,
    chili: () =>
      `<path d="M-7 0 Q-2-3 6-1 Q8 0 6 1 Q-2 3-7 0Z" fill="#d21f1f"/><path d="M-7 0 L-9-1.5" stroke="#3a7a26" stroke-width="1.5" stroke-linecap="round"/>`,
  };

  /**
   * Plasează `n` puncte în discul de rază R_PLACE evitând suprapunerile.
   * Folosim eșantionare prin respingere (rejection sampling): încercăm poziții
   * aleatoare și o acceptăm pe cea mai depărtată de celelalte (best-candidate).
   */
  function placeItems(rand, n, radius, placed) {
    const out = [];
    for (let i = 0; i < n; i++) {
      let best = null;
      let bestScore = -Infinity;
      for (let k = 0; k < 14; k++) {
        // sqrt(u) => distribuție uniformă pe suprafața discului, nu concentrată în centru
        const d = Math.sqrt(rand()) * (R_PLACE - radius * 0.4);
        const a = rand() * Math.PI * 2;
        const x = Math.cos(a) * d;
        const y = Math.sin(a) * d;
        let minGap = Infinity;
        for (const p of placed) {
          const gap = Math.hypot(p.x - x, p.y - y) - (p.r + radius) * 0.85;
          if (gap < minGap) minGap = gap;
        }
        if (minGap > bestScore) {
          bestScore = minGap;
          best = { x, y, r: radius };
        }
        if (minGap > 4) break; // suficient de bun
      }
      placed.push(best);
      out.push(best);
    }
    return out;
  }

  /** Stratul de brânză topită: pete semitransparente + câteva zone gratinate. */
  function cheeseLayer(rand, amount) {
    if (amount <= 0) return "";
    const blobs = Math.round(18 * amount);
    let s = `<g class="pz-cheese">`;
    for (let i = 0; i < blobs; i++) {
      const d = Math.sqrt(rand()) * 72;
      const a = rand() * Math.PI * 2;
      s += `<circle cx="${f(Math.cos(a) * d)}" cy="${f(Math.sin(a) * d)}" r="${f(10 + rand() * 12)}" fill="#f8e6ae" opacity="${f(0.45 + rand() * 0.3)}"/>`;
    }
    for (let i = 0; i < 6 * amount; i++) {
      const d = Math.sqrt(rand()) * 70;
      const a = rand() * Math.PI * 2;
      s += `<circle cx="${f(Math.cos(a) * d)}" cy="${f(Math.sin(a) * d)}" r="${f(3 + rand() * 5)}" fill="#d99a3e" opacity=".28"/>`;
    }
    return s + `</g>`;
  }

  /** Pete arse ale cuptorului pe lemne, pe marginea blatului („leopardatura"). */
  function charSpots(rand) {
    let s = "";
    for (let i = 0; i < 26; i++) {
      const a = rand() * Math.PI * 2;
      const d = 89 + rand() * 9;
      s += `<circle cx="${f(Math.cos(a) * d)}" cy="${f(Math.sin(a) * d)}" r="${f(0.8 + rand() * 2.4)}" fill="#5a2e12" opacity="${f(0.3 + rand() * 0.45)}"/>`;
    }
    return s;
  }

  /**
   * Generează SVG-ul complet.
   * @param {{sauce:string, cheese:number, toppings:string[]}} cfg
   * @param {{seed?:string, label?:string, className?:string}} [opts]
   */
  function render(cfg, opts = {}) {
    const seedStr = opts.seed || `${cfg.sauce}|${cfg.cheese}|${cfg.toppings.join(",")}`;
    const rand = rng(hash(seedStr));
    const sauce = (typeof SAUCES !== "undefined" && SAUCES[cfg.sauce]) || { fill: "url(#fv-sauce-tomato)" };

    let body = "";
    body += `<circle r="${R_CRUST}" fill="url(#fv-crust)"/>`;
    body += `<circle r="${R_CRUST - 3}" fill="none" stroke="#f6d49c" stroke-width="2" opacity=".5"/>`;
    body += charSpots(rand);
    body += `<circle r="${R_SAUCE}" fill="${sauce.fill}"/>`;
    body += cheeseLayer(rand, cfg.cheese);

    // Ingredientele mari întâi, ca cele mici (porumb, parmezan) să se așeze printre ele.
    const list = [...cfg.toppings]
      .filter((t) => SHAPES[t] && TOPPINGS[t])
      .sort((a, b) => TOPPINGS[b].r - TOPPINGS[a].r);
    const placed = [];
    const crowd = list.length > 3 ? 0.7 : list.length > 2 ? 0.85 : 1; // mai puține bucăți când sunt multe tipuri

    for (const key of list) {
      const t = TOPPINGS[key];
      const n = Math.max(3, Math.round(t.count * crowd));
      const spots = placeItems(rand, n, t.r, placed);
      body += `<g class="pz-t pz-${key}">`;
      for (const p of spots) {
        const rot = Math.round(rand() * 360);
        body += `<g transform="translate(${f(p.x)} ${f(p.y)}) rotate(${rot})">${SHAPES[key](rand)}</g>`;
      }
      body += `</g>`;
    }

    // Luciu final de ulei de măsline
    body += `<circle r="${R_SAUCE}" fill="url(#fv-gloss)"/>`;

    const label = opts.label ? `<title>${opts.label}</title>` : "";
    return `<svg class="pizza-svg ${opts.className || ""}" viewBox="-104 -104 208 208" role="img" aria-label="${opts.label || "Pizza"}">${label}${body}</svg>`;
  }

  return { render, hash, rng };
})();
