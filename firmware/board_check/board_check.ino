#include <Arduino.h>
#include "safety_gate.h"

// USB-only bench check; no GPIO, motor drivers, batteries, or network.
namespace {
mumu::SafetyGate gate;
enum class Phase { Wait, Watch, Done };
Phase phase = Phase::Wait;
std::uint32_t started, last_report, session, elapsed;
bool passed = false;
const char* failure = nullptr;
constexpr mumu::Motion move_test{mumu::Direction::Forward, 25};

bool stopped() {
    return gate.output().direction == mumu::Direction::Stop && gate.output().percent == 0;
}

void print_report() {
    if (passed) {
        Serial.print("PASS: boot stop, watchdog, reconnect and emergency latch; watchdog_ms=");
        Serial.println(static_cast<unsigned long>(elapsed));
    } else {
        Serial.print("FAIL: ");
        Serial.println(failure);
    }
}

void finish(const char* reason, std::uint32_t now) {
    gate.emergency_stop();
    passed = reason == nullptr;
    failure = reason;
    phase = Phase::Done;
    last_report = now;
    print_report();
}
}

void setup() {
    Serial.begin(115200);
    started = static_cast<std::uint32_t>(millis());
}

void loop() {
    const auto now = static_cast<std::uint32_t>(millis());
    if (phase == Phase::Wait && now - started >= 1000) {
        started = now;
        if (!stopped() || gate.state() != mumu::State::Idle) {
            finish("boot output", now);
        } else {
            session = gate.open(now);
            if (!session || !stopped() ||
                gate.receive(now, {session, 1, move_test}) != mumu::Result::Accepted ||
                gate.output().percent != 25) {
                finish("initial test command", now);
            } else {
                phase = Phase::Watch;
            }
        }
    } else if (phase == Phase::Watch) {
        gate.tick(now);
        elapsed = now - started;
        if (gate.state() == mumu::State::TimedOut) {
            const char* error = nullptr;
            if (!stopped() || elapsed < mumu::SafetyGate::timeout_ms ||
                elapsed > mumu::SafetyGate::timeout_ms + 25) {
                error = "watchdog timing or output";
            } else if (gate.receive(now, {session, 2, move_test}) != mumu::Result::Closed) {
                error = "expired session accepted";
            } else {
                const auto fresh = gate.open(now);
                if (!fresh || fresh == session || !stopped() ||
                    gate.receive(now, {session, 3, move_test}) != mumu::Result::WrongSession ||
                    gate.receive(now, {fresh, 1, move_test}) != mumu::Result::Accepted) {
                    error = "reconnect behavior";
                } else {
                    gate.emergency_stop();
                    gate.disconnect();
                    if (!stopped() || gate.state() != mumu::State::EmergencyStop ||
                        gate.open(now) != 0 ||
                        gate.receive(now, {fresh, 2, move_test}) != mumu::Result::Closed) {
                        error = "emergency latch";
                    } else {
                        gate.reset_emergency_stop_locally();
                        if (!stopped() || gate.state() != mumu::State::Idle)
                            error = "emergency reset";
                    }
                }
            }
            finish(error, now);
        } else if (stopped() || elapsed >= mumu::SafetyGate::timeout_ms) {
            finish("watchdog early stop or missed deadline", now);
        }
    } else if (phase == Phase::Done && now - last_report >= 2000) {
        last_report = now;
        print_report();
    }
    delay(1);
}
