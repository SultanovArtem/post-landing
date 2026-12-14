/* ---------- Продающие элементы: калькулятор потерь, появление блоков, липкая кнопка на телефоне ---------- */
(() => {
  const $ = (s) => document.querySelector(s);
  const money = new Intl.NumberFormat("ru-RU");
  const fmt = (n) => `${money.format(Math.round(n))} ₸`;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Калькулятор потерь: сравнивает потери с ценой тарифа «Бизнес» (берётся из js/products.js).
  const form = $("#calc-form");
  if (form) {
    const plans = window.PRODUCTS ?? [];
    const plan = plans.find((p) => p.featured) ?? plans[0];
    const num = (name) => Math.max(0, Number(form.elements[name].value) || 0);
    const update = () => {
      const pct = num("pct");
      const revenue = num("check") * num("count") * num("days");
      const loss = revenue * pct / 100;
      $("#calc-pct-out").textContent = `${String(pct).replace(".", ",")}%`;
      $("#calc-revenue").textContent = fmt(revenue);
      $("#calc-loss").textContent = fmt(loss);
      const verdict = $("#calc-verdict");
      if (!plan || !revenue) { verdict.textContent = ""; return; }
      const share = (plan.price / revenue * 100).toFixed(1).replace(".", ",");
      verdict.textContent = loss > plan.price
        ? `Тариф «${plan.name}» стоит ${fmt(plan.price)} в месяц — это ${share}% выручки. Если вернуть хотя бы часть потерь, он окупается.`
        : `Тариф «${plan.name}» стоит ${fmt(plan.price)} в месяц — это ${share}% выручки.`;
    };
    form.addEventListener("input", update);
    update();
  }

  // «Возможности»: видны три карточки, остальные выезжают как барабаны каждые 5 секунд.
  // Можно листать вручную: кнопки ▲ ▼, свайп влево/вправо на телефоне, стрелки клавиатуры на кнопках.
  const featureGrid = document.querySelector(".feature-grid");
  const cards = featureGrid ? [...featureGrid.children] : [];
  if (cards.length > 3) {
    const SLOTS = 3, PERIOD = 3000, STAGGER = 220;
    const n = cards.length;
    const mod = (i) => ((i % n) + n) % n;
    featureGrid.classList.add("is-slots");
    featureGrid.replaceChildren();
    const slots = Array.from({ length: SLOTS }, (_, i) => {
      const slot = document.createElement("div");
      slot.className = "feature-slot";
      const items = cards.map((card) => { const c = card.cloneNode(true); c.setAttribute("aria-hidden", "true"); slot.append(c); return c; });
      featureGrid.append(slot);
      return { items, current: i };
    });

    // Панель управления под карточками.
    const bar = document.createElement("div");
    bar.className = "slot-controls";
    bar.innerHTML = `
      <span class="slot-hint slot-hint-left" aria-hidden="true">Нажми <b>→</b></span>
      <button type="button" class="slot-btn" data-dir="-1" aria-label="Предыдущие возможности"><svg viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg></button>
      <div class="slot-progress" aria-hidden="true"><i></i></div>
      <span class="slot-count" aria-live="polite"></span>
      <button type="button" class="slot-btn" data-dir="1" aria-label="Следующие возможности"><svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></button>
      <span class="slot-hint slot-hint-right" aria-hidden="true"><b>←</b> Нажми</span>`;
    featureGrid.after(bar);
    const progress = bar.querySelector(".slot-progress i");
    const counter = bar.querySelector(".slot-count");

    const show = (slot, index, dir) => {
      const prev = slot.items[slot.current];
      const next = slot.items[mod(index)];
      if (prev === next) return;
      prev.classList.remove("is-active", "is-leave", "is-leave-down");
      prev.setAttribute("aria-hidden", "true");
      if (dir) {
        prev.classList.add(dir > 0 ? "is-leave" : "is-leave-down");
        setTimeout(() => prev.classList.remove("is-leave", "is-leave-down"), 800);
        next.classList.remove("is-leave", "is-leave-down");
        if (dir < 0) { next.classList.add("from-top"); void next.offsetWidth; next.classList.remove("from-top"); }
      }
      next.classList.add("is-active");
      next.removeAttribute("aria-hidden");
      slot.current = mod(index);
    };

    let step = 0, paused = false, timer = 0, started = 0, left = PERIOD;
    const label = () => {
      const nums = slots.map((_, i) => mod(step * SLOTS + i) + 1);
      counter.textContent = `${nums.join(", ")} из ${n}`;
    };
    const go = (dir) => {
      step += dir;
      slots.forEach((slot, i) => {
        const delay = (dir > 0 ? i : SLOTS - 1 - i) * STAGGER;
        setTimeout(() => show(slot, step * SLOTS + i, dir), delay);
      });
      label();
      schedule(PERIOD);
    };
    const restartBar = (ms) => {
      progress.style.transition = "none";
      progress.style.transform = `scaleX(${1 - ms / PERIOD})`;
      void progress.offsetWidth;
      if (!paused && !reduced) { progress.style.transition = `transform ${ms}ms linear`; progress.style.transform = "scaleX(1)"; }
    };
    function schedule(ms) {
      clearTimeout(timer);
      left = ms; started = Date.now();
      restartBar(ms);
      if (!paused) timer = setTimeout(() => go(1), ms);
    }
    const pause = () => {
      if (paused) return;
      paused = true; clearTimeout(timer);
      left = Math.max(0, left - (Date.now() - started));
      restartBar(left);
    };
    const resume = () => { if (!paused) return; paused = false; schedule(left || PERIOD); };

    slots.forEach((slot, i) => { slot.items[i].classList.add("is-active"); slot.items[i].removeAttribute("aria-hidden"); });
    label();
    schedule(PERIOD);

    bar.addEventListener("click", (e) => {
      const btn = e.target.closest(".slot-btn");
      if (!btn) return;
      paused = false;
      go(Number(btn.dataset.dir));
    });
    featureGrid.addEventListener("mouseenter", pause);
    featureGrid.addEventListener("mouseleave", resume);
    featureGrid.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); go(1); }
      if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    });
    featureGrid.tabIndex = 0;
    featureGrid.setAttribute("aria-label", "Возможности. Листайте стрелками или кнопками под карточками");
    document.addEventListener("visibilitychange", () => (document.hidden ? pause() : resume()));

    // Свайп на телефоне: влево — следующие, вправо — предыдущие.
    let sx = 0, sy = 0;
    featureGrid.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    featureGrid.addEventListener("touchend", (e) => {
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) { paused = false; go(dx < 0 ? 1 : -1); }
    }, { passive: true });
  }

  // Плавное появление карточек при прокрутке. Без JS или с «уменьшить движение» всё видно сразу.
  if (!reduced && "IntersectionObserver" in window) {
    const targets = document.querySelectorAll(".reveal, .reveal-group > *:not(.feature-slot), .feature-slot, .step, .role-grid article, .calc-box");
    document.documentElement.classList.add("js-reveal");
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
    }, { rootMargin: "0px 0px -8% 0px" });
    targets.forEach((t, i) => { t.style.setProperty("--d", `${(i % 3) * 80}ms`); io.observe(t); });
  }

  // «Живая» выручка в макете первого экрана.
  const counter = document.querySelector("[data-count]");
  if (counter && !reduced) {
    let value = Number(counter.dataset.count);
    setInterval(() => {
      value += [2400, 3500, 4800, 6000, 1800][Math.floor(Math.random() * 5)];
      counter.textContent = fmt(value);
      counter.classList.remove("bump"); void counter.offsetWidth; counter.classList.add("bump");
    }, 3200);
  }

  // Липкая кнопка на телефоне: появляется после первого экрана и прячется у тарифов и в конце страницы.
  const bar = $("#sticky-cta");
  const hero = $(".landing-hero");
  if (bar && hero) {
    const price = $("#price");
    const final = $(".final-cta");
    const check = () => {
      const pastHero = hero.getBoundingClientRect().bottom < 0;
      const inView = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; };
      const show = pastHero && !inView(price) && !inView(final);
      bar.hidden = !show;
      document.body.classList.toggle("has-sticky", show);
    };
    addEventListener("scroll", check, { passive: true });
    addEventListener("resize", check);
    check();
  }
})();
