/**
 * 配置加载模块
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../config/.env') });

const config = {
  // LLM 配置
  LLM_PROVIDER: process.env.LLM_PROVIDER || 'deepseek',
  LLM_API_KEY: process.env.LLM_API_KEY || '',
  LLM_BASE_URL: process.env.LLM_BASE_URL || 'https://api.deepseek.com/v1',
  LLM_MODEL: process.env.LLM_MODEL || 'deepseek-chat',

  // 飞书配置
  FEISHU_APP_ID: process.env.FEISHU_APP_ID || '',
  FEISHU_APP_SECRET: process.env.FEISHU_APP_SECRET || '',
  FEISHU_ENCRYPT_KEY: process.env.FEISHU_ENCRYPT_KEY || '',
  FEISHU_VERIFICATION_TOKEN: process.env.FEISHU_VERIFICATION_TOKEN || '',

  // Agent 配置
  AGENT_NAME: process.env.AGENT_NAME || 'Agent',
  AGENT_PERSONA: process.env.AGENT_PERSONA || '你是一个AI助手。',
  MAX_CONTEXT_MESSAGES: parseInt(process.env.MAX_CONTEXT_MESSAGES || '20', 10),
  ENABLE_WEB_SEARCH: (process.env.ENABLE_WEB_SEARCH || 'true').toLowerCase() === 'true',
  ENABLE_FILE_TOOLS: (process.env.ENABLE_FILE_TOOLS || 'true').toLowerCase() === 'true',

  // 白名单
  ALLOWED_USERS: (process.env.ALLOWED_USERS || '')
    .split(',')
    .map((u) => u.trim())
    .filter((u) => u),

  // Tavily 搜索配置
  TAVILY_API_KEY: process.env.TAVILY_API_KEY || '',

  // 定时简报配置
  DAILY_BRIEFING_USERS: (process.env.DAILY_BRIEFING_USERS || '')
    .split(',')
    .map((u) => u.trim())
    .filter((u) => u),
  DAILY_BRIEFING_HOUR: process.env.DAILY_BRIEFING_HOUR
    ? parseInt(process.env.DAILY_BRIEFING_HOUR, 10)
    : 8,
  DATA_DIR: process.env.DATA_DIR || './data',
  PORT: parseInt(process.env.PORT || '8080', 10),
};

function validate() {
  if (!config.LLM_API_KEY) throw new Error('LLM_API_KEY 未设置');
  if (!config.FEISHU_APP_ID) throw new Error('FEISHU_APP_ID 未设置');
  if (!config.FEISHU_APP_SECRET) throw new Error('FEISHU_APP_SECRET 未设置');
  console.log(`✅ 配置验证通过 | 模型: ${config.LLM_MODEL} | Agent: ${config.AGENT_NAME}`);
}

module.exports = { config, validate };
