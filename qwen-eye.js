#!/usr/bin/env node
/**
 * 千问之眼 (QwenEye) — 给 LLM 装上眼睛
 *
 * 使用阿里云 DashScope 免费的 Qwen VL 模型来理解图片和视频。
 * 配合 Claude Code / Cursor / Copilot 等 LLM 工具使用，
 * 让 AI 不仅能思考，还能"看见"。
 *
 * 用法:
 *   qwen-eye <file-path> ["自定义提示"]
 *   qwen-eye photo.jpg
 *   qwen-eye video.mp4 "视频里发生了什么？"
 *   qwen-eye --setup sk-xxxxx    设置 API Key
 *   qwen-eye --model qwen-vl-plus photo.jpg   切换模型
 *
 * 获取免费 API Key: https://dashscope.console.aliyun.com
 * 新用户有 100 万 token 免费额度（图片约 1000 张）。
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { resolve, basename, extname } from "node:path";
import { homedir } from "node:os";

const CONFIG_DIR = resolve(homedir(), ".qwen-eye");
const CONFIG_FILE = resolve(CONFIG_DIR, "config.json");
const API_URL = "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions";
const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB

const VIDEO_EXTS = new Set([".mp4", ".mov", ".avi", ".mkv", ".webm", ".flv", ".wmv"]);
const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp", ".tiff"]);

function loadConfig() {
  if (!existsSync(CONFIG_FILE)) return {};
  try { return JSON.parse(readFileSync(CONFIG_FILE, "utf8")); } catch { return {}; }
}

function saveConfig(config) {
  if (!existsSync(CONFIG_DIR)) mkdirSync(CONFIG_DIR, { recursive: true });
  writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
}

function getApiKey() {
  return process.env.DASHSCOPE_API_KEY || loadConfig().apiKey || null;
}

function getModel(modelArg) {
  if (modelArg) return modelArg;
  return loadConfig().model || "qwen-vl-max";
}

function isVideo(fp) { return VIDEO_EXTS.has(extname(fp).toLowerCase()); }
function isImage(fp) { return IMAGE_EXTS.has(extname(fp).toLowerCase()); }

async function describeFile(filePath, userPrompt, modelArg) {
  const key = getApiKey();
  if (!key) {
    console.error("❌ 未设置 API Key。请运行: qwen-eye --setup <your-api-key>");
    console.error("   免费获取: https://dashscope.console.aliyun.com");
    process.exit(1);
  }

  const absPath = resolve(filePath);
  if (!existsSync(absPath)) {
    console.error(`❌ 文件不存在: ${absPath}`);
    process.exit(1);
  }

  const stat = statSync(absPath);
  if (stat.size > MAX_FILE_SIZE) {
    console.error(`❌ 文件过大 (${(stat.size / 1024 / 1024).toFixed(1)}MB)，上限 100MB`);
    process.exit(1);
  }

  const fileType = isVideo(absPath) ? "video" : isImage(absPath) ? "image" : null;
  if (!fileType) {
    console.error(`❌ 不支持的文件格式: ${extname(absPath)}`);
    console.error("   支持图片: jpg, png, gif, webp, bmp, tiff");
    console.error("   支持视频: mp4, mov, avi, mkv, webm, flv, wmv");
    process.exit(1);
  }

  const defaultPrompts = {
    video: "请详细描述这段视频的内容，包含场景、人物、动作、氛围等",
    image: "请详细描述这张图片的内容，包含场景、人物、构图、光线、氛围等所有细节"
  };
  const prompt = userPrompt || defaultPrompts[fileType];

  const fileBuffer = readFileSync(absPath);
  const base64 = fileBuffer.toString("base64");
  const mimeExt = extname(absPath).slice(1) || (fileType === "image" ? "png" : "mp4");
  const mimeType = `${fileType}/${mimeExt}`;
  const dataUri = `data:${mimeType};base64,${base64}`;

  const model = getModel(modelArg);

  process.stderr.write(`👁️  ${model} 分析中: ${basename(absPath)} (${(stat.size / 1024).toFixed(0)}KB)...\n`);

  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${key}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      messages: [{
        role: "user",
        content: [
          { type: "image_url", image_url: { url: dataUri } },
          { type: "text", text: prompt }
        ]
      }],
      max_tokens: 2000
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error(`❌ API 请求失败 (${res.status}): ${errText.slice(0, 200)}`);
    process.exit(1);
  }

  const data = await res.json();

  if (data.error) {
    console.error(`❌ API 错误: ${data.error.message}`);
    if (data.error.code === "InvalidApiKey") {
      console.error("   API Key 无效，请重新设置: qwen-eye --setup <key>");
    }
    process.exit(1);
  }

  const content = data.choices?.[0]?.message?.content || "";
  const usage = data.usage;
  if (usage) {
    process.stderr.write(`   Token 用量: ${usage.total_tokens || "?"} (输入 ${usage.input_tokens || "?"} + 输出 ${usage.output_tokens || "?"})\n`);
  }

  return content;
}

async function setupApiKey(key) {
  const config = loadConfig();
  config.apiKey = key;
  if (!config.model) config.model = "qwen-vl-max";
  saveConfig(config);
  console.log("✅ API Key 已保存到 ~/.qwen-eye/config.json");
  console.log("   模型: " + config.model);
}

async function setModel(modelName) {
  const validModels = ["qwen-vl-max", "qwen-vl-plus"];
  if (!validModels.includes(modelName)) {
    console.error(`❌ 不支持的模型: ${modelName}`);
    console.error(`   可用模型: ${validModels.join(", ")}`);
    process.exit(1);
  }
  const config = loadConfig();
  config.model = modelName;
  saveConfig(config);
  console.log(`✅ 模型已切换为: ${modelName}`);
}

function printHelp() {
  console.log(`
┌─────────────────────────────────────────────────────┐
│          千问之眼 QwenEye — 给 LLM 装上眼睛            │
├─────────────────────────────────────────────────────┤
│                                                      │
│  用法:                                                │
│    qwen-eye <文件路径>                                 │
│    qwen-eye <文件路径> "你的问题"                       │
│                                                      │
│  示例:                                                │
│    qwen-eye photo.jpg                                 │
│    qwen-eye photo.jpg "图里有几个人？在干什么？"         │
│    qwen-eye video.mp4 "这个视频讲了什么？"              │
│                                                      │
│  设置:                                                │
│    qwen-eye --setup <api-key>   设置 API Key          │
│    qwen-eye --model <name>      切换模型               │
│    qwen-eye --config            查看当前配置            │
│                                                      │
│  模型:                                                │
│    qwen-vl-max  (默认，最强)                           │
│    qwen-vl-plus (更快，省 token)                       │
│                                                      │
│  获取免费 Key: https://dashscope.console.aliyun.com    │
│  新用户 100 万 token 免费额度                           │
│                                                      │
│  项目主页: https://github.com/gaoyugao48-rgb/qwen-eye   │
└─────────────────────────────────────────────────────┘
`);
}

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    printHelp();
    process.exit(0);
  }

  // --setup
  if (args.includes("--setup")) {
    const idx = args.indexOf("--setup");
    const key = args[idx + 1];
    if (!key || key.startsWith("--")) {
      console.error("❌ 请提供 API Key: qwen-eye --setup sk-xxxxxxxx");
      process.exit(1);
    }
    await setupApiKey(key);
    process.exit(0);
  }

  // --model
  if (args.includes("--model")) {
    const idx = args.indexOf("--model");
    const modelName = args[idx + 1];
    if (!modelName || modelName.startsWith("--")) {
      console.error("❌ 请提供模型名称: qwen-eye --model qwen-vl-plus");
      process.exit(1);
    }
    // 如果后面还有文件参数，先切换模型再分析
    const remaining = [...args.slice(0, idx), ...args.slice(idx + 2)];
    await setModel(modelName);
    if (remaining.length === 0) process.exit(0);
    // 继续用剩余参数分析文件
    args.length = 0;
    args.push(...remaining);
  }

  // --config
  if (args[0] === "--config") {
    const config = loadConfig();
    if (Object.keys(config).length === 0) {
      console.log("未配置。运行 qwen-eye --setup <api-key> 开始使用。");
    } else {
      console.log("当前配置:");
      console.log(`  API Key: ${config.apiKey ? config.apiKey.slice(0, 8) + "***" : "未设置"}`);
      console.log(`  模型: ${config.model || "qwen-vl-max"}`);
    }
    process.exit(0);
  }

  const filePath = args[0];
  const userPrompt = args.slice(1).join(" ").trim() || null;
  const modelArg = args.includes("--model") ? args[args.indexOf("--model") + 1] : null;

  try {
    const description = await describeFile(filePath, userPrompt, modelArg);
    console.log(description);
  } catch (err) {
    console.error(`❌ 错误: ${err.message}`);
    process.exit(1);
  }
}

main();
