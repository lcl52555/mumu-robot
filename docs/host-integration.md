# 网页与 C++ 停车逻辑：离线联调

按键和触屏事件由 Node.js 的测试环境送入真实的 `web/index.html` 脚本；不会打开浏览器窗口，也不会接入硬件。测试记录页面接收端的会话、指令、取样和本地停车操作，并用原生 C++ 程序按同样顺序和时间回放。网页端比例值转成整数百分比，例如 0.70 对应 70。

在仓库根目录，用 Node.js 和支持 C++17 的 `g++` 运行：

```sh
node tests/run-integration.cjs
```

成功会看到 `PASS: C++ matched ... captured UI receiver operations`。如编译器不叫 g++，用环境变量 `CXX` 指定可执行文件。普通浏览器预览还是双击 `web/index.html`，不依赖 Node.js。

联调覆盖开机停止、键盘和触屏输入、松开、失焦、模拟断线 499/500 ms 边界、重连不续跑等。页面急停在这里作为页面行为测试，不代表实体急停，C++ 急停锁存由 `tests/safety_gate_test.cpp` 单独验收。不存在实时网络、真实无线往返或电机响应的测量。
