# ESP32-S3 第一次板载自检（只接 USB）

目的：让同一份 C++ 停车逻辑在 ESP32 自己的 `millis()` 时钟上运行。程序不使用 GPIO，不连接电机、电机驱动、电池或 Wi-Fi，也不需要写入密码。

1. 有空闲的 ESP32-S3 和一条可传数据的 USB 线才开始。若板子里已有重要程序，先不要覆盖；借来的板需先确认允许刷写。
2. 在 Arduino IDE 按[乐鑫官方安装文档](https://docs.espressif.com/projects/arduino-esp32/en/latest/installing.html)安装 `esp32 by Espressif Systems`。从仓库下载 ZIP 解压，打开 `firmware/board_check/board_check.ino`。同目录的 `safety_gate.h` 是板端和电脑测试共用的核心代码，不要只复制 .ino 文件。
3. USB 接到电脑，选择板子对应的型号和新出现的 COM 口；通用 ESP32-S3 目标是 **ESP32S3 Dev Module**。如果板子有两种接口，优先按板型使用 USB 转串口接口；使用原生 USB 时按[乐鑫 USB CDC 指南](https://docs.espressif.com/projects/arduino-esp32/en/latest/tutorials/cdc_dfu_flash.html)选择本板对应的设置。端口不出现，先检查数据线和板型，不要随便选端口。
4. 点「验证」，通过后点「上传」。打开串口监视器设为 **115200**；程序每两秒重复结果。成功会看到 `PASS: boot stop, watchdog, reconnect and emergency latch; watchdog_ms=...`。验收范围为 500–525 ms，指软件观察到停车状态的时间，不是车轮停下的时间。出现 FAIL 或无输出，请保留原文和板子型号。
5. 如果使用立创 LCKFB-ESP32S3R8N8 的 CH340K 端口，上传成功后监视器却没输出，先确认端口和 115200；然后检查「工具 → USB CDC On Boot」是否选 Disabled。改动该选项后要重新上传，再打开监视器。这个设置只适用于此处的 USB 转串口连接；原生 USB 按对应板型设置。
6. 到此先停，不接其他器件。本步骤的 `PASS` 不能替代实体急停、驱动器或带载停车的验收。

板子还没到时，也可在 Arduino IDE 手动选 **ESP32S3 Dev Module** 后点击「验证」，不需要接 USB 或选 COM 口。编译通过只证明 Windows 开发环境能生成目标板程序，不算实板自检。[Arduino 官方说明](https://support.arduino.cc/hc/en-us/articles/4412950941074-Compilation-error-Missing-FQBN-Fully-Qualified-Board-Name)

也可在电脑上模拟 Arduino 的串口与计时，不需要开发板：

```sh
g++ -std=c++17 -Wall -Wextra -Werror -pedantic -I tests/arduino_stub tests/board_check_host.cpp -o board_check_host
./board_check_host
```

也可使用 [Arduino CLI](https://arduino.github.io/arduino-cli/latest/getting-started/) 及对应开发板核心验证编译，不会烧录任何设备：

```sh
arduino-cli compile --fqbn esp32:esp32:esp32s3 firmware/board_check
```
