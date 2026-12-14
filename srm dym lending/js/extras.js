/* ---------- Дополнения сайта: демо-ссылка, контакты, отзывы, кнопка WhatsApp (всё берётся из js/config.js) ---------- */
(() => {
  const cfg = window.SITE_CONFIG ?? {};
  const $ = (s) => document.querySelector(s);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };

  // Если зашли по старой ссылке, где сессия осталась «demo», возвращаем настоящую.
  try {
    if (localStorage.getItem("dym-landing-session") === "demo") {
      const prev = localStorage.getItem("dym-demo-prev");
      if (prev) localStorage.setItem("dym-landing-session", prev); else localStorage.removeItem("dym-landing-session");
      localStorage.removeItem("dym-demo-prev");
    }
  } catch {}

  // «Смотреть демо»: открываем CRM с готовыми тестовыми данными. Нужен запуск через сервер (не file://).
  const crm = (cfg.crmUrl || "/").replace(/\/?$/, "/");
  for (const a of document.querySelectorAll("[data-demo]")) {
    a.href = `${crm}?demo=1`;
    if (location.protocol === "file:") a.addEventListener("click", (e) => { e.preventDefault(); window.alert("Демо открывается через сервер CRM: запустите «python3 app.py» и откройте сайт по адресу http://127.0.0.1:8000/site/"); });
  }

  // Контакты: показываем только заполненные поля.
  const grid = $("#contact-grid");
  if (grid) {
    const wa = String(cfg.whatsapp || "").replace(/\D/g, "");
    const tel = String(cfg.phone || "").replace(/[^\d+]/g, "");
    const items = [
      cfg.phone && ["Телефон", cfg.phone, tel ? `tel:${tel}` : ""],
      wa && ["WhatsApp", "Написать в WhatsApp", `https://wa.me/${wa}?text=${encodeURIComponent("Здравствуйте! Хочу подключить CRM POST.")}`],
      cfg.telegram && ["Telegram", "Написать в Telegram", cfg.telegram],
      cfg.instagram && ["Instagram", "Открыть профиль", cfg.instagram],
      cfg.publicEmail && ["Почта", cfg.publicEmail, `mailto:${cfg.publicEmail}`],
      cfg.address && ["Адрес", cfg.address, ""],
      cfg.hours && ["Часы работы", cfg.hours, ""],
    ].filter(Boolean);
    if (!items.length) {
      const empty = el("p", "contact-empty", "Контакты скоро появятся. Пока оставьте заявку на тариф — мы свяжемся с вами сами.");
      const link = el("a", "btn btn-small", "Выбрать тариф"); link.href = "#price"; link.style.marginLeft = "12px";
      empty.append(link);
      grid.append(empty);
    }
    for (const [name, value, href] of items) {
      const card = el(href ? "a" : "div", "contact-card");
      if (href) { card.href = href; if (href.startsWith("http")) { card.target = "_blank"; card.rel = "noopener"; } }
      card.append(el("span", "", name), el("strong", "", value));
      grid.append(card);
    }
    if (wa) {
      const float = el("a", "wa-float", "WhatsApp");
      float.href = `https://wa.me/${wa}?text=${encodeURIComponent("Здравствуйте! Хочу подключить CRM POST.")}`;
      float.target = "_blank"; float.rel = "noopener"; float.setAttribute("aria-label", "Написать в WhatsApp");
      document.body.append(float);
    }
  }

  // Отзывы: только настоящие, из config.reviews. Пока список пуст — секция и ссылка в меню скрыты.
  const reviews = Array.isArray(cfg.reviews) ? cfg.reviews.filter((r) => r && r.text) : [];
  if (reviews.length) {
    const box = $("#review-grid");
    for (const r of reviews) {
      const q = el("blockquote");
      q.append(el("p", "", r.text));
      const f = el("footer");
      f.append(el("strong", "", r.name || "Клиент"), document.createTextNode([r.role, r.place].filter(Boolean).join(" · ")));
      q.append(f);
      box.append(q);
    }
    $("#reviews").hidden = false;
    $("#nav-reviews").hidden = false;
  }
})();
