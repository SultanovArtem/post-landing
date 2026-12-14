// Поле «секретного» ввода без type="password": на экране точки, настоящее значение хранится в памяти.
// Так браузер не считает поле паролем и не предлагает «Сохранить пароль?».
function maskInput(field, { filter = (text) => text, max = 64 } = {}) {
  if (field._mask) return field._mask;
  const native = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  let real = "";
  let visible = false;
  field.type = "text";
  field.setAttribute("autocomplete", "off");
  field.setAttribute("autocapitalize", "off");
  field.setAttribute("autocorrect", "off");
  field.setAttribute("data-lpignore", "true");
  field.setAttribute("data-1p-ignore", "true");
  field.setAttribute("data-form-type", "other");
  field.spellcheck = false;
  field.removeAttribute("maxlength");
  const render = (caret) => {
    native.set.call(field, visible ? real : "•".repeat(real.length));
    if (caret != null && document.activeElement === field) field.setSelectionRange(caret, caret);
  };
  Object.defineProperty(field, "value", {
    get: () => real,
    set: (next) => { real = filter(String(next ?? "")).slice(0, max); render(); },
    configurable: true,
  });
  field.addEventListener("paste", (event) => {
    if (!event.clipboardData) return;
    event.preventDefault();
    const start = field.selectionStart ?? real.length;
    const end = field.selectionEnd ?? real.length;
    const insert = filter(event.clipboardData.getData("text"));
    real = (real.slice(0, start) + insert + real.slice(end)).slice(0, max);
    render(Math.min(start + insert.length, real.length));
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
  field.addEventListener("beforeinput", (event) => {
    if (event.isComposing) return;
    const start = field.selectionStart ?? real.length;
    const end = field.selectionEnd ?? real.length;
    let from = start;
    let to = end;
    let insert = "";
    const type = event.inputType;
    if (type === "insertText" || type === "insertFromPaste" || type === "insertReplacementText" || type === "insertFromDrop") {
      insert = filter(event.data ?? event.dataTransfer?.getData("text") ?? "");
    } else if (type === "deleteContentBackward") {
      if (start === end) from = Math.max(0, start - 1);
    } else if (type === "deleteContentForward") {
      if (start === end) to = Math.min(real.length, end + 1);
    } else if (!type.startsWith("delete")) {
      return;
    }
    event.preventDefault();
    real = (real.slice(0, from) + insert + real.slice(to)).slice(0, max);
    render(Math.min(from + insert.length, real.length));
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
  // form.reset() сбрасывает только видимое значение — очищаем и настоящее.
  field.form?.addEventListener("reset", () => setTimeout(() => { real = ""; render(); }));
  field._mask = {
    get visible() { return visible; },
    setVisible(next) { visible = Boolean(next); render(); },
  };
  return field._mask;
}

(() => {
  const config = window.SITE_CONFIG ?? {};
  const products = window.PRODUCTS ?? [];
  const money = new Intl.NumberFormat("ru-RU");
  const fmt = (n) => `${money.format(n)} ₸`;
  const $ = (selector) => document.querySelector(selector);

  $("#year").textContent = new Date().getFullYear();

  for (const node of document.querySelectorAll("[data-config]")) {
    const value = config[node.dataset.config];
    if (value) node.textContent = value;
  }
  for (const link of document.querySelectorAll("[data-config-link]")) {
    const key = link.dataset.configLink;
    const value = config[key];
    if (!value) continue;
    link.textContent = value;
    link.href = key === "phone" ? `tel:${value}` : value;
  }

  // Мобильное меню
  const toggle = $("#nav-toggle");
  const nav = $("#site-nav");
  const setNav = (open) => {
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
  };
  toggle.addEventListener("click", () => setNav(!nav.classList.contains("is-open")));
  nav.addEventListener("click", (event) => { if (event.target.closest("a")) setNav(false); });

  // Прайс
  const list = $("#products");
  const chips = $("#chips");
  let activeCategory = "all";

  function renderProducts() {
    const visible = products.filter((p) => activeCategory === "all" || p.category === activeCategory);
    list.replaceChildren(...visible.map((product) => {
      const li = document.createElement("li");
      li.className = "product" + (product.featured ? " is-featured" : "");
      const body = document.createElement("div");
      body.className = "product-body";
      if (product.featured) {
        const badge = document.createElement("span");
        badge.className = "product-badge";
        badge.textContent = "Популярный";
        body.append(badge);
      }
      const name = document.createElement("h3");
      name.textContent = product.name;
      body.append(name);
      if (product.tagline) {
        const tagline = document.createElement("p");
        tagline.className = "product-tagline";
        tagline.textContent = product.tagline;
        body.append(tagline);
      }
      const priceRow = document.createElement("div");
      priceRow.className = "product-pricing";
      const price = document.createElement("strong");
      price.className = "product-price";
      price.textContent = fmt(product.price);
      priceRow.append(price);
      if (product.period) {
        const period = document.createElement("span");
        period.className = "product-period";
        period.textContent = product.period;
        priceRow.append(period);
      }
      body.append(priceRow);
      if (/месяц/.test(product.period ?? "")) {
        const daily = document.createElement("p");
        daily.className = "product-daily";
        daily.textContent = `≈ ${money.format(Math.round(product.price / 30))} ₸ в день`;
        body.append(daily);
      }
      if (product.description) {
        const text = document.createElement("p");
        text.className = "product-desc";
        text.textContent = product.description;
        body.append(text);
      }
      if (product.features?.length) {
        const features = document.createElement("ul");
        features.className = "product-features";
        for (const feature of product.features) {
          const item = document.createElement("li");
          item.textContent = feature;
          features.append(item);
        }
        body.append(features);
      }
      const buy = document.createElement("button");
      buy.type = "button";
      buy.className = "btn product-buy";
      buy.textContent = "Подключить";
      buy.addEventListener("click", () => openOrder(product));
      li.append(body, buy);
      return li;
    }));
  }

  function renderChips() {
    const categories = [...new Set(products.map((p) => p.category).filter(Boolean))];
    chips.hidden = categories.length < 2;
    if (chips.hidden) return;
    chips.replaceChildren(...["all", ...categories].map((category) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = category === "all" ? "Все" : category;
      button.setAttribute("aria-pressed", String(category === activeCategory));
      button.addEventListener("click", () => { activeCategory = category; renderChips(); renderProducts(); });
      return button;
    }));
  }

  const initPasswordInput = (input) => maskInput(input, { max: 64 });
  const setPasswordVisible = (input, visible) => input._mask?.setVisible(visible);
  const isPasswordVisible = (input) => Boolean(input._mask?.visible);

  // Аккаунты: вход только по номеру телефона и паролю. Пароль хранится в виде хэша.
  const ACCOUNTS_KEY = "dym-landing-accounts";
  const SESSION_KEY = "dym-landing-session";
  const normalizePhone = (value) => {
    let digits = String(value ?? "").replace(/\D/g, "");
    if (digits.length === 11 && digits[0] === "8") digits = `7${digits.slice(1)}`;
    if (digits.length === 10) digits = `7${digits}`;
    return digits;
  };
  function readAccounts() {
    try {
      const value = JSON.parse(localStorage.getItem(ACCOUNTS_KEY));
      return value && typeof value === "object" ? value : {};
    } catch {
      return {};
    }
  }
  async function hashPassword(salt, password) {
    const input = `${salt}:${password}`;
    if (globalThis.crypto?.subtle) {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
      return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    }
    let h = 5381;
    for (const ch of input) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0;
    return `x${h.toString(16)}`;
  }
  async function verifyPassword(account, password) {
    if (typeof account.hash !== "string" || typeof account.salt !== "string") return false;
    if (account.hash.startsWith("x")) {
      let hash = 5381;
      for (const char of `${account.salt}:${password}`) {
        hash = ((hash << 5) + hash + char.charCodeAt(0)) >>> 0;
      }
      return `x${hash.toString(16)}` === account.hash;
    }
    if (!globalThis.crypto?.subtle) {
      throw new Error("Для входа откройте сайт через localhost или HTTPS в том браузере, где сохранён аккаунт.");
    }
    return (await hashPassword(account.salt, password)) === account.hash;
  }

  const getSession = () => { try { return localStorage.getItem(SESSION_KEY); } catch { return null; } };
  const SESSION_AT_KEY = "dym-landing-session-at";
  function setSession(phoneKey) {
    try {
      if (phoneKey) {
        localStorage.setItem(SESSION_KEY, phoneKey);
        localStorage.setItem(SESSION_AT_KEY, String(Date.now()));
      } else {
        localStorage.removeItem(SESSION_KEY);
        localStorage.removeItem(SESSION_AT_KEY);
      }
    } catch {}
    renderAccountButton();
  }
  const loginButton = $("#login-open");
  function renderAccountButton() {
    const account = readAccounts()[getSession()];
    $("#login-open-label").textContent = account ? `Профиль · ${account.name}` : "Войти в аккаунт";
    loginButton.setAttribute("aria-label", account ? `Профиль: ${account.name}` : "Войти в аккаунт");
    // Когда вход выполнен, ссылка на тарифы в шапке не нужна.
    const plansLink = document.querySelector('.site-nav a[href="#price"]');
    if (plansLink) plansLink.hidden = Boolean(account);
  }

  // Письмо на почту владельца: ФИО, телефон, тариф, дата (пароль не отправляется).
  async function sendAccountEmail(account) {
    if (!config.notifyEmail) return false;
    const plan = products.find((item) => item.id === account.plan);
    const planLabel = plan ? `${plan.name} — ${fmt(plan.price)}${plan.period ? ` ${plan.period}` : ""}` : "—";
    try {
      const response = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(config.notifyEmail)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        keepalive: true,
        body: JSON.stringify({
          _subject: "Новый аккаунт — POST",
          _template: "table",
          _captcha: "false",
          "ФИО": account.name,
          "Заведение": account.venue || "Не указано",
          "Сфера бизнеса": account.sector || "Не указана",
          "Телефон": account.phone,
          "Тариф": planLabel,
          "Дата создания": account.createdAt
            ? new Date(account.createdAt).toLocaleString("ru-RU", { timeZone: "Asia/Almaty" })
            : "раньше (дата не сохранена)",
        }),
      });
      const result = await response.json().catch(() => ({}));
      // Пока почта не подтверждена в FormSubmit, письмо не доставляется — считаем неотправленным.
      return response.ok && String(result.success) === "true" && !/activat/i.test(String(result.message ?? ""));
    } catch {
      return false;
    }
  }
  function markNotified(phoneKey) {
    try {
      const accounts = readAccounts();
      if (!accounts[phoneKey]) return;
      accounts[phoneKey].notified = true;
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
    } catch {}
  }
  // Все аккаунты, о которых владельцу ещё не отправлено письмо, уходят при открытии сайта.
  async function sendPendingAccounts() {
    if (!config.notifyEmail) return;
    for (const [phoneKey, account] of Object.entries(readAccounts())) {
      if (account.notified) continue;
      if (await sendAccountEmail(account)) markNotified(phoneKey);
      else break; // почта не подтверждена или нет сети — попробуем в следующий раз
    }
  }

  // Заявка на подключение выбранного тарифа (без корзины)
  const dialog = $("#order");
  const checkout = $("#checkout");
  const status = $("#checkout-status");
  let selected = null;

  function openOrder(product) {
    selected = product;
    $("#order-plan-name").textContent = product.name;
    $("#order-plan-price").textContent = fmt(product.price);
    $("#order-plan-period").textContent = product.period ? ` ${product.period}` : "";
    status.textContent = "";
    status.className = "form-status";
    if (!dialog.open) dialog.showModal();
    checkout.elements.name.focus();
  }
  const passwordInput = checkout.elements.password;
  const passwordToggle = $("#password-toggle");
  initPasswordInput(passwordInput);
  passwordToggle.addEventListener("click", () => {
    const show = !isPasswordVisible(passwordInput);
    setPasswordVisible(passwordInput, show);
    passwordToggle.textContent = show ? "Скрыть" : "Показать";
    passwordToggle.setAttribute("aria-pressed", String(show));
    passwordToggle.setAttribute("aria-label", show ? "Скрыть пароль" : "Показать пароль");
  });
  $("#order-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });

  checkout.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.className = "form-status";
    if (!selected) return;
    if (!checkout.checkValidity()) {
      status.textContent = checkout.elements.password.validity.tooShort
        ? "Пароль должен быть не короче 6 символов."
        : "Заполните название бизнеса, ФИО, номер телефона и пароль.";
      status.classList.add("is-error");
      return;
    }
    const data = Object.fromEntries(new FormData(checkout));
    data.password = passwordInput.value;
    if (!String(data.venue ?? "").trim()) {
      status.textContent = "Укажите название бизнеса.";
      status.classList.add("is-error");
      return;
    }
    const phoneKey = normalizePhone(data.phone);
    if (phoneKey.length < 11) {
      status.textContent = "Укажите номер телефона полностью, например +7 700 000 00 00.";
      status.classList.add("is-error");
      return;
    }
    const accounts = readAccounts();
    if (accounts[phoneKey]) {
      status.textContent = "Этот номер уже зарегистрирован. Закройте окно и нажмите «Войти в аккаунт».";
      status.classList.add("is-error");
      return;
    }
    try {
      const salt = crypto.randomUUID?.() ?? String(Math.random());
      accounts[phoneKey] = { sector: document.querySelector("#business-sector").selectedOptions[0].textContent, venue: data.venue.trim(), name: data.name.trim(), phone: data.phone.trim(), salt, hash: await hashPassword(salt, data.password), plan: selected.id, createdAt: new Date().toISOString() };
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
    } catch {
      status.textContent = "Не удалось создать аккаунт. Проверьте доступ к хранилищу браузера.";
      status.classList.add("is-error");
      return;
    }
    setSession(phoneKey);
    const text = [
      "Новая заявка — POST",
      `Тариф: ${selected.name} — ${fmt(selected.price)}${selected.period ? ` ${selected.period}` : ""}`,
      `ФИО: ${data.name}`,
      `Заведение: ${data.venue.trim()}`,
      `Сфера бизнеса: ${document.querySelector("#business-sector").selectedOptions[0].textContent}`,
      `Телефон: ${data.phone}`,
    ].filter(Boolean).join("\n");

    // Данные нового аккаунта уходят на почту владельца (без пароля).
    if (config.notifyEmail) {
      const ok = await Promise.race([
        sendAccountEmail(accounts[phoneKey]),
        new Promise((resolve) => setTimeout(() => resolve(false), 4000)),
      ]);
      if (ok) markNotified(phoneKey);
    }

    if (config.whatsapp) {
      window.open(`https://wa.me/${config.whatsapp}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    }
    if (config.paymentUrl) {
      window.open(config.paymentUrl, "_blank", "noopener");
    }
    checkout.reset();
    setPasswordVisible(passwordInput, false);
    passwordToggle.textContent = "Показать";
    dialog.close();
    // После покупки открывается страница, где владелец даёт доступ сотрудникам.
    location.href = "access.html";
  });

  // Плашка «Войти в профиль» внизу экрана: висит не дольше 5 минут после входа
  const PROFILE_BAR_MS = 5 * 60 * 1000;
  const profileBar = $("#profile-bar");
  let profileBarTimer = 0;

  function syncProfileBar() {
    clearTimeout(profileBarTimer);
    const account = readAccounts()[getSession()];
    let startedAt = 0;
    try { startedAt = Number(localStorage.getItem(SESSION_AT_KEY)) || 0; } catch {}
    const left = PROFILE_BAR_MS - (Date.now() - startedAt);
    if (!account || left <= 0) {
      profileBar.hidden = true;
      return;
    }
    const parts = String(account.name ?? "").trim().split(/\s+/);
    const first = parts[1] ?? parts[0];
    $("#profile-bar-title").textContent = first ? `${first}, вы вошли в аккаунт` : "Вы вошли в аккаунт";
    profileBar.hidden = false;
    profileBarTimer = setTimeout(syncProfileBar, left);
  }
  $("#profile-bar-close").addEventListener("click", () => {
    clearTimeout(profileBarTimer);
    profileBar.hidden = true;
  });

  // Вход в аккаунт
  const loginDialog = $("#login");
  const loginForm = $("#login-form");
  const loginStatus = $("#login-status");
  const loginPassword = loginForm.elements.password;
  const loginToggle = $("#login-password-toggle");

  loginButton.addEventListener("click", () => {
    if (getSession() && readAccounts()[getSession()]) {
      location.href = "access.html";
      return;
    }
    loginStatus.textContent = "";
    loginStatus.className = "form-status";
    loginDialog.showModal();
    loginForm.elements.phone.focus();
  });
  $("#login-close").addEventListener("click", () => loginDialog.close());
  loginDialog.addEventListener("click", (event) => { if (event.target === loginDialog) loginDialog.close(); });
  $("#login-to-plans").addEventListener("click", () => loginDialog.close());
  initPasswordInput(loginPassword);
  loginToggle.addEventListener("click", () => {
    const show = !isPasswordVisible(loginPassword);
    setPasswordVisible(loginPassword, show);
    loginToggle.textContent = show ? "Скрыть" : "Показать";
    loginToggle.setAttribute("aria-pressed", String(show));
    loginToggle.setAttribute("aria-label", show ? "Скрыть пароль" : "Показать пароль");
  });
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginStatus.className = "form-status is-error";
    if (!loginForm.checkValidity()) {
      loginStatus.textContent = "Введите номер телефона и пароль.";
      return;
    }
    const phoneKey = normalizePhone(loginForm.elements.phone.value);
    const account = readAccounts()[phoneKey];
    if (!account) {
      loginStatus.textContent = "Аккаунт с таким номером не найден в этом браузере. Откройте тот же адрес сайта и браузер, где проходила регистрация.";
      return;
    }
    let ok = false;
    try {
      ok = await verifyPassword(account, loginPassword.value);
    } catch (error) {
      loginStatus.textContent = error.message;
      return;
    }
    if (!ok) {
      loginStatus.textContent = "Неверный номер или пароль.";
      loginPassword.value = "";
      loginPassword.focus();
      return;
    }
    loginForm.reset();
    setPasswordVisible(loginPassword, false);
    loginToggle.textContent = "Показать";
    setSession(phoneKey);
    loginDialog.close();
    location.href = "access.html";
  });

  window.addEventListener("storage", (event) => {
    if ([SESSION_KEY, ACCOUNTS_KEY, null].includes(event.key)) {
      renderAccountButton();
      syncProfileBar();
    }
  });

  renderAccountButton();
  syncProfileBar();
  sendPendingAccounts();
  renderChips();
  renderProducts();
})();
