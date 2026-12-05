// Record actual calls made by the page controller in the UI tests.
const directions = ["stop", "up", "down", "left", "right"];

function traceReceiver(receiver, trace) {
  return {
    openSession(id, now) {
      const result = receiver.openSession(id, now);
      trace.push(`O ${now} ${result ? id : 0}`);
      return result;
    },
    receive(packet, now) {
      const result = receiver.receive(packet, now);
      const { session, seq, direction, power } = packet;
      trace.push(`R ${now} ${session} ${seq} ${directions.indexOf(direction)} ${Math.round(power * 100)} ${+result}`);
      return result;
    },
    sample(now) {
      const output = receiver.sample(now);
      trace.push(`S ${now} ${directions.indexOf(output.direction)} ${Math.round(output.power * 100)} ${+receiver.expired}`);
      return output;
    },
    stop() {
      trace.push("H");
      receiver.stop();
    },
    get expired() { return receiver.expired; },
  };
}

module.exports = { traceReceiver };
