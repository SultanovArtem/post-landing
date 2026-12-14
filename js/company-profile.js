(() => {
  const crm = document.documentElement.hasAttribute("data-company-crm");
  const read = (key) => {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  };

  function refresh() {
    let owner;
    try { owner = window.konturOwner || localStorage.getItem("dym-landing-session"); } catch { return; }
    if (!owner) return;
    const account = read("dym-landing-accounts")?.[owner];
    const stored = read("kontur-company-profile");
    const profile = account
      ? { owner, name: account.name ?? "", venue: account.venue ?? "" }
      : stored?.owner === owner ? stored : null;
    if (!profile) return;

    if (crm && account && JSON.stringify(profile) !== JSON.stringify(stored)) {
      try { localStorage.setItem("kontur-company-profile", JSON.stringify(profile)); } catch {}
    }
    for (const node of document.querySelectorAll("[data-company-name]")) {
      const text = profile.venue || "POST";
      if (node.textContent !== text) node.textContent = text;
    }
    for (const node of document.querySelectorAll("[data-owner-name]")) {
      const text = node.hasAttribute("data-owner-caption") ? `Владелец · ${profile.name}` : profile.name;
      if (node.textContent !== text) node.textContent = text;
      node.hidden = !profile.name;
    }
    if (crm) {
      const section = document.querySelector("#section-title")?.textContent.trim() || "Заказы";
      const title = `${section} — ${profile.venue || "POST"}`;
      if (document.title !== title) document.title = title;
    }
  }

  document.addEventListener("DOMContentLoaded", refresh);
  document.addEventListener("post-profile-change", refresh);
  document.querySelector(".navigation")?.addEventListener("click", refresh);
  window.addEventListener("focus", refresh);
  window.addEventListener("storage", (event) => {
    if (["dym-landing-accounts", "kontur-company-profile", null].includes(event.key)) refresh();
  });
  refresh();
})();
