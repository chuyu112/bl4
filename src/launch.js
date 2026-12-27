// macOS only. This small script runs while the two deferred scripts load.
(() => {
  const boot = document.getElementById("boot");
  const label = boot.querySelector("em");
  const bar = boot.querySelector("div");
  const decoded = bar.querySelector("i");
  const fill = document.createElement("i");
  decoded.hidden = true;
  decoded.style.display = "none";
  fill.style.transition = "width .12s linear";
  bar.append(fill);
  bar.setAttribute("role", "progressbar");
  bar.setAttribute("aria-label", "载入游戏");
  const report = (phase) => {
    if (window.launchReport)
      window.webkit.messageHandlers.game.postMessage("boot " + phase);
  };
  let slow = false,
    done = false;
  function step(phase, pct) {
    if (done) return;
    fill.style.width = pct + "%";
    bar.setAttribute("aria-valuenow", String(pct));
    label.textContent =
      phase + "  ·  " + pct + "%" + (slow ? "　点击重试" : "");
  }
  const observe = new MutationObserver(() => {
    const pct = parseFloat(decoded.style.width) || 0;
    if (pct) step("正在载入场景与角色", 50 + Math.floor(0.5 * pct));
  });
  observe.observe(decoded, { attributes: true, attributeFilter: ["style"] });
  function retry() {
    boot.onclick = () => location.reload();
    boot.tabIndex = 0;
    boot.style.cursor = "pointer";
    boot.onkeydown = (e) => {
      if (e.key === "Enter") location.reload();
    };
  }
  const timer = setTimeout(() => {
    slow = true;
    if (!done) {
      label.textContent = "加载用时较长，继续等待或点击重试";
      retry();
    }
  }, 12000);
  function finish() {
    done = true;
    clearTimeout(timer);
    observe.disconnect();
    window.removeEventListener("error", onError, true);
    for (const script of sources) script.removeEventListener("load", onScript);
  }
  function fail() {
    if (done) return;
    finish();
    report("failed");
    if (!boot.isConnected) document.body.appendChild(boot);
    label.textContent = "游戏载入失败，点击重试";
    retry();
  }
  function onError(event) {
    if (event.target === window || event.target.tagName === "SCRIPT") fail();
  }
  function onScript(event) {
    if (done) return;
    const filename = event.target.getAttribute("src");
    if (filename === "media.js") {
      report("media");
      step("正在初始化引擎", 32);
    }
    if (filename !== "engine.js") return;
    if (!window.gameLoaded) return fail();
    step("正在载入场景与角色", 50);
    report("engine");
    window.gameLoaded.then(() => {
      const main = document.querySelector("main");
      if (main.dataset.ready !== "yes") return fail();
      finish();
      report("ready " + main.dataset.screen + " " + main.dataset.engine);
      if (window.launchReport)
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const canvas = document.getElementById("realm");
            report(
              [
                "frame",
                main.dataset.screen,
                main.dataset.engine,
                document.visibilityState,
                canvas.width + "x" + canvas.height,
                document.querySelectorAll(".company-name").length,
              ].join(" "),
            );
          }),
        );
    }, fail);
  }
  window.addEventListener("error", onError, true);
  const sources = document.querySelectorAll("script[defer][src]");
  for (const script of sources) {
    script.addEventListener("load", onScript, { once: true });
    script.addEventListener("error", fail, { once: true });
  }
  report("splash");
  step("正在读取本地素材", 6);
})();
