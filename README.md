<div align="center">

# Loon Adblock

**简约高效的 Loon 去广告与界面精简插件集**

[![Loon](https://img.shields.io/badge/Loon-3.2.1%2B-1F6FEB?style=flat-square&logo=apple&logoColor=white)](https://apps.apple.com/app/loon/id1373567447)
[![Plugins](https://img.shields.io/badge/Plugins-1-2EA043?style=flat-square)](#插件列表)
[![MITM](https://img.shields.io/badge/MITM-Required-6E7781?style=flat-square)](#使用说明)

</div>

---

## 插件列表

| 插件名称 | 适用应用 | 核心能力 | 一键安装 | 源码 |
| :--- | :--- | :--- | :---: | :---: |
| **京东去广告与界面极致精简** | 京东 / 京东外卖 | 界面精简、去开屏/广告/弹窗/热榜、商品页隐藏「直播讲解」与阻断拉流、支持 3 项开关 | [![一键导入 Loon](https://img.shields.io/badge/Loon-一键安装-1F6FEB?style=flat-square)](https://www.nsloon.com/openloon/import?plugin=https%3A%2F%2Fraw.githubusercontent.com%2Faoomee%2FLoon-Adblock%2Fmain%2Fplugins%2FJDPure.lpx) | [JDPure.lpx](./plugins/JDPure.lpx) |

> 💡 **手动导入直链**
>
> ```text
> https://raw.githubusercontent.com/aoomee/Loon-Adblock/main/plugins/JDPure.lpx
> ```

---

## 插件详情

<details open>
<summary><strong>京东去广告与界面极致精简（JDPure）</strong></summary>

- **可调开关**（可在 Loon 插件参数或京东「我的 → 设置 → 去广告设置」中切换）：
  - `顶栏保留特价`：默认开启，关闭后移除首页「特价」页签
  - `顶栏保留新品`：默认关闭，开启后在首页顶栏显示「新品」
  - `我的保留钱包`：默认关闭，开启后在京东与京东外卖「我的」页保留钱包栏
- **核心净化项**：
  - **商品详情页**：隐藏「直播讲解」浮窗（`asyncWare`）、拦截直播详情接口与拉流域名，去除底部红包即将过期黄条与分享键「领福利」气泡
  - **首页 / 特价 / 新品**：去除开屏广告、首页图标与浮层、搜索框轮播词与搜索页热榜，特价/新品直达商品流
  - **秒送 / 京东外卖**：去除常点、购物页顶部图标与下单返现悬浮窗、店铺流插播横幅、外卖「我的」页每日赚钱栏
  - **消息 / 我的 / 后台**：清空「优惠」「互动」消息与工具气泡、阻断 HTTPDNS/QUIC 与广告 DSP，高频日志上报本地 0ms 秒回

</details>

---

## 使用说明

1. **一键安装**：在 iOS Safari 中打开本页面，点击表格中的 **Loon 一键安装** 按钮即可自动唤起 Loon 导入。
2. **手动安装**：打开 Loon → **配置** → **插件** → 右上角 **`+`** → 粘贴上方 Raw 直链导入。
3. **生效条件**：请在 Loon 中开启 **MITM**、安装并完全信任 Loon CA 证书；首次启用或修改开关后，彻底划掉对应 App 重新打开即可生效。

---

## 目录结构

```text
.
├── README.md
├── plugins/
│   └── JDPure.lpx          # 京东 / 京东外卖去广告与直播拦截插件
└── scripts/
    └── JDPure.loon.js      # JDPure 核心净化与本地设置页脚本（Loon 适配版）
```
