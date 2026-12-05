#pragma once
#include <cstdint>
#include <iostream>

extern std::uint32_t simulated_now;
inline unsigned long millis() { return simulated_now; }
inline void delay(unsigned long duration) {
    simulated_now += static_cast<std::uint32_t>(duration);
}
struct SerialStub {
    void begin(unsigned long) {}
    void print(const char* text) { std::cout << text; }
    template <typename T> void println(T value) { std::cout << value << '\n'; }
};
inline SerialStub Serial;
