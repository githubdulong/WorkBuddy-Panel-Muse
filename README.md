<div align="center">

<img src="assets/banner.png" alt="WorkBuddy 面板 · Muse 版" width="100%">


# ✨ WorkBuddy 面板 · Muse 版

**不用开 Web 面板，在 Muse 里点「刷新」，接口直连约 2 秒出核心数据、约 5 秒看全 12 板块。**

**No web panel needed — tap Refresh in Muse, direct API, core data in ~2s, all 12 sections in ~5 seconds.**

![UI](https://img.shields.io/badge/UI-Flat_iOS_Black%2FWhite-1c1c1e?style=flat-square)
![Bilingual](https://img.shields.io/badge/语言-中文_/_EN-34c759?style=flat-square)
![Theme](https://img.shields.io/badge/外观-明暗跟随系统-8e8e93?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-ff9500?style=flat-square)

[中文](#-中文) · [English](#-english)

</div>

---

## 🇨🇳 中文

### 这是什么

一个运行在 **Muse Space** 里的 WorkBuddy 操作查看面板：黑白扁平 iOS 原生风 UI（系统灰底白卡 / 纯黑深色、无拟物无渐变）、合计积分水位波浪、侧边栏抽屉 12 板块。

> ⚠️ **依赖项目**：[misakano7545/workbuddy2api-panel](https://github.com/misakano7545/workbuddy2api-panel)
> 实际运行、自动签到、账号池都在它上面；本面板只是 Muse 里的操作查看界面，不替代它。先部署它、登录账号，再用本面板连接。

### 功能

| 板块 | 内容 |
| --- | --- |
| 🏠 账号池 | 合计积分、健康环、水位波浪、每账号余额/状态/到期 |
| 📊 用量 | 请求数、Token、积分消耗、缓存命中、延迟 |
| 🧩 积分构成 | 积分来源与消耗构成 |
| 📈 余额趋势 | 每 30 分钟余额折线 + 每日变化柱状 |
| ✅ 任务中心 | 签到、成长任务、猫猫旅行、盲盒 |
| 🤖 模型与档位 | 可用模型与档位 |
| 📏 模型规则 | 模型路由规则 |
| 🚦 限流映射 | 限流与映射配置 |
| 🔍 额度扫描 | 额度扫描结果 |
| 🌐 代理池 | 代理池状态 |
| 📜 运行日志 | 面板运行日志 |
| ❤️ 服务状态 | 服务健康与版本 |

- ⚫ **黑白扁平 iOS 风**：精致克制、无拟物无 AI 痕迹，状态绿/橙/红小字；已去掉主题色选择器
- 🌙 **暗黑模式**：跟随系统 / 浅色 / 深色
- 🌐 **中英双语**：中 / EN 一键切换
- ⚡ **接口直连**：点「刷新」并行拉取全部板块，实测约 3–4 秒，显示用时
- 🔐 **密码服务端校验**：地址、密码、明暗与语言持久化保存在 Space 自己的数据库（仅所有者可读），填一次以后不用再填；不预填任何人凭据，分享给别人填他们自己的

### 教程

1. **部署依赖项目**：按 [misakano7545/workbuddy2api-panel](https://github.com/misakano7545/workbuddy2api-panel) 部署并登录账号，记下地址（一般端口 `7863`）和 `config.json` 里的 `api_key`。
2. **建 Space**：把本仓库源码发给你的 Muse，说：`按这个源码建 Space，名字 WorkBuddy 面板`。
3. **首次连接**：打开 Space，弹窗填面板接口地址和密码。地址填 Tailscale / 公网地址，如 `100.x.x.x:7863`，不用带 `/panel`；手机开 Tailscale 才能连到家里设备。
4. **刷新**：点「刷新」实时取数，侧边栏切换 12 板块。

### 配置改哪几处

只有两处，都在首次弹窗里填，不用改代码：

| 配置 | 填什么 |
| --- | --- |
| 接口地址 | 依赖项目的地址，如 `100.x.x.x:7863` |
| 面板密码 | 依赖项目 `config.json` 里的 `api_key`（服务端校验，错密码会被拒绝） |

源码已脱敏：无真实地址、密码、账号。

---

## 🇬🇧 English

### What is this

A WorkBuddy operations panel that lives in a **Muse Space**: flat black/white iOS-native UI (system-gray/white cards, pure-black dark mode, no skeuomorphism or gradients), total-points water-wave, and a drawer sidebar with 12 sections.

> ⚠️ **Dependency**: [misakano7545/workbuddy2api-panel](https://github.com/misakano7545/workbuddy2api-panel)
> The actual service, auto check-in and account pool run there. This panel is only the viewing/operating UI inside Muse — deploy the dependency and sign in first.

### Features

- 🏠 Account pool with total points, health ring and water-wave; usage, points breakdown, balance trend
- ✅ Task center (check-in, growth tasks), models & tiers, model rules, rate-limit mapping
- 🔍 Quota scan, proxy pool, run logs, service status — 12 sections in total
- ⚫ Flat black/white iOS style, theme-color picker removed; 🌙 dark mode (auto / light / dark); settings persist in the Space database
- 🌐 Bilingual 中 / EN toggle
- ⚡ Direct API refresh: all sections in parallel, ~3–4 s, elapsed time shown
- 🔐 Password verified server-side; address & password stored only in your browser, never pre-filled or uploaded

### Guide

1. **Deploy the dependency** [misakano7545/workbuddy2api-panel](https://github.com/misakano7545/workbuddy2api-panel), sign in, note its address (usually port `7863`) and the `api_key` in `config.json`.
2. **Create the Space**: send this repo's source to your Muse and say: `Build a Space from this source, name it WorkBuddy Panel`.
3. **First connection**: open the Space and enter the panel address and password. Use a Tailscale / public address like `100.x.x.x:7863` (no `/panel` suffix); keep Tailscale on so your phone can reach home.
4. **Refresh**: tap Refresh for live data, switch the 12 sections from the sidebar.

### Configuration

Only two values, both entered in the first-run dialog — no code changes:

| Setting | Value |
| --- | --- |
| Panel address | Dependency address, e.g. `100.x.x.x:7863` |
| Panel password | `api_key` from the dependency's `config.json` (verified server-side) |

Source is sanitized: no real addresses, passwords or accounts.

---

<div align="center">

**MuTu 利用 Muse app 制作 · Made by MuTu using the Muse app**

MIT License

</div>
