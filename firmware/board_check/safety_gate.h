#ifndef MUMU_SAFETY_GATE_H
#define MUMU_SAFETY_GATE_H

#include <cstdint>

namespace mumu {

enum class Direction : std::uint8_t { Stop, Forward, Reverse, Left, Right };

struct Motion {
    Direction direction = Direction::Stop;
    std::uint8_t percent = 0;
};

struct Command {
    std::uint32_t session;
    std::uint32_t sequence;
    Motion motion;
};

enum class State { Idle, Active, TimedOut, EmergencyStop };
enum class Result { Accepted, Closed, WrongSession, StaleSequence, InvalidMotion };

// Pure logic. A single caller supplies a local monotonic millisecond clock
// and must poll tick() even when no packets arrive.
class SafetyGate {
public:
    static constexpr std::uint32_t timeout_ms = 500;

    // Issue a new local session ID. Zero means refused. Never reuse an ID
    // within this process lifetime; never clear an emergency stop here.
    std::uint32_t open(std::uint32_t now_ms) {
        if (state_ == State::EmergencyStop || session_ == UINT32_MAX) return 0;
        ++session_;
        last_sequence_ = 0;
        last_valid_ms_ = now_ms;
        motion_ = {};
        state_ = State::Active;
        return session_;
    }

    void tick(std::uint32_t now_ms) {
        // Unsigned subtraction handles one 32-bit clock wrap. The caller
        // must poll regularly; it cannot skip an entire clock period.
        if (state_ == State::Active && now_ms - last_valid_ms_ >= timeout_ms)
            close(State::TimedOut);
    }

    Result receive(std::uint32_t now_ms, const Command& packet) {
        tick(now_ms); // A late packet must not renew an already expired session.
        if (state_ != State::Active) return Result::Closed;
        if (packet.session != session_) return Result::WrongSession;
        if (packet.sequence <= last_sequence_) return Result::StaleSequence;
        if (!valid(packet.motion)) return Result::InvalidMotion;
        last_sequence_ = packet.sequence;
        last_valid_ms_ = now_ms;
        motion_ = packet.motion;
        return Result::Accepted;
    }

    // Trusted local stop without renewing or reopening the session.
    void halt() { motion_ = {}; }

    void disconnect() {
        if (state_ != State::EmergencyStop) close(State::Idle);
    }

    void emergency_stop() { close(State::EmergencyStop); }

    // For a future trusted local reset only; never dispatch from a network packet.
    void reset_emergency_stop_locally() {
        if (state_ == State::EmergencyStop) close(State::Idle);
    }

    State state() const { return state_; }
    Motion output() const { return motion_; }

private:
    static bool valid(Motion motion) {
        switch (motion.direction) {
        case Direction::Stop:
            return motion.percent == 0;
        case Direction::Forward:
        case Direction::Reverse:
        case Direction::Left:
        case Direction::Right:
            return motion.percent >= 1 && motion.percent <= 100;
        }
        return false;
    }

    void close(State state) {
        state_ = state;
        motion_ = {};
    }

    State state_ = State::Idle;
    Motion motion_{};
    std::uint32_t session_ = 0;
    std::uint32_t last_sequence_ = 0;
    std::uint32_t last_valid_ms_ = 0;
};

} // namespace mumu

#endif
