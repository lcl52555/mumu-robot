/* mumu: browser-only simulation. No hardware I/O. */
(function (root) {
  "use strict";
  const DIRECTIONS = new Set(["up", "down", "left", "right"]);
  const STOP = Object.freeze({ direction: "stop", power: 0 });
  const LINK_TIMEOUT_MS = 500;

  function makeIntent(direction, power) {
    if (!DIRECTIONS.has(direction) || !Number.isFinite(power) || power <= 0) return STOP;
    return Object.freeze({ direction, power: Math.min(power, 1) });
  }

  // The receiver uses local monotonic time; packets carry no trusted timestamp.
  function createReceiver() {
    let session = null, lastSeq = 0, lastAccepted = null, expired = false, current = STOP;
    function openSession(id, now = null) {
      if (!Number.isSafeInteger(id) || id < 1 || (session !== null && id <= session)) return false;
      session = id;
      lastSeq = 0;
      lastAccepted = now;
      expired = false;
      current = STOP;
      return true;
    }
    function sample(now) {
      if (!Number.isFinite(now) || now < 0 || (lastAccepted !== null && now < lastAccepted)) return STOP;
      if (lastAccepted !== null && now - lastAccepted >= LINK_TIMEOUT_MS) {
        expired = true;
        current = STOP;
      }
      return current;
    }
    function receive(packet, now) {
      // Expiry is evaluated before a new packet can extend the session.
      sample(now);
      if (!Number.isFinite(now) || now < 0 || (lastAccepted !== null && now < lastAccepted) ||
          expired || session === null || !packet || packet.session !== session ||
          !Number.isSafeInteger(packet.seq) || packet.seq <= lastSeq) return false;
      const { direction, power } = packet;
      const validStop = direction === "stop" && power === 0;
      const validMove = DIRECTIONS.has(direction) && Number.isFinite(power) && power > 0 && power <= 1;
      if (!validStop && !validMove) return false;
      lastSeq = packet.seq;
      lastAccepted = now;
      current = validStop ? STOP : makeIntent(direction, power);
      return true;
    }
    return { openSession, receive, sample, stop() { current = STOP; }, get expired() { return expired; } };
  }

  function createController({ receiver = createReceiver(), now = 0 } = {}) {
    let state = "ready", locked = false, lostAt = 0, session = 1, seq = 0;
    receiver.openSession(session, now);
    function stop() { receiver.stop(); }
    function toggleEmergency() { stop(); locked = !locked; }
    function toggleLink(now) {
      if (state === "ready") { lostAt = now; state = "pending"; }
      else {
        session += 1; seq = 0;
        receiver.openSession(session, now);
        state = "ready";
      }
    }
    function update(now, direction, power) {
      if (state === "ready") {
        // A suspended or delayed page must reconnect, not reuse a timed-out command.
        receiver.sample(now);
        if (receiver.expired) {
          state = "offline";
          return STOP;
        }
        const intent = locked ? STOP : makeIntent(direction, power);
        receiver.receive({ session, seq: ++seq, ...intent }, now);
      }
      const current = receiver.sample(now);
      if (state === "pending" && (receiver.expired || now - lostAt >= LINK_TIMEOUT_MS)) {
        state = "offline";
        stop();
        return STOP;
      }
      return locked ? STOP : current;
    }
    return { stop, toggleLink, toggleEmergency, update,
      get state() { return state; }, get locked() { return locked; } };
  }
  root.MumuControl = Object.freeze({ createController, createReceiver, makeIntent, LINK_TIMEOUT_MS });
})(globalThis);
