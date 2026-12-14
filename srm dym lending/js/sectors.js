(() => {
  const select = document.querySelector("#business-sector");
  if (!select) return;
  const key = "post-business-sector";
  try {
    const saved = localStorage.getItem(key);
    if ([...select.options].some((option) => option.value === saved && !option.disabled)) select.value = saved;
    else select.value = "hospitality";
  } catch {}
  select.addEventListener("change", () => {
    try { localStorage.setItem(key, select.value); } catch {}
  });
})();
