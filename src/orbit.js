import { formationTurn } from "./formation.js";
import { preparePortrait } from "./framing.js";
import { clamp } from "./geometry.js";
export function setupOrbit(world, canvas, getState) {
  const view = {
    id: 0,
    hero: 0,
    boss: 5,
    creature: 10,
    finishEntry() {
      view.walkIn = null;
      document.querySelector("#page")?.classList.remove("entering-hero");
    },
    init(id) {
      view.finishEntry();
      if (id >= 0 && id < 5) view.hero = id;
      else if (id >= 5 && id < 10) view.boss = id;
      else if (id >= 10) view.creature = id;
      Object.assign(view, {
        id,
        turn: id < 0 ? 0 : id === 16 || id === 19 ? -0.84 : -0.24,
        hold: 4,
        elapsed: 0,
        running: false,
        walk: 0,
        pitch: id < 0 ? 0.11 : id === 17 ? 0.46 : 0.103,
        close: 1,
        swing: 0,
        framing: 0,
        resume: 0,
        slot: 4,
        combo: 0,
        auto: true,
        rate: 1,
        paused: false,
        step: 0,
        time: null,
        panX: 0,
        panY: 0,
      });
    },
    controls(action) {
      view.finishEntry();
      if (action === "next") {
        view.paused = true;
        view.step += 1 / 30;
      } else if (action === "pause") view.paused = !view.paused;
      else if (action === "normal" || action === "slow") {
        view.rate = action === "slow" ? 0.25 : 1;
        view.paused = false;
      }
      for (const button of document.querySelectorAll(".motion-dial button")) {
        const kind = button.dataset.act.split(":")[1];
        if (kind === "next") continue;
        const on =
          kind === "pause"
            ? view.paused
            : kind === "normal"
              ? view.rate === 1
              : view.rate === 0.25;
        button.setAttribute("aria-pressed", String(on));
        if (kind === "pause")
          button.lastChild.textContent = view.paused ? "继续" : "定格";
      }
    },
    // All gallery clocks share the same timeline. Camera input stays live
    // while the figure, cloth, eyes, firelight and spell systems are held.
    draw(now, elapsed) {
      const dt = view.paused ? view.step : elapsed * view.rate;
      view.step = 0;
      view.time = (view.time ?? now / 1000 - dt) + dt;
      if (view.walkIn) {
        const step = view.walkIn;
        step.age += dt;
        if (step.age < 1.045) {
          const tilt = step.tilt + (0.103 - step.tilt) * Math.min(1, step.age);
          world.inspect(
            -1,
            step.spin,
            tilt,
            step.zoom,
            view.time,
            0,
            null,
            0,
            false,
            false,
            0,
            {
              dt,
              active: view.hero,
              age: step.age,
              closeUp: true,
              footstep: step.footstep,
            },
          );
          return;
        }
        view.finishEntry();
      }
      if (view.auto && !orbit) {
        view.hold = Math.max(0, view.hold - dt);
        if (!view.hold) {
          view.elapsed += dt;
          view.turn =
            view.id < 0
              ? formationTurn(view.elapsed)
              : -0.24 + Math.sin(view.elapsed * 0.295) * 0.565;
        }
      }
      view.swing = Math.max(0, view.swing - dt);
      if (view.running) view.walk += dt * 216;
      world.inspect(
        view.id,
        view.turn,
        view.pitch,
        view.close,
        view.time,
        view.swing,
        view.running ? view.walk : null,
        view.slot,
        false,
        !!document.querySelector("#page.unframed"),
        preparePortrait(view, dt),
        {
          dt,
          combo: view.combo,
          dx: view.panX * view.close,
          dy: view.panY * view.close,
        },
      );
    },
  };
  let orbit = null;
  if (!world) return view;
  view.reset = () => {
    view.finishEntry();
    view.panX = view.panY = 0;
    view.close = 1;
    view.auto = true;
    view.elapsed = 0;
    view.hold = 4;
    view.turn = view.id < 0 ? 0 : [16, 19].includes(view.id) ? -0.84 : -0.24;
    view.pitch = view.id < 0 ? 0.11 : view.id === 17 ? 0.46 : 0.103;
  };
  function control(e, rotate, amount, reset) {
    const { mode } = getState();
    if (!["fight", "inspect"].includes(mode)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (mode === "fight") {
      if (reset) world.reset();
      else {
        world.spin += rotate;
        world.magnify = clamp(world.magnify * amount, 0.67, 2.75);
      }
    } else {
      view.finishEntry();
      view.auto = false;
      view.turn -= rotate;
      view.close = clamp(view.close * amount, 0.72, 5.1);
      if (reset) view.reset();
    }
  }
  document.addEventListener(
    "wheel",
    (e) =>
      control(
        e,
        0,
        Math.exp(
          -clamp(e.deltaY * (e.deltaMode ? 18 : 1) * 0.0016, -0.31, 0.31),
        ),
      ),
    { passive: false },
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        ![
          "BracketLeft",
          "BracketRight",
          "Backslash",
          "Minus",
          "Equal",
        ].includes(e.code)
      )
        return;
      const k = e.code;
      control(
        e,
        k === "BracketLeft" ? -0.18 : k === "BracketRight" ? 0.18 : 0,
        k === "Equal" ? 1.12 : k === "Minus" ? 1 / 1.12 : 1,
        k === "Backslash",
      );
    },
    true,
  );
  document.addEventListener(
    "pointerdown",
    (e) => {
      const { mode } = getState();
      if (
        !e.target.closest("button") &&
        ((mode === "inspect" && e.button === 0) ||
          (mode === "fight" &&
            e.target === canvas &&
            (e.button === 1 || (e.altKey && e.button === 0))))
      ) {
        orbit = {
          x: e.clientX,
          y: e.clientY,
          mode,
          distance: 0,
          pan: e.shiftKey,
        };
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  document.addEventListener(
    "pointermove",
    (e) => {
      if (!orbit) return;
      let { scale, mode } = getState();
      if (mode !== orbit.mode) {
        orbit = null;
        return;
      }
      let x = (e.clientX - orbit.x) / scale,
        y = (e.clientY - orbit.y) / scale;
      if (mode === "inspect") {
        if (Math.abs(x) + Math.abs(y) > 1) view.finishEntry();
        if (orbit.pan) {
          view.panX = clamp(view.panX + x / view.close, -690, 690);
          view.panY = clamp(view.panY + y / view.close, -790, 380);
        } else {
          view.turn += x * 0.009;
          view.pitch = clamp(view.pitch + y * 0.006, -0.15, 1.19);
        }
        view.auto = false;
      } else {
        world.spin -= x * 0.006;
        world.tilt = clamp(world.tilt + y * 0.004, -0.43, 0.62);
      }
      orbit.distance += Math.hypot(x, y);
      orbit.x = e.clientX;
      orbit.y = e.clientY;
      e.stopImmediatePropagation();
    },
    true,
  );
  for (let name of ["blur", "pointercancel", "pointerup"])
    window.addEventListener(
      name,
      (e) => {
        if (
          name === "pointerup" &&
          orbit?.mode === "inspect" &&
          orbit.distance < 4
        ) {
          const page = document.querySelector("#page");
          if (page.classList.contains("unframed"))
            page.classList.remove("unframed");
          else if (view.id === -1) {
            const { scale } = getState(),
              box = document.querySelector("main").getBoundingClientRect();
            const id = world.heroAt({
              x: (e.clientX - box.left) / scale,
              y: (e.clientY - box.top) / scale,
            });
            if (id >= 0)
              page
                .querySelector(
                  'button.company-name[data-act="look:' + id + '"]',
                )
                ?.click();
          }
        }
        orbit = null;
      },
      true,
    );
  return view;
}
