#include "../firmware/safety_gate.h"

#include <cassert>
#include <iostream>

using namespace mumu;

constexpr Motion forward{Direction::Forward, 30};
constexpr Motion stop{Direction::Stop, 0};

static bool stopped(const SafetyGate& gate) {
    return gate.output().direction == Direction::Stop && gate.output().percent == 0;
}

static void test_boot_and_idle_session() {
    SafetyGate gate;
    assert(stopped(gate));
    assert(gate.receive(0, {1, 1, forward}) == Result::Closed);
    assert(gate.open(10) != 0 && stopped(gate));
    gate.tick(510);
    assert(stopped(gate) && gate.state() == State::TimedOut);
}

static void test_timeout_and_late_packet() {
    SafetyGate gate;
    const auto s = gate.open(0);
    assert(gate.receive(100, {s, 1, forward}) == Result::Accepted);
    gate.tick(599);
    assert(gate.output().direction == Direction::Forward && gate.output().percent == 30);
    assert(gate.receive(600, {s, 2, forward}) == Result::Closed);
    assert(stopped(gate) && gate.state() == State::TimedOut);
    assert(gate.receive(601, {s, 3, forward}) == Result::Closed);
}

static void test_validation_never_renews_timer() {
    SafetyGate gate;
    const auto s = gate.open(0);
    assert(gate.receive(0, {s, 4, forward}) == Result::Accepted);
    assert(gate.receive(240, {s, 4, stop}) == Result::StaleSequence);
    assert(gate.receive(250, {s, 3, stop}) == Result::StaleSequence);
    assert(gate.receive(470, {0, 5, forward}) == Result::WrongSession);
    assert(gate.receive(480, {s, 5, {Direction::Forward, 0}}) == Result::InvalidMotion);
    assert(gate.receive(481, {s, 5, {Direction::Right, 101}}) == Result::InvalidMotion);
    assert(gate.receive(490, {s, 5, {Direction::Stop, 1}}) == Result::InvalidMotion);
    assert(gate.receive(499, {s, 5, {static_cast<Direction>(255), 25}}) == Result::InvalidMotion);
    assert(!stopped(gate));
    gate.tick(500);
    assert(stopped(gate));
}

static void test_disconnect_and_reconnect() {
    SafetyGate gate;
    const auto old_s = gate.open(10);
    assert(gate.receive(11, {old_s, 1, forward}) == Result::Accepted);
    gate.disconnect();
    assert(stopped(gate));
    const auto new_s = gate.open(20);
    assert(new_s != 0 && new_s != old_s && stopped(gate));
    assert(gate.receive(21, {old_s, 99, forward}) == Result::WrongSession);
    assert(gate.receive(22, {new_s, 0, forward}) == Result::StaleSequence);
    assert(gate.receive(23, {new_s, 1, forward}) == Result::Accepted);
    assert(gate.receive(24, {new_s, 2, stop}) == Result::Accepted && stopped(gate));
    assert(gate.receive(25, {new_s, 3, forward}) == Result::Accepted);
    gate.tick(525);
    assert(stopped(gate));
    const auto after_timeout = gate.open(526);
    assert(after_timeout != new_s && stopped(gate));
    assert(gate.receive(527, {new_s, 100, forward}) == Result::WrongSession);
}

static void test_emergency_latches() {
    SafetyGate gate;
    const auto old_s = gate.open(0);
    assert(gate.receive(1, {old_s, 1, forward}) == Result::Accepted);
    gate.emergency_stop();
    gate.disconnect();
    gate.tick(600);
    assert(gate.state() == State::EmergencyStop && stopped(gate));
    assert(gate.open(601) == 0 && stopped(gate));
    assert(gate.receive(602, {old_s, 2, forward}) == Result::Closed);
    gate.reset_emergency_stop_locally();
    assert(gate.state() == State::Idle && stopped(gate));
    assert(gate.receive(603, {old_s, 3, forward}) == Result::Closed);
    const auto new_s = gate.open(604);
    assert(new_s != 0 && new_s != old_s && stopped(gate));
    assert(gate.receive(605, {new_s, 1, forward}) == Result::Accepted);
}

static void test_clock_wrap_and_regression() {
    SafetyGate gate;
    const std::uint32_t last = UINT32_MAX - 100;
    const auto s = gate.open(last);
    assert(gate.receive(last, {s, 1, forward}) == Result::Accepted);
    gate.tick(398); // 499 ms after last, across the 32-bit wrap.
    assert(!stopped(gate));
    gate.tick(399);
    assert(stopped(gate));
    const auto s2 = gate.open(1000);
    assert(gate.receive(1001, {s2, 1, forward}) == Result::Accepted);
    gate.tick(1000);
    assert(stopped(gate));
}

int main() {
    test_boot_and_idle_session();
    test_timeout_and_late_packet();
    test_validation_never_renews_timer();
    test_disconnect_and_reconnect();
    test_emergency_latches();
    test_clock_wrap_and_regression();
    std::cout << "PASS: 6 safety gate test groups\n";
}
