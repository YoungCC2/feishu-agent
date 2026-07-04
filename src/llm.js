/**
 * LLM 调用模块 - 支持 DeepSeek / Kimi / OpenAI 兼容
 */
const axios = require('axios');
const { config } = require('./config');

const client = axios.create({
  baseURL: config.LLM_BASE_URL,
  headers: {
    Authorization: `Bearer ${config.LLM_API_KEY}`,
    'Content-Type': 'application/json',
  },
  timeout: 60000,
});

async function chat(messages, tools = null, temperature = 0.7) {
  const payload = {
    model: config.LLM_MODEL,
    messages,
    temperature,
  };
  if (tools && tools.length > 0) {
    payload.tools = tools;
    payload.tool_choice = 'auto';
  }

  try {
    const res = await client.post('/chat/completions', payload);
    return {
      message: res.data.choices[0].message,
      usage: res.data.usage || null,
    };
  } catch (err) {
    const msg = err.response?.data?.error?.message || err.message;
    console.error('❌ LLM 调用失败:', msg);
    throw new Error(`LLM 调用失败: ${msg}`);
  }
}

async function* chatStream(messages, temperature = 0.7) {
  try {
    const res = await client.post(
      '/chat/completions',
      {
        model: config.LLM_MODEL,
        messages,
        temperature,
        stream: true,
      },
      { responseType: 'stream' }
    );

    let buffer = '';
    for await (const chunk of res.data) {
      buffer += chunk.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.trim() || line === 'data: [DONE]') continue;
        if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6));
            const content = data.choices?.[0]?.delta?.content;
            if (content) yield content;
          } catch {
            // 忽略解析失败的 chunk
          }
        }
      }
    }
  } catch (err) {
    const msg = err.response?.data?.error?.message || err.message;
    console.error('❌ 流式调用失败:', msg);
    throw new Error(`流式调用失败: ${msg}`);
  }
}

module.exports = { chat, chatStream };
