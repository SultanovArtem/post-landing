(() => {
  const config = window.SITE_CONFIG ?? {};
  const $ = (selector) => document.querySelector(selector);
  const ACCOUNTS_KEY = "dym-landing-accounts";
  const SESSION_KEY = "dym-landing-session";
  const ACCESS_KEY = "dym-landing-access";

  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  };
  const phoneKey = (() => { try { return localStorage.getItem(SESSION_KEY); } catch { return null; } })();
  const account = phoneKey ? read(ACCOUNTS_KEY, {})[phoneKey] : null;

  $("#logout").addEventListener("click", () => {
    try { localStorage.removeItem(SESSION_KEY); localStorage.removeItem("dym-landing-session-at"); } catch {}
    location.href = "index.html";
  });

  if (!account) {
    $("#logout").hidden = true;
    $("#access-guard").hidden = false;
    return;
  }

  $("#access-content").hidden = false;
  $("#access-name").textContent = `· ${account.name}`;
  const owner = $("#access-owner");
  owner.textContent = account.name;
  owner.hidden = false;
  $("#access-crm").href = config.crmUrl || "#";

  const editOwner = $("#edit-owner");
  const editor = $("#owner-editor");
  const editorForm = $("#owner-editor-form");
  const editorStatus = $("#owner-editor-status");
  editOwner.hidden = false;
  editOwner.addEventListener("click", () => {
    const current = read(ACCOUNTS_KEY, {})[phoneKey];
    if (!current || localStorage.getItem(SESSION_KEY) !== phoneKey) {
      location.reload();
      return;
    }
    editorForm.elements.ownerName.value = current.name ?? "";
    editorForm.elements.companyName.value = current.venue ?? "";
    editorStatus.textContent = "";
    editor.showModal();
  });
  $("#owner-editor-cancel").addEventListener("click", () => editor.close());
  editorForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = editorForm.elements.ownerName.value.trim();
    const venue = editorForm.elements.companyName.value.trim();
    if (!name || !venue) {
      editorStatus.textContent = "Заполните имя владельца и название компании.";
      return;
    }
    try {
      const accounts = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) ?? "{}");
      if (!accounts[phoneKey] || localStorage.getItem(SESSION_KEY) !== phoneKey) {
        editorStatus.textContent = "Войдите в аккаунт заново.";
        return;
      }
      accounts[phoneKey] = { ...accounts[phoneKey], name, venue };
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
      Object.assign(account, { name, venue });
      owner.textContent = name;
      $("#access-name").textContent = `· ${name}`;
      document.dispatchEvent(new Event("post-profile-change"));
      editor.close();
    } catch {
      editorStatus.textContent = "Не удалось сохранить изменения. Попробуйте ещё раз.";
    }
  });

  window.addEventListener("storage", (event) => {
    if (event.key !== ACCOUNTS_KEY) return;
    const latest = read(ACCOUNTS_KEY, {})[phoneKey];
    if (!latest) return;
    Object.assign(account, latest);
    owner.textContent = latest.name;
    $("#access-name").textContent = `· ${latest.name}`;
  });

  const storeKey = `${ACCESS_KEY}:${phoneKey}`;
  let people = read(storeKey, []);
  if (!Array.isArray(people)) people = [];
  const save = () => {
    try { localStorage.setItem(storeKey, JSON.stringify(people)); return true; } catch { return false; }
  };

  const form = $("#access-form");
  const status = $("#access-status");
  const list = $("#access-list");
  const codeInput = form.elements.code;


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

  const digitsOnly = (text) => text.replace(/\D/g, "");
  const codeMask = maskInput(codeInput, { filter: digitsOnly, max: 8 });
  codeInput.removeAttribute("pattern");
  codeInput.minLength = 4;
  const toggle = $("#code-toggle");
  toggle.addEventListener("click", () => {
    const show = !codeMask.visible;
    codeMask.setVisible(show);
    toggle.setAttribute("aria-pressed", String(show));
    toggle.textContent = show ? "Скрыть" : "Показать";
    toggle.setAttribute("aria-label", show ? "Скрыть код" : "Показать код");
  });

  const node = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  };

  function render() {
    $("#access-count").textContent = String(people.length);
    $("#access-empty").hidden = people.length > 0;
    list.replaceChildren(...people.map((person) => {
      const row = node("li", "access-row");
      row.append(node("span", "access-avatar", person.name.trim()[0]?.toUpperCase() ?? "?"));
      const info = node("div", "access-info");
      const code = node("span", "access-code", "•".repeat(person.code.length));
      info.append(node("strong", "", person.name), node("span", "access-role", person.role === "hookah" ? "Кальянный мастер" : person.role === "waiter" ? "Официант" : (person.position ?? "Администратор")), code);
      const reveal = node("button", "access-btn", "Показать код");
      reveal.type = "button";
      reveal.addEventListener("click", () => {
        const open = code.dataset.open === "1";
        code.dataset.open = open ? "" : "1";
        code.textContent = open ? "•".repeat(person.code.length) : person.code;
        reveal.textContent = open ? "Показать код" : "Скрыть код";
      });
      const remove = node("button", "access-btn is-danger", "Убрать доступ");
      remove.type = "button";
      remove.addEventListener("click", () => {
        if (!window.confirm(`Убрать доступ у «${person.name}»?`)) return;
        people = people.filter((item) => item.id !== person.id);
        save();
        render();
        status.className = "form-status is-ok";
        status.textContent = `Доступ у «${person.name}» убран.`;
      });
      row.append(info, reveal, remove);
      return row;
    }));
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    status.className = "form-status is-error";
    const name = form.elements.name.value.trim();
    const code = codeInput.value.trim();
    if (!name) { status.textContent = "Укажите имя сотрудника."; form.elements.name.focus(); return; }
    if (!/^\d{4,8}$/.test(code)) { status.textContent = "Код должен состоять из 4–8 цифр."; codeInput.focus(); return; }
    if (people.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
      status.textContent = "Сотрудник с таким именем уже есть."; return;
    }
    if (people.some((item) => item.code === code)) {
      status.textContent = "Этот код уже выдан другому сотруднику. Придумайте другой."; codeInput.focus(); return;
    }
    people.push({ id: crypto.randomUUID?.() ?? String(Date.now()), name, code, role: "admin", position: form.elements.role.value === "manager" ? "Управляющий" : "Администратор" });
    if (!save()) {
      people.pop();
      status.textContent = "Не удалось сохранить. Проверьте доступ к хранилищу браузера.";
      return;
    }
    form.reset();
    codeMask.setVisible(false);
    toggle.setAttribute("aria-pressed", "false");
    toggle.textContent = "Показать";
    render();
    status.className = "form-status is-ok";
    status.textContent = `Доступ выдан: ${name}. Он может войти по своему коду в приложении заказов (pos.html) — передайте ему код.`;
    form.elements.name.focus();
  });

  render();
})();
