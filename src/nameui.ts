// 存档命名弹层：用真正的 <input> 唤起手机软键盘，避免在画布上无法输入中文。
export function askSaveName(
  title: string,
  initial: string,
  validate: (name: string) => string | null,
): Promise<string | null> {
  return new Promise((resolve) => {
    const modal = document.getElementById("nameModal");
    const input = document.getElementById("saveNameInput") as HTMLInputElement | null;
    const titleEl = document.getElementById("nameTitle");
    const errEl = document.getElementById("nameError");
    const ok = document.getElementById("saveNameOk");
    const cancel = document.getElementById("saveNameCancel");
    if (!modal || !input || !titleEl || !errEl || !ok || !cancel) { resolve(initial.trim() || "新存档"); return; }
    titleEl.textContent = title;
    input.value = initial;
    errEl.textContent = "";
    let done = false;
    const close = (value: string | null) => {
      if (done) return;
      done = true;
      modal.classList.add("hidden");
      input.onkeydown = null;
      modal.onkeydown = null;
      ok.onclick = null;
      cancel.onclick = null;
      input.oninput = null;
      resolve(value);
    };
    const submit = () => {
      const value = input.value.trim();
      const err = validate(value);
      if (err) {
        errEl.textContent = err;
        input.focus();
        return;
      }
      close(value);
    };
    ok.onclick = submit;
    cancel.onclick = () => close(null);
    input.oninput = () => { errEl.textContent = ""; };
    input.onkeydown = (e) => {
      if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); submit(); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(null); }
    };
    modal.onkeydown = (e) => e.stopPropagation();
    modal.classList.remove("hidden");
    window.setTimeout(() => { try { input.focus(); input.select(); } catch { /* ignore */ } }, 30);
  });
}
