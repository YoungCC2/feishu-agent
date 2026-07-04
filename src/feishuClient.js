/**
 * 飞书机器人客户端
 */
const express = require('express');
const cron = require('node-cron');
const { config } = require('./config');
const { Agent } = require('./agent');
const { chat } = require('./llm');
const { getCosts } = require('./memory');

// 飞书 SDK
const lark = require('@larksuiteoapi/node-sdk');

class FeishuBot {
  constructor() {
    this.agent = new Agent();
    this.client = new lark.Client({
      appId: config.FEISHU_APP_ID,
      appSecret: config.FEISHU_APP_SECRET,
      appType: lark.AppType.SelfBuild,
    });
  }

  createApp() {
    const app = express();
    app.use(express.json());

    app.post('/webhook', async (req, res) => {
      const body = req.body;

      // URL 验证
      if (body.type === 'url_verification') {
        return res.json({ challenge: body.challenge });
      }

      const event = body.event || {};
      if (event.type !== 'im.message.receive_v1') {
        return res.status(200).send('OK');
      }

      const message = event.message || {};
      const userId = message.sender?.sender_id?.open_id || '';
      const msgType = message.message_type;
      let content = {};
      try {
        content = JSON.parse(message.content || '{}');
      } catch {
        content = {};
      }

      // 白名单检查
      if (config.ALLOWED_USERS.length > 0 && !config.ALLOWED_USERS.includes(userId)) {
        await this._reply(message, '🔒 该 Bot 为私用，你没有权限。');
        return res.status(200).send('OK');
      }

      // 只处理文本消息
      if (msgType !== 'text') {
        await this._reply(message, '📎 目前只支持文本消息，请发文字。');
        return res.status(200).send('OK');
      }

      const text = content.text?.trim() || '';

      // 处理命令
      if (text === '/clear') {
        const result = this.agent.clearMemory(userId);
        await this._reply(message, result);
        return res.status(200).send('OK');
      }

      if (text === '/start') {
        const welcome =
          `👋 你好！我是 **${config.AGENT_NAME}**。\n\n` +
          `我可以帮你:\n` +
          `• 回答问题、搜索实时信息\n` +
          `• 保存和查阅笔记\n` +
          `• 执行多步骤任务\n\n` +
          `命令:\n` +
          `• \`/clear\` - 清空对话历史\n` +
          `• \`/costs\` - 查看 Token 用量和预估费用`;
        await this._reply(message, welcome);
        return res.status(200).send('OK');
      }

      if (text === '/costs') {
        const costs = getCosts(userId);
        const reply =
          `📊 使用统计\n\n` +
          `今日：\n` +
          `• Input tokens: ${costs.today.input || 0}\n` +
          `• Output tokens: ${costs.today.output || 0}\n` +
          `• 预估费用: $${(costs.today.cost || 0).toFixed(4)}\n\n` +
          `累计：\n` +
          `• Input tokens: ${costs.allTime.input || 0}\n` +
          `• Output tokens: ${costs.allTime.output || 0}\n` +
          `• 预估费用: $${(costs.allTime.cost || 0).toFixed(4)}`;
        await this._reply(message, reply);
        return res.status(200).send('OK');
      }

      // Agent 处理
      try {
        const reply = await this.agent.run(userId, text);
        await this._reply(message, reply);
      } catch (err) {
        console.error('Agent 处理错误:', err);
        await this._reply(message, `❌ 出错了: ${err.message}`);
      }

      return res.status(200).send('OK');
    });

    return app;
  }

  async _reply(message, text) {
    try {
      await this.client.im.message.reply({
        data: {
          message_id: message.message_id,
          content: JSON.stringify({ text }),
          msg_type: 'text',
        },
      });
    } catch (err) {
      console.error('回复消息失败:', err.message);
    }
  }

  async _sendToUser(userId, text) {
    try {
      await this.client.im.message.create({
        params: { receive_id_type: 'open_id' },
        data: {
          receive_id: userId,
          content: JSON.stringify({ text }),
          msg_type: 'text',
        },
      });
    } catch (err) {
      console.error(`主动发消息给 ${userId} 失败:`, err.message);
    }
  }

  async _sendDailyBriefing() {
    if (config.DAILY_BRIEFING_USERS.length === 0) return;

    const prompt =
      `你是每日简报助手。生成一条今日简报，控制在200字以内，包含三部分：\n` +
      `1. 一句简短有力的励志金句（不要 cheesy）\n` +
      `2. 提醒检查今天的最高优先级任务\n` +
      `3. 一个关于生产力或 AI 的有用小知识\n\n` +
      `格式简洁，适合飞书消息阅读。`;

    try {
      const { message } = await chat([
        { role: 'system', content: '你是一个每日简报助手。' },
        { role: 'user', content: prompt },
      ]);
      const content = message.content;

      for (const userId of config.DAILY_BRIEFING_USERS) {
        await this._sendToUser(userId, `🌅 早安简报\n\n${content}`);
      }
      console.log(`📅 定时简报已发送给 ${config.DAILY_BRIEFING_USERS.length} 位用户`);
    } catch (err) {
      console.error('生成定时简报失败:', err.message);
    }
  }

  _startCron() {
    if (config.DAILY_BRIEFING_USERS.length === 0) return;

    const hour = config.DAILY_BRIEFING_HOUR;
    const cronExpr = `0 ${hour} * * *`; // 每天指定小时的第 0 分钟
    cron.schedule(cronExpr, () => this._sendDailyBriefing());
    console.log(`📅 定时简报已设置: 每天 ${hour}:00`);
  }

  run(port = config.PORT) {
    const app = this.createApp();
    this._startCron();

    console.log(`🚀 ${config.AGENT_NAME} 启动中...`);
    console.log(`📡 监听端口: ${port}`);
    console.log(`🤖 模型: ${config.LLM_MODEL}`);

    app.listen(port, '0.0.0.0', () => {
      console.log(`✅ 服务已启动: http://0.0.0.0:${port}`);
    });
  }
}

module.exports = { FeishuBot };
