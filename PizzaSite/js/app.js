/* ==========================================================================
   Forno Vero — logica aplicației
   Arhitectură: module mici, fiecare responsabil de o singură zonă a paginii
   (Theme, Nav, Menu, Cart, Builder, Checkout, Carousel…). Starea coșului este
   centralizată în `Cart` și persistată în localStorage; UI-ul se re-randează
   ori de câte ori starea se schimbă (flux de date unidirecțional).
   ========================================================================== */
"use strict";

(() => {
  /* ======================================================== UTILITARE */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const lei = (n) => `${n.toLocaleString("ro-RO", { maximumFractionDigits: 2 })} lei`;
  const sizeById = (id) => SIZES.find((s) => s.id === id) || SIZES[1];
  const priceFor = (base, sizeId) => Math.round(base * sizeById(sizeId).mult);
  /** Elimină diacriticele și transformă în litere mici — pentru căutare tolerantă. */
  const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const escapeHtml = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const debounce = (fn, ms) => {
    let t;
    return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  };
  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* mod privat / cotă depășită */ }
    },
  };
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ======================================================== TOAST */
  function toast(msg, icon = "✓") {
    const el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = `<span aria-hidden="true">${icon}</span><span>${escapeHtml(msg)}</span>`;
    $("#toasts").append(el);
    setTimeout(() => {
      el.classList.add("out");
      el.addEventListener("animationend", () => el.remove(), { once: true });
    }, 2600);
  }

  /* ======================================================== TEMĂ */
  const Theme = {
    init() {
      const saved = store.get("fv-theme", null);
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      this.set(saved || (prefersDark ? "dark" : "light"));
      $("#themeToggle").addEventListener("click", () => {
        const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        this.set(next);
        store.set("fv-theme", next);
      });
    },
    set(t) {
      document.documentElement.dataset.theme = t;
    },
  };

  /* ======================================================== NAVIGAȚIE */
  const Nav = {
    init() {
      const nav = $(".nav");
      const burger = $("#burger");
      const links = $("#navLinks");

      const onScroll = () => nav.classList.toggle("is-scrolled", window.scrollY > 10);
      window.addEventListener("scroll", onScroll, { passive: true });
      onScroll();

      const setMenu = (open) => {
        links.classList.toggle("is-open", open);
        burger.setAttribute("aria-expanded", String(open));
      };
      burger.addEventListener("click", () => setMenu(burger.getAttribute("aria-expanded") !== "true"));
      links.addEventListener("click", (e) => e.target.closest("a") && setMenu(false));

      // Evidențiază în meniu secțiunea vizibilă în acest moment
      const map = new Map($$("a", links).map((a) => [a.getAttribute("href").slice(1), a]));
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((en) => {
            if (en.isIntersecting) {
              map.forEach((a) => a.classList.remove("is-active"));
              map.get(en.target.id)?.classList.add("is-active");
            }
          });
        },
        { rootMargin: "-45% 0px -50% 0px" }
      );
      map.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
    },
  };

  /* ======================================================== PROGRAM */
  const Hours = {
    DAYS: ["Duminică", "Luni", "Marți", "Miercuri", "Joi", "Vineri", "Sâmbătă"],
    fmt: (h) => `${String(h % 24).padStart(2, "0")}:00`,
    /** Verifică dacă suntem deschiși, inclusiv programul care trece de miezul nopții. */
    isOpen(now = new Date()) {
      const day = now.getDay();
      const h = now.getHours() + now.getMinutes() / 60;
      const [o, c] = SCHEDULE[day];
      if (h >= o && h < c) return true;
      const [, prevClose] = SCHEDULE[(day + 6) % 7];
      return prevClose > 24 && h < prevClose - 24;
    },
    init() {
      const open = this.isOpen();
      const el = $("#openStatus");
      el.textContent = open ? "Deschis acum" : "Închis acum";
      el.classList.toggle("is-open", open);

      const today = new Date().getDay();
      const order = [1, 2, 3, 4, 5, 6, 0]; // începem săptămâna cu luni
      $("#hoursTable").innerHTML = order
        .map((d) => {
          const [o, c] = SCHEDULE[d];
          return `<tr class="${d === today ? "is-today" : ""}"><td>${this.DAYS[d]}${d === today ? " · azi" : ""}</td><td>${this.fmt(o)} – ${this.fmt(c)}</td></tr>`;
        })
        .join("");
    },
  };

  /* ======================================================== HERO */
  const Hero = {
    init() {
      $("#heroPizza").innerHTML = PizzaRenderer.render(
        { sauce: "tomato", cheese: 1, toppings: ["mozz", "pepperoni", "basil", "olive", "mushroom"] },
        { seed: "hero-forno-vero" }
      );
    },
  };

  /** Animează numerele de la 0 la valoarea țintă când devin vizibile. */
  const Counters = {
    init() {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          io.unobserve(en.target);
          this.run(en.target);
        });
      });
      $$(".counter").forEach((el) => io.observe(el));
    },
    run(el) {
      const to = Number(el.dataset.to);
      if (reducedMotion) { el.textContent = to; return; }
      const dur = 1400;
      const t0 = performance.now();
      const tick = (t) => {
        const p = Math.min(1, (t - t0) / dur);
        const eased = 1 - Math.pow(1 - p, 3); // easeOutCubic
        el.textContent = Math.round(to * eased);
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    },
  };

  /* ======================================================== COȘ (stare) */
  const Cart = {
    items: store.get("fv-cart", []),
    promo: store.get("fv-promo", null),
    listeners: [],

    subscribe(fn) { this.listeners.push(fn); },
    commit() {
      store.set("fv-cart", this.items);
      store.set("fv-promo", this.promo);
      this.listeners.forEach((fn) => fn(this));
    },
    add(item) {
      const existing = this.items.find((i) => i.key === item.key);
      if (existing) existing.qty += item.qty || 1;
      else this.items.push({ qty: 1, ...item });
      this.commit();
    },
    setQty(key, qty) {
      const it = this.items.find((i) => i.key === key);
      if (!it) return;
      it.qty = qty;
      if (it.qty <= 0) this.items = this.items.filter((i) => i.key !== key);
      this.commit();
    },
    clear() { this.items = []; this.promo = null; this.commit(); },
    count() { return this.items.reduce((s, i) => s + i.qty, 0); },
    /** Calculează toate totalurile într-un singur loc (single source of truth). */
    totals() {
      const subtotal = this.items.reduce((s, i) => s + i.unit * i.qty, 0);
      const pct = this.promo ? PROMO_CODES[this.promo] || 0 : 0;
      const discount = Math.round(subtotal * pct) / 100;
      const after = subtotal - discount;
      const delivery = subtotal === 0 || after >= DELIVERY.freeOver ? 0 : DELIVERY.fee;
      return { subtotal, discount, delivery, total: Math.round((after + delivery) * 100) / 100, pct };
    },
  };

  /* ======================================================== COȘ (UI) */
  const CartUI = {
    lastFocus: null,
    init() {
      $("#cartOpen").addEventListener("click", () => this.open());
      $("#cartClose").addEventListener("click", () => this.close());
      $("#overlay").addEventListener("click", () => this.close());
      document.addEventListener("keydown", (e) => e.key === "Escape" && $("#cart").classList.contains("is-open") && this.close());
      $("#cart").addEventListener("click", (e) => {
        if (e.target.closest("[data-close-cart]")) this.close();
        const btn = e.target.closest("[data-qty]");
        if (btn) {
          const it = Cart.items.find((i) => i.key === btn.dataset.key);
          if (it) Cart.setQty(it.key, it.qty + Number(btn.dataset.qty));
        }
      });
      $("#promoForm").addEventListener("submit", (e) => {
        e.preventDefault();
        const code = $("#promoInput").value.trim().toUpperCase();
        if (PROMO_CODES[code]) {
          Cart.promo = code;
          Cart.commit();
          toast(`Cod ${code} aplicat: −${PROMO_CODES[code]}%`, "🎉");
          $("#promoInput").value = "";
        } else {
          toast("Cod promoțional invalid", "⚠️");
        }
      });
      $("#checkoutBtn").addEventListener("click", () => { this.close(); Checkout.open(); });
      Cart.subscribe(() => this.render());
      this.render();
    },
    open() {
      this.lastFocus = document.activeElement;
      $("#overlay").hidden = false;
      const d = $("#cart");
      d.classList.add("is-open");
      d.setAttribute("aria-hidden", "false");
      document.body.classList.add("no-scroll");
      setTimeout(() => $("#cartClose").focus(), 50);
    },
    close() {
      $("#overlay").hidden = true;
      const d = $("#cart");
      d.classList.remove("is-open");
      d.setAttribute("aria-hidden", "true");
      document.body.classList.remove("no-scroll");
      this.lastFocus?.focus?.();
    },
    bump() {
      const b = $("#cartOpen");
      b.classList.remove("bump");
      void b.offsetWidth; // forțează reflow ca animația să repornească
      b.classList.add("bump");
    },
    render() {
      const n = Cart.count();
      $("#cartCount").textContent = n;
      const empty = Cart.items.length === 0;
      $("#cartEmpty").hidden = !empty;
      $("#cartFoot").hidden = empty;
      $("#freeBar").hidden = empty;

      $("#cartList").innerHTML = Cart.items
        .map(
          (i) => `
        <li class="cart-item">
          ${PizzaRenderer.render(i.pizza, { seed: i.seed })}
          <div>
            <h4>${escapeHtml(i.name)}</h4>
            <p>${sizeById(i.size).label} · ${sizeById(i.size).cm} cm${i.details ? `<br>${escapeHtml(i.details)}` : ""}</p>
          </div>
          <div class="cart-item__right">
            <span class="cart-item__price">${lei(i.unit * i.qty)}</span>
            <div class="qty">
              <button data-qty="-1" data-key="${escapeHtml(i.key)}" aria-label="Scade cantitatea">−</button>
              <span>${i.qty}</span>
              <button data-qty="1" data-key="${escapeHtml(i.key)}" aria-label="Crește cantitatea">+</button>
            </div>
          </div>
        </li>`
        )
        .join("");

      const t = Cart.totals();
      $("#tSub").textContent = lei(t.subtotal);
      $("#tDiscRow").hidden = !t.discount;
      $("#tDisc").textContent = `−${lei(t.discount)}`;
      $("#tDiscCode").textContent = Cart.promo ? `(${Cart.promo})` : "";
      $("#tDel").textContent = t.delivery ? lei(t.delivery) : "Gratuită";
      $("#tTotal").textContent = lei(t.total);
      $("#checkoutTotal").textContent = lei(t.total);

      const after = t.subtotal - t.discount;
      const left = Math.max(0, DELIVERY.freeOver - after);
      $("#freeText").innerHTML = left
        ? `Mai adaugă <strong>${lei(Math.ceil(left))}</strong> pentru livrare gratuită`
        : `🎉 Ai livrare <strong>gratuită</strong>!`;
      $("#freeFill").style.width = `${Math.min(100, (after / DELIVERY.freeOver) * 100)}%`;
    },
  };

  /* ======================================================== MENIU */
  const Menu = {
    state: { cat: "toate", query: "", sort: "popular", sizes: {} },

    init() {
      this.renderFilters();
      $("#filters").addEventListener("click", (e) => {
        const b = e.target.closest("[data-cat]");
        if (!b) return;
        this.state.cat = b.dataset.cat;
        this.renderFilters();
        this.render();
      });
      $("#search").addEventListener("input", debounce((e) => { this.state.query = e.target.value; this.render(); }, 120));
      $("#sort").addEventListener("change", (e) => { this.state.sort = e.target.value; this.render(); });

      // Delegare de evenimente: un singur listener pentru toate cardurile
      $("#menuGrid").addEventListener("click", (e) => {
        const sizeBtn = e.target.closest("[data-size]");
        if (sizeBtn) {
          const card = sizeBtn.closest(".card");
          this.state.sizes[card.dataset.id] = sizeBtn.dataset.size;
          this.updateCard(card);
          return;
        }
        const add = e.target.closest(".add-btn");
        if (add) this.addToCart(add.closest(".card").dataset.id, add);
      });
      this.render();
    },

    renderFilters() {
      $("#filters").innerHTML = CATEGORIES.map((c) => {
        const n = c.id === "toate" ? MENU.length : MENU.filter((p) => p.tags.includes(c.id)).length;
        const sel = this.state.cat === c.id;
        return `<button class="chip" role="tab" aria-selected="${sel}" data-cat="${c.id}">${c.label}<span class="chip__n">${n}</span></button>`;
      }).join("");
    },

    /** Textul în care căutăm: nume + descriere + numele ingredientelor. */
    haystack(p) {
      return norm([p.name, p.desc, ...p.pizza.toppings.map((t) => TOPPINGS[t]?.label || "")].join(" "));
    },

    visible() {
      const q = norm(this.state.query.trim());
      let list = MENU.filter((p) => (this.state.cat === "toate" || p.tags.includes(this.state.cat)) && (!q || this.haystack(p).includes(q)));
      const by = {
        "price-asc": (a, b) => a.price - b.price,
        "price-desc": (a, b) => b.price - a.price,
        name: (a, b) => a.name.localeCompare(b.name, "ro"),
      }[this.state.sort];
      if (by) list = [...list].sort(by);
      return list;
    },

    /** Evidențiază potrivirea căutării în numele pizzei. */
    highlight(name) {
      const q = norm(this.state.query.trim());
      if (!q) return escapeHtml(name);
      const i = norm(name).indexOf(q);
      if (i < 0) return escapeHtml(name);
      return escapeHtml(name.slice(0, i)) + `<mark>${escapeHtml(name.slice(i, i + q.length))}</mark>` + escapeHtml(name.slice(i + q.length));
    },

    render() {
      const list = this.visible();
      $("#menuEmpty").hidden = list.length > 0;
      $("#menuGrid").innerHTML = list
        .map((p, idx) => {
          const size = this.state.sizes[p.id] || "M";
          return `
          <article class="card" data-id="${p.id}" style="animation-delay:${idx * 45}ms">
            ${p.badge ? `<span class="card__badge">${p.badge}</span>` : ""}
            <div class="card__art">${PizzaRenderer.render(p.pizza, { seed: p.id, label: `Pizza ${p.name}` })}</div>
            <div class="card__head">
              <h3>${this.highlight(p.name)}</h3>
              <span class="card__price">${lei(priceFor(p.price, size))}</span>
            </div>
            <div class="card__tags">${p.tags.map((t) => `<span class="tag tag--${t}">${TAG_LABELS[t]}</span>`).join("")}</div>
            <p class="card__desc">${p.desc}</p>
            <div class="card__foot">
              <div class="sizes" role="group" aria-label="Mărime">
                ${SIZES.map((s) => `<button type="button" data-size="${s.id}" aria-pressed="${s.id === size}" title="${s.label} · ${s.cm} cm">${s.cm} cm</button>`).join("")}
              </div>
              <button class="add-btn" type="button" aria-label="Adaugă ${p.name} în coș">+</button>
            </div>
          </article>`;
        })
        .join("");
    },

    /** Actualizare punctuală (fără re-randarea întregii grile) la schimbarea mărimii. */
    updateCard(card) {
      const p = MENU.find((m) => m.id === card.dataset.id);
      const size = this.state.sizes[p.id];
      $$("[data-size]", card).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.size === size)));
      $(".card__price", card).textContent = lei(priceFor(p.price, size));
    },

    addToCart(id, btn) {
      const p = MENU.find((m) => m.id === id);
      const size = this.state.sizes[id] || "M";
      Cart.add({ key: `${id}|${size}`, id, name: p.name, size, unit: priceFor(p.price, size), pizza: p.pizza, seed: p.id });
      CartUI.bump();
      toast(`${p.name} (${sizeById(size).cm} cm) adăugată în coș`, "🍕");
      btn.classList.add("added");
      btn.textContent = "✓";
      setTimeout(() => { btn.classList.remove("added"); btn.textContent = "+"; }, 1100);
    },
  };

  /* ======================================================== CONSTRUCTOR */
  const Builder = {
    BASE: 28,
    MAX: 6,
    CHEESE: [
      { label: "Fără", price: 0 },
      { label: "Normală", price: 0 },
      { label: "Dublă", price: 5 },
    ],
    NAMES: ["Il Capolavoro", "La Ricorsiva", "L'Algoritmo", "Il Teorema", "La Sinfonia", "Il Compilatore", "La Bella Sorpresa", "Il Prototipo", "La Funzione Pura", "Il Debugger"],
    state: { size: "M", sauce: "tomato", cheese: 1, toppings: [] },

    init() {
      $("#builderSizes").innerHTML = SIZES.map(
        (s) => `<label><input type="radio" name="bsize" value="${s.id}" ${s.id === "M" ? "checked" : ""}><span>${s.label}<small>${s.cm} cm</small></span></label>`
      ).join("");
      $("#builderSauces").innerHTML = Object.entries(SAUCES)
        .map(([k, s]) => `<label><input type="radio" name="bsauce" value="${k}" ${k === "tomato" ? "checked" : ""}><span>${s.label.split(" ")[0]}<small>${s.price ? `+${s.price} lei` : "inclus"}</small></span></label>`)
        .join("");
      $("#builderToppings").innerHTML = Object.entries(TOPPINGS)
        .map(([k, t]) => `<label class="topping"><input type="checkbox" value="${k}"><span>${t.label}<small>+${t.price}</small></span></label>`)
        .join("");

      const form = $("#builderForm");
      form.addEventListener("change", () => this.readForm());
      $("#builderCheese").addEventListener("input", () => this.readForm());
      form.addEventListener("submit", (e) => { e.preventDefault(); this.addToCart(); });
      $("#builderRandom").addEventListener("click", () => this.randomize());
      $("#builderReset").addEventListener("click", () => this.apply({ size: "M", sauce: "tomato", cheese: 1, toppings: [] }));

      this.apply({ size: "M", sauce: "tomato", cheese: 1, toppings: ["mozz", "basil"] });
    },

    readForm() {
      const form = $("#builderForm");
      this.state = {
        size: form.bsize.value,
        sauce: form.bsauce.value,
        cheese: Number($("#builderCheese").value),
        toppings: $$("#builderToppings input:checked").map((i) => i.value),
      };
      this.update();
    },

    /** Sincronizează formularul cu o stare dată (folosit de reset / random). */
    apply(state) {
      const form = $("#builderForm");
      form.bsize.value = state.size;
      form.bsauce.value = state.sauce;
      $("#builderCheese").value = state.cheese;
      $$("#builderToppings input").forEach((i) => (i.checked = state.toppings.includes(i.value)));
      this.readForm();
    },

    randomize() {
      const keys = Object.keys(TOPPINGS);
      // Fisher–Yates: amestecare uniformă, apoi alegem primele n
      for (let i = keys.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [keys[i], keys[j]] = [keys[j], keys[i]];
      }
      const sauces = Object.keys(SAUCES);
      this.apply({
        size: this.state.size,
        sauce: sauces[Math.floor(Math.random() * sauces.length)],
        cheese: 1 + Math.round(Math.random()),
        toppings: keys.slice(0, 2 + Math.floor(Math.random() * 3)),
      });
    },

    unitPrice() {
      const s = this.state;
      const base = this.BASE + SAUCES[s.sauce].price + this.CHEESE[s.cheese].price + s.toppings.reduce((sum, t) => sum + TOPPINGS[t].price, 0);
      return priceFor(base, s.size);
    },

    /** Nume determinist pentru combinație: aceleași ingrediente → același nume. */
    name() {
      if (!this.state.toppings.length) return "Pizza ta";
      const h = PizzaRenderer.hash([this.state.sauce, ...[...this.state.toppings].sort()].join());
      return this.NAMES[h % this.NAMES.length];
    },

    pizzaCfg() {
      return { sauce: this.state.sauce, cheese: this.state.cheese, toppings: this.state.toppings };
    },

    update() {
      const s = this.state;
      $("#builderPizza").innerHTML = PizzaRenderer.render(this.pizzaCfg());
      $("#builderPrice").textContent = lei(this.unitPrice());
      $("#builderName").textContent = this.name();
      $("#cheeseLabel").textContent = this.CHEESE[s.cheese].label;
      $("#toppingCount").textContent = `(${s.toppings.length}/${this.MAX})`;
      const parts = [SAUCES[s.sauce].label, `mozzarella ${this.CHEESE[s.cheese].label.toLowerCase()}`, ...s.toppings.map((t) => TOPPINGS[t].label.toLowerCase())];
      $("#builderSummary").textContent = `${sizeById(s.size).cm} cm · ${parts.join(", ")}`;

      // Limităm numărul de toppinguri: dezactivăm restul când s-a atins maximul
      const full = s.toppings.length >= this.MAX;
      $$("#builderToppings input").forEach((i) => (i.disabled = full && !i.checked));
    },

    addToCart() {
      const s = this.state;
      const sig = `${s.sauce}.${s.cheese}.${[...s.toppings].sort().join("+")}`;
      const details = [SAUCES[s.sauce].label, ...s.toppings.map((t) => TOPPINGS[t].label)].join(", ");
      Cart.add({
        key: `custom:${sig}|${s.size}`,
        id: "custom",
        name: this.name() === "Pizza ta" ? "Pizza personalizată" : this.name(),
        size: s.size,
        unit: this.unitPrice(),
        pizza: this.pizzaCfg(),
        details,
      });
      CartUI.bump();
      toast(`${this.name()} a intrat la cuptor (în coș)`, "🔥");
    },
  };

  /* ======================================================== CHECKOUT */
  const Checkout = {
    RULES: {
      name: (v) => (v.trim().length >= 3 ? "" : "Introdu numele complet (minim 3 caractere)."),
      phone: (v) => (/^(\+?40|0)7\d{8}$/.test(v.replace(/[\s.\-()]/g, "")) ? "" : "Număr de mobil invalid (ex: 0722 123 456)."),
      address: (v) => (v.trim().length >= 8 ? "" : "Adresa pare incompletă."),
    },
    timers: [],

    init() {
      const dlg = $("#checkout");
      const form = $("#checkoutForm");

      // Pre-completăm datele de la comanda anterioară (dacă există)
      const saved = store.get("fv-customer", {});
      Object.entries(saved).forEach(([k, v]) => form.elements[k] && (form.elements[k].value = v));

      form.addEventListener("input", (e) => {
        if (this.RULES[e.target.name] && e.target.closest(".field").classList.contains("has-error")) this.validateField(e.target);
      });
      form.addEventListener("focusout", (e) => this.RULES[e.target.name] && e.target.value && this.validateField(e.target));
      form.addEventListener("submit", (e) => { e.preventDefault(); this.submit(); });

      dlg.addEventListener("click", (e) => {
        if (e.target === dlg || e.target.closest("[data-close-modal]")) dlg.close();
      });
      dlg.addEventListener("close", () => this.reset());
    },

    validateField(input) {
      const msg = this.RULES[input.name](input.value);
      const field = input.closest(".field");
      field.classList.toggle("has-error", !!msg);
      field.classList.toggle("is-valid", !msg);
      input.setAttribute("aria-invalid", String(!!msg));
      $(".field-error", field).textContent = msg;
      return !msg;
    },

    open() {
      if (!Cart.items.length) return toast("Coșul este gol", "🛒");
      $("#checkout").showModal();
    },

    submit() {
      const form = $("#checkoutForm");
      const inputs = Object.keys(this.RULES).map((k) => form.elements[k]);
      const results = inputs.map((i) => this.validateField(i));
      if (results.includes(false)) {
        inputs[results.indexOf(false)].focus();
        return;
      }
      const data = Object.fromEntries(new FormData(form));
      store.set("fv-customer", { name: data.name, phone: data.phone, address: data.address });

      const total = Cart.totals().total;
      const order = `FV-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      const eta = new Date(Date.now() + 30 * 60000).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" });

      $("#sName").textContent = data.name.trim().split(/\s+/)[0];
      $("#sOrder").textContent = order;
      $("#sEta").textContent = `${eta} · ${lei(total)}`;
      $("#checkoutForm-wrap").hidden = true;
      $("#checkoutSuccess").hidden = false;
      Cart.clear();
      this.track();
    },

    /** Simulează progresul comenzii pas cu pas. */
    track() {
      const steps = $$("#tracker li");
      steps.forEach((s) => s.classList.remove("done", "current"));
      steps.forEach((s, i) => {
        this.timers.push(setTimeout(() => {
          steps.forEach((x, j) => {
            x.classList.toggle("done", j < i || (i === steps.length - 1 && j === i));
            x.classList.toggle("current", j === i && i < steps.length - 1);
          });
        }, i * 2200 + 400));
      });
    },

    reset() {
      this.timers.forEach(clearTimeout);
      this.timers = [];
      if (!$("#checkoutSuccess").hidden) {
        $("#checkoutForm-wrap").hidden = false;
        $("#checkoutSuccess").hidden = true;
        $("#fNotes").value = "";
      }
    },
  };

  /* ======================================================== CARUSEL */
  const Carousel = {
    i: 0,
    timer: null,
    init() {
      this.track = $("#carouselTrack");
      this.n = this.track.children.length;
      $("#carouselDots").innerHTML = Array.from({ length: this.n }, (_, k) => `<button aria-label="Recenzia ${k + 1}" data-i="${k}"></button>`).join("");
      $("#carouselDots").addEventListener("click", (e) => e.target.dataset.i && this.go(Number(e.target.dataset.i)));
      $("#prevQuote").addEventListener("click", () => this.go(this.i - 1));
      $("#nextQuote").addEventListener("click", () => this.go(this.i + 1));

      // Swipe pe ecrane tactile
      let x0 = null;
      this.track.addEventListener("pointerdown", (e) => (x0 = e.clientX));
      this.track.addEventListener("pointerup", (e) => {
        if (x0 === null) return;
        const dx = e.clientX - x0;
        if (Math.abs(dx) > 40) this.go(this.i + (dx < 0 ? 1 : -1));
        x0 = null;
      });

      const root = $("#carousel");
      root.addEventListener("mouseenter", () => this.stop());
      root.addEventListener("mouseleave", () => this.start());
      root.addEventListener("focusin", () => this.stop());
      this.go(0);
      this.start();
    },
    go(k) {
      this.i = (k + this.n) % this.n; // modulo circular: după ultima revine la prima
      this.track.style.transform = `translateX(-${this.i * 100}%)`;
      $$("#carouselDots button").forEach((b, j) => b.setAttribute("aria-current", String(j === this.i)));
    },
    start() { if (!reducedMotion) { this.stop(); this.timer = setInterval(() => this.go(this.i + 1), 6000); } },
    stop() { clearInterval(this.timer); },
  };

  /* ======================================================== NEWSLETTER */
  const Newsletter = {
    init() {
      $("#newsletter").addEventListener("submit", (e) => {
        e.preventDefault();
        const input = $("#nlEmail");
        const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.value.trim());
        $("#nlError").textContent = ok ? "" : "Adresa de email nu este validă.";
        if (ok) {
          toast("Te-ai abonat! Prima ofertă vine vineri.", "📬");
          input.value = "";
        }
      });
    },
  };

  /* ======================================================== APARIȚIE LA SCROLL */
  const Reveal = {
    init() {
      const els = $$(".reveal");
      if (!("IntersectionObserver" in window) || reducedMotion) return els.forEach((e) => e.classList.add("is-visible"));
      const io = new IntersectionObserver(
        (entries) => entries.forEach((en) => {
          if (en.isIntersecting) { en.target.classList.add("is-visible"); io.unobserve(en.target); }
        }),
        { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
      );
      els.forEach((e) => io.observe(e));
    },
  };

  /* ======================================================== PORNIRE */
  document.addEventListener("DOMContentLoaded", () => {
    $("#year").textContent = new Date().getFullYear();
    [Theme, Nav, Hours, Hero, Counters, Menu, Builder, CartUI, Checkout, Carousel, Newsletter, Reveal].forEach((m) => m.init());
  });
})();
