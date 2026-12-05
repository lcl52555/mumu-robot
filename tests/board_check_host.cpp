#include "arduino_stub/Arduino.h"
#include "../firmware/board_check/board_check.ino"

#include <cassert>

std::uint32_t simulated_now = UINT32_MAX - 1300;

int main() {
    setup();
    // Watchdog window crosses the maximum millis() value.
    for (int i = 0; i < 1550; ++i) loop();
    assert(phase == Phase::Done && passed && elapsed == 500 && stopped());
}
