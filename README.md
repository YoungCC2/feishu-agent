# 飞书 AI Agent (Node.js 版) 🤖

基于 DeepSeek/Kimi + 飞书的个人 AI Agent，支持工具调用、持久记忆、多轮对话。

## 功能

- 💬 **多轮对话** - 自动维护每个用户的上下文
- 🔧 **工具调用** - 搜索（Tavily）、保存笔记、读取笔记
- 🌐 **联网搜索** - 自动判断何时搜索实时信息
- 💰 **花费追踪** - 记录 Token 用量，`/costs` 命令查看预估费用
- 📅 **定时简报** - 每天早上主动发送简报消息
- 🧠 **持久记忆** - SQLite 存储，重启不丢
- 📱 **飞书原生** - 直接在飞书里聊天
- 🔒 **用户白名单** - 防止别人用你的 API 额度

## 快速开始

### 1. 环境要求

- Node.js >= 18
- npm 或 yarn

### 2. 安装

```bash
# 克隆项目
git clone <你的仓库> /opt/feishu-agent-node
cd /opt/feishu-agent-node

# 安装依赖
npm install

# 配置环境变量
cp config/.env.example config/.env
nano config/.env
```

### 3. 配置

编辑 `config/.env`：

```env
# LLM（推荐 DeepSeek，便宜好用）
LLM_PROVIDER=deepseek
LLM_API_KEY=sk-xxx
LLM_BASE_URL=https://api.deepseek.com/v1
LLM_MODEL=deepseek-chat

# 飞书机器人（从飞书开放平台获取）
FEISHU_APP_ID=cli_xxx
FEISHU_APP_SECRET=xxx

# 联网搜索（可选，申请 https://tavily.com）
TAVILY_API_KEY=tvly-xxx

# 定时简报（可选，填写飞书用户 open_id，多个用逗号）
DAILY_BRIEFING_USERS=ou_xxx,ou_yyy
DAILY_BRIEFING_HOUR=8
```

### 4. 启动

```bash
# 开发模式
npm run dev

# 生产模式
npm start
```

### 5. 部署为系统服务

```bash
# 复制服务文件
cp systemd/feishu-agent.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable feishu-agent
systemctl start feishu-agent

# 查看状态
systemctl status feishu-agent
journalctl -u feishu-agent -f
```

### 6. 飞书配置

1. 登录 [飞书开放平台](https://open.feishu.cn/)
2. 创建企业自建应用
3. 开启机器人能力
4. 配置事件订阅：
   - 请求地址: `http://你的服务器IP:8080/webhook`
   - 订阅事件: `接收消息`
5. 发布应用并添加到群组或私聊

## 命令

| 命令 | 说明 |
|---|---|
| `/start` | 查看欢迎信息 |
| `/clear` | 清空对话历史 |
| `/costs` | 查看 Token 用量和预估费用 |

## 架构

```
用户消息 → 飞书 Bot → Agent → LLM → 工具调用(Tavily/笔记) → 回复用户
                ↓                                         ↑
            SQLite 记忆 ←────── 定时简报(Cron) ──────────┘
```

## 进阶功能

### 联网搜索
配置 `TAVILY_API_KEY` 后，Agent 会自动判断何时需要搜索实时信息。

### 花费追踪
每次 LLM 调用自动记录 token 用量。发送 `/costs` 查看今日/累计统计和预估费用（按 DeepSeek 价格估算）。

### 定时简报
配置 `DAILY_BRIEFING_USERS` 后，机器人每天指定时间主动发消息，包含励志金句、优先级提醒和 AI 小知识。

## 与 Python 版对比

| 特性 | Python 版 | Node.js 版 |
|---|---|---|
| 框架 | aiohttp + lark-oapi | Express + @larksuiteoapi/node-sdk |
| 数据库 | sqlite3 | better-sqlite3 |
| LLM 调用 | openai SDK | axios（零依赖，更轻量） |
| 运行时 | Python 3.9+ | Node.js 18+ |
| 内存占用 | ~80MB | ~60MB |

## 自定义

修改 `config/.env` 中的 `AGENT_PERSONA` 可以改变 Agent 的性格。
