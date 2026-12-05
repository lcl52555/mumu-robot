/* mumu V0.0 simulator control. No hardware I/O. */
(function (root) {
  "use strict";
  const DIRECTIONS = new Set(["up", "down", "left", "right"]);
  const STOP = Object.freeze({ direction: "stop", power: 0 });
  const LINK_TIMEOUT_MS = 500;

  function makeIntent(direction, power) {
    if (!DIRECTIONS.has(direction) || !Number.isFinite(power) || power <= 0) return STOP;
    return Object.freeze({ direction, power: Math.min(power, 1) });
  }

  function createController() {
    let state = "ready", locked = false, lostAt = 0, current = STOP;
    function stop() { current = STOP; }
    function toggleEmergency() { stop(); locked = !locked; }
    function toggleLink(now) {
      if (state === "ready") { lostAt = now; state = "pending"; }
      else { state = "ready"; stop(); }
    }
    function update(now, direction, power) {
      if (state === "pending" && now - lostAt >= LINK_TIMEOUT_MS) {
        state = "offline";
        stop();
      }
      if (locked || state === "offline") stop();
      else if (state === "ready") current = makeIntent(direction, power);
      return current;
    }
    return { stop, toggleLink, toggleEmergency, update,
      get state() { return state; }, get locked() { return locked; } };
  }
  root.MumuControl = Object.freeze({ createController, makeIntent, LINK_TIMEOUT_MS });
})(globalThis);
