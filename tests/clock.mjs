// Move only the animation clock and send player inputs to the offline build.
export async function installClock(p, hero) {
  await p.addInitScript((h) => {
    const melee = h === 0 || h === 2;
    // Repeat a complete campaign with the same world, drops and spell visuals.
    let state = 70500412 + h * 631;
    Math.random = () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 4294967296;
    };
    let ticks = [],
      sim = 0,
      count = 0;
    window.requestAnimationFrame = (cb) => {
      ticks.push(cb);
      return ticks.length;
    };
    function step() {
      let queue = ticks;
      ticks = [];
      sim += 100;
      for (let f of queue) f(sim);
    }
    window.clickAct = (a) => {
      let el = Array.from(
        document.querySelectorAll('button[data-act="' + a + '"]'),
      ).find((x) => x.getClientRects().length);
      if (!el)
        throw Error(
          "Button unavailable " +
            a +
            " in " +
            document.querySelector("main").dataset.screen,
        );
      el.click();
    };
    const send = (event, code) =>
      window.dispatchEvent(new KeyboardEvent(event, { code }));
    window.tap = (k) => {
      send("keydown", k);
      send("keyup", k);
    };
    window.fightFor = (n) => {
      const main = document.querySelector("main");
      for (
        let i = 0;
        i < 10 * n && main.dataset.screen === "fight";
        i++, count++
      ) {
        if (i === 0) send("keydown", "KeyJ");
        const arena = !document.querySelector("#bossbar").hidden;
        if (count % 2 === 0) {
          const cmd = ["KeyQ", "KeyR", "KeyF", "KeyE"][(count / 2) % 4];
          if (!melee || cmd !== "KeyE" || arena) tap(cmd);
        }
        if (count % 7 === 1) {
          const s = document
            .querySelector(".life .orbnum")
            .innerText.split(" / ");
          if (+s[0] < +s[1] * 0.58) tap("Digit1");
        }
        if (arena && melee && document.querySelector("#bossbar.urgent")) {
          // Dodge on the same sub-0.3 second telegraph that the player sees.
          tap("Space");
        }
        if (arena && !melee) {
          // Circle the arena, staying in casting range. Dodge when turning.
          const k = Math.floor(count / 14) % 4;
          const keys = ["KeyA", "KeyW", "KeyD", "KeyS"];
          for (let j = 0; j < 4; j++)
            send(j === k ? "keydown" : "keyup", keys[j]);
          if (count % 14 === 0) tap("Space");
        }
        step();
      }
      for (let k of ["KeyJ", "KeyA", "KeyW", "KeyS", "KeyD"]) send("keyup", k);
      return {
        state: main.dataset.screen,
        health: document.querySelector(".life .orbnum")?.innerText,
        time: sim,
      };
    };
  }, hero);
}
