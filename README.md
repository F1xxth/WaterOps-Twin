# 水镜 · WaterOps Twin

**面向污水处理工程教学的三维交互与数字孪生仿真作品。**  
A browser-based wastewater treatment plant visualization and educational process simulator.

以 CAD 设计衍生的厂区几何为基础，将工艺路线、设备、监测点、模拟读数、报警与事件演绎关联到同一三维模型。无需数据库、实厂接口、API Key 或外部音视频服务。默认金照，另有清晨、日间和蓝调四套光景。

**代码仓库**：[F1xxth/WaterOps-Twin](https://github.com/F1xxth/WaterOps-Twin) · **预计公开演示 / planned live demo**：[GitHub Pages（待上线 / not yet verified live）](https://f1xxth.github.io/WaterOps-Twin/)

## 体验

- **观赏模式**：原版开源水墨飞行片头（可跳过、重播）、七站工艺导览、主水/回流/污泥/供气/投药示意路线；进入真实设备剖视后可返回对应章节。
- **自由探索**：环视、缩放、漫游、点选、定位；八种实际设备剖视，包含氧化沟、二沉池、搅拌、UV及泵房/脱水机房。
- **智能运行**：日常、暴雨高流量、A沟曝气故障、COD冲击。可暂停、倍速、重置、定位、确认报警并观察恢复。事件触发短镜头定位，鼠标、滚轮、Esc 或取消按键可中断；关闭运行面板仍有局部三维联动，可开关示意图层。
- **真实工艺与示意边界**：暴雨以进水、上游待调入、有盖调节池液位和生化送水上限对照；A沟停气而B沟继续供气，DO 及末端氨氮滞后；COD仅用有模型值节点的色带表达相对负荷，绝不声称水体实际变色；二沉池固定工作桥不旋转，水下刮泥臂和向心集泥为原几何与教学动作示意。
- **监测点位**：29个主要设施、110个设备记录、49个设计信号分属21个功能站，另有 DO01A、DO01C 两个好氧设备衍生仿真点，独立于49点统计。DO02A/B 是前置缺氧点，不与好氧故障混淆。

> 全部时序读数均为教学仿真而非现场实测。流向箭头不是精确地下管线图，速度和泥粒动画不是实测流速、污泥厚度、CFD 或真实转速。此项目不连接 SCADA/PLC、不下发控制指令、不作排放合规判定或 AI 诊断。

## 本地运行

建议 Node.js 22.18+（支持直接运行 TypeScript 测试）、npm，以及启用 WebGL2 硬件加速的 Chrome / Edge。安装依赖一次后，正常本地运行无需联网。

```sh
npm ci
npm run build
node tools/serve-local.mjs
```

浏览器打开终端显示的地址，通常是 http://127.0.0.1:4177/ 。已构建 Windows 版本也可双击「启动网页.cmd」。服务仅监听本机回环地址，只提供 `dist/` 的文件。不要直接双击源目录的 `index.html`。

如需与另一副本并行，设置一个空闲的 `WATEROPS_PORT`，例如 PowerShell：

```powershell
$env:WATEROPS_PORT = "4197"
node tools/serve-local.mjs
```

开发调试：`npm run dev`。安装依赖和部署构建需要可达的 npm 源或有效缓存；本地运行不需 API Key。390px 窄屏布局经过桌面浏览器的真实交互测试；移动设备实际帧率及 WebGL2 能力因机型而异。

## 如何观察事件

1. 智能运行 → A沟曝气故障。观察 A 的供气消失、B 的独立气泡、DO01A 随模拟时间下降，再切回日常运行，看到供气先恢复、DO 与报警随后复归。
2. 暴雨 → 比较 FIT01、LIT02A/B 与 FIT02。高来水并不等于全厂所有后段流量瞬时增加：双列生化总送水受 650 m³/h 上限约束。调节池是有盖构筑物，液位采用独立示意条。
3. COD冲击 → 先看进水与调节，再推进模拟时间到末端出水。色带只表达对应节点的仿真负荷，不表示真实水的颜色。
4. 在设施剖视或导览深入入口观察原设备。暖棕薄扫痕及泥粒表示集泥方向，不代表实际质量或泥层厚度。

在监测点位搜索 `COD`、`DO01A`、`DO01C`、`DO02A` 或相应设施名。设备派生点有真实模型台账锚点，功能区监测点不等同于实测安装坐标。报警确认只表示已见；只有工况与滞回条件满足后才解除，重置会清本轮历史。

## 构成与复核

```
src/simulation/     教学过程状态、固定步长、读数和报警
src/dynamics/       依据仿真状态驱动的真实设备示意动作
src/process/        流程拓扑、事件视觉、雨/液位/局部标记
src/cinema/         开源原片头适配
public/assets/      本地米制 Y-up GLB、图集、设备和信号清单
tools/serve-local.mjs    本地静态服务
```

环境工程参数和模型边界详见 [工艺仿真与验证](docs/工艺仿真与验证.md) 与 [事件视觉与运行边界](docs/事件视觉与运行边界.md)。

```sh
npm test
npm run build
npm run test:browser
npm run test:events
```

`npm test` 为 17 项仿真与视觉状态逻辑回归。后两项为可选的真实本地 Chromium 浏览器操作测试，请先启动网站；可用 `WATEROPS_BROWSER` 指定 Chrome、Edge 或 Chromium 可执行程序，用 `WATEROPS_URL` 指向要检验的本机回环地址（完整目录路径末尾带 /）。测试报告和截图保存至忽略提交的 `output/`。事件测试需要推进模拟时间，运行时间比单元测试长。

## 可选：GitHub Pages 静态托管

仓库含**手动触发**的 `.github/workflows/pages.yml` 准备方案。默认不会在推送时上线。若维护者决定运行公开演示：在仓库 Settings → Pages 中将发布来源设为 GitHub Actions，再手动执行 “Deploy static demo (manual)” 工作流。Vite 采用相对 base，适合仓库非根路径或自定义路径，运行时从同一站点加载资源。

公开静态网站本身无需登录或 VPN，也不包含后端依赖；不同地区网络对托管域名的可达性、资源加载速度不能保证。不能访问时可使用本地版本。**预计 Pages 地址**为 https://f1xxth.github.io/WaterOps-Twin/ ，需完成手动部署并实测后才能确认上线；本准备版本不宣称已经在线。参考：[Vite 静态部署](https://vite.dev/guide/static-deploy.html)、[GitHub Pages 自定义工作流](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。

## English overview

WaterOps Twin presents a CAD-derived wastewater treatment plant using Three.js, React, TypeScript and Vite. The three experiences are a seven-stop cinematic tour, free exploration with eight equipment sections, and a teaching simulation of normal operation, storm flow, an A-lane aeration fault and a COD shock. Event response is tied to local source geometry and model readings: compare the A/B air supply, covered equalization storage and biological feed cap, and the delayed effluent response. Paths, color bands, bubbles and sludge motion are schematic visualizations, not surveys or measured physical values.

Install Node.js 22.18+ and npm. Run `npm ci`, `npm run build`, then `node tools/serve-local.mjs`. Use `npm test` for model regression; browser tests are optional and require a running local page. The optional manual Pages workflow is not an automatic deployment.

## License / 署名

© 2026 **F1xxth**. The author's original software code is [MIT](LICENSE). The project-owned model/data portions that the author is entitled to license are [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Different upstream license terms are retained for mixed models/atlases and third-party software. See [LICENSES.md](LICENSES.md) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

本仓库不含原 CAD、设计说明书、Blender 源文件、个人资料、配乐、历史备份、构建目录、依赖目录或测试输出。OpenShanshui 原画与适配片头按 MIT 保留署名，未复用上游配乐及品牌；其他第三方资产见声明。
