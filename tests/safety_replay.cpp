#include "../firmware/safety_gate.h"

#include <iostream>
#include <sstream>
#include <string>

using namespace mumu;

static bool replay(SafetyGate& gate, std::istream& row) {
    char op;
    std::uint32_t now, session, sequence;
    unsigned int direction, percent, expected, expired;
    if (!(row >> op)) return false;
    switch (op) {
    case 'O':
        if (!(row >> now >> session) || gate.open(now) != session) return false;
        break;
    case 'R':
        if (!(row >> now >> session >> sequence >> direction >> percent >> expected)
            || direction > 4 || percent > 100 || expected > 1) return false;
        {
            constexpr Direction directions[] = {
                Direction::Stop, Direction::Forward, Direction::Reverse, Direction::Left, Direction::Right
            };
            const Command command{session, sequence,
                {directions[direction], static_cast<std::uint8_t>(percent)}};
            if ((gate.receive(now, command) == Result::Accepted) != (expected == 1)) return false;
        }
        break;
    case 'S':
        if (!(row >> now >> direction >> percent >> expired) || expired > 1) return false;
        gate.tick(now);
        if (static_cast<unsigned int>(gate.output().direction) != direction
            || gate.output().percent != percent
            || (gate.state() == State::TimedOut) != (expired == 1)) return false;
        break;
    case 'H':
        gate.halt();
        break;
    default:
        return false;
    }
    row >> std::ws;
    return row.eof();
}

int main() {
    SafetyGate gate;
    std::string line;
    unsigned int count = 0;
    while (std::getline(std::cin, line)) {
        std::istringstream row(line);
        if (!replay(gate, row)) {
            std::cerr << "FAIL at trace line " << (count + 1) << ": " << line << '\n';
            return 1;
        }
        ++count;
    }
    if (!std::cin.eof() || count == 0) return 1;
    std::cout << "PASS: C++ matched " << count << " captured UI receiver operations\n";
}
