# 👁️ 千问之眼 QwenEye — 给 LLM 装上眼睛

<p align="center">
  <b>🧠 DeepSeek 做大脑 &nbsp;|&nbsp; 👁️ 千问做眼睛 &nbsp;|&nbsp; 🔗 一个 CLI 命令串起一切</b>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/node-%3E%3D18-brightgreen" alt="Node >= 18">
  <img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT License">
  <img src="https://img.shields.io/badge/API-DashScope%20Free-orange" alt="DashScope Free">
</p>

---

## 🤔 这是什么？

你在 VSCode 里用 Claude Code，Claude Code 后面接的是 DeepSeek API——DeepSeek 很聪明，但它**看不见图片和视频**。

**千问之眼**就是解决这个问题的：一个极简的 CLI 工具，调用阿里云千问（Qwen VL）免费的视觉 API，让任何 LLM 都能"看见"画面。

```
你: "这张截图里的报错是什么原因？"
     ↓
Claude Code (DeepSeek 大脑) 发现你在问图片
     ↓
调用 qwen-eye screenshot.png
     ↓
千问 VL (眼睛) 返回: "这是一个 Python TypeError，第 23 行的变量名拼写错误..."
     ↓
DeepSeek 大脑根据描述给你解答
```

## 📦 安装

```bash
# 1. 克隆仓库
git clone https://github.com/gaoyugao48-rgb/qwen-eye.git
cd qwen-eye

# 2. 全局安装
npm install -g .

# 3. 设置 API Key（免费获取 👇）
qwen-eye --setup sk-xxxxxxxxxxxxxxxx

# 4. 测试一下
qwen-eye your-photo.jpg
```

> 🔑 **免费 API Key**: 访问 [dashscope.console.aliyun.com](https://dashscope.console.aliyun.com) 注册，新用户送 **100 万 token**（约 1000 张图片），个人用基本免费。

## 🚀 快速开始

```bash
# 描述图片
qwen-eye photo.jpg

# 带问题看图
qwen-eye photo.jpg "图里有几个人？他们在做什么？"

# 分析视频
qwen-eye video.mp4 "这个视频讲了什么内容？"

# 切换模型（更快更省）
qwen-eye --model qwen-vl-plus photo.jpg

# 查看当前配置
qwen-eye --config
```

## 🔗 接入你的 AI 编程助手

### Claude Code (VSCode)

将 `CLAUDE.md.example` 的内容复制到项目根目录的 `CLAUDE.md`，或者在你的 CLAUDE.md 中添加：

```markdown
## 千问眼睛 — 图片/视频理解工具

当用户需要看图、看视频、分析画面内容时，使用命令：

qwen-eye "<文件路径>" "<可选：你的问题>"

工作流程：用户发图/视频路径 → 运行 qwen-eye 获取画面描述 → 基于描述推理回答。
```

Claude Code 会自动读取 CLAUDE.md 并学会调用这个工具。

### Cursor / Continue.dev / Cline

在 `.cursorrules` 或 Continue 的 system prompt 中添加类似指令即可：

```
When the user references an image or video file, run:
  qwen-eye "<file-path>" "<question>"
This will return a text description of the visual content.
```

### 任意 LLM 工具

只要你的 AI 工具能执行 Shell 命令，就能用千问之眼。本质上它是一个 **Vision-as-a-CLI** 的方案。

## 🏗️ 架构

```
┌──────────────────────────────────────────┐
│              VSCode / 终端                 │
│  ┌────────────────────────────────────┐  │
│  │        Claude Code / Cursor         │  │
│  │    (DeepSeek API — 大脑/推理)        │  │
│  │                                     │  │
│  │  用户问图片 → 我该调用什么工具？       │  │
│  │       ↓                             │  │
│  │  CLAUDE.md 告诉我: qwen-eye 能看图   │  │
│  │       ↓                             │  │
│  │  $ qwen-eye image.jpg               │  │
│  └────────────────┬───────────────────┘  │
│                   │                      │
│  ┌────────────────▼───────────────────┐  │
│  │         qwen-eye CLI               │  │
│  │   (Node.js 脚本 — 胶水层)           │  │
│  │   读取文件 → base64 → API 请求      │  │
│  └────────────────┬───────────────────┘  │
│                   │                      │
└───────────────────┼──────────────────────┘
                    │ HTTPS
┌───────────────────▼──────────────────────┐
│   阿里云 DashScope API (千问 VL)          │
│   免费额度: 100万 token / 新用户          │
│   模型: qwen-vl-max / qwen-vl-plus       │
│   能力: 图片理解 + 视频理解               │
└──────────────────────────────────────────┘
```

## ✨ 为什么做这个？

| 问题 | 现状 |
|------|------|
| DeepSeek API 能看图吗？ | ❌ 不支持视觉（或价格很贵） |
| 千问 VL 好用吗？ | ✅ 好用，而且**免费额度充足** |
| 能拼在一起吗？ | ✅ 就一个 CLI 脚本的事 |

**核心理念**: 不要让 LLM 的短板限制你。DeepSeek 不擅长视觉？给它接个眼睛。GPT-4 太贵？用 DeepSeek 做主力推理，千问做视觉补充。各取所长，成本趋近于零。

## 📋 支持的格式

| 类型 | 格式 |
|------|------|
| 图片 | jpg, jpeg, png, gif, webp, bmp, tiff |
| 视频 | mp4, mov, avi, mkv, webm, flv, wmv |

文件大小上限: 100MB

## 🔧 模型选择

| 模型 | 特点 | 适用场景 |
|------|------|----------|
| `qwen-vl-max` (默认) | 最强理解力 | 复杂图片、细节分析 |
| `qwen-vl-plus` | 更快，省 token | 简单描述、快速扫图 |

```bash
qwen-eye --model qwen-vl-plus photo.jpg
```

## 📄 License

MIT — 随便用，随便改，随便发。

---

<p align="center">
  <sub>Built with ❤️ by a developer who just wanted DeepSeek to see things</sub>
</p>
