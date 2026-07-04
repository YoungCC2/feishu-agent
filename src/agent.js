/**
 * Agent 核心 - 工具调用 + 记忆 + 循环
 */
const { config } = require('./config');
const { chat } = require('./llm');
const { getContext, addMessage, addCost } = require('./memory');
const { getTools, execute } = require('./tools');

class Agent {
  constructor() {
    this.name = config.AGENT_NAME;
    this.persona = config.AGENT_PERSONA;
  }

  async run(userId, userMessage) {
    // 1. 加载上下文
    const context = getContext(userId);

    // 2. 构建 system prompt
    const systemMsg = {
      role: 'system',
      content:
        `你是${this.name}。${this.persona}\n\n` +
        `你有以下工具可用:\n` +
        `- web_search: 搜索互联网获取实时信息\n` +
        `- save_note: 保存笔记\n` +
        `- read_notes: 读取笔记\n\n` +
        `需要时主动调用工具，不要询问用户是否需要。`,
    };

    const messages = [systemMsg, ...context, { role: 'user', content: userMessage }];

    // 3. 第一次 LLM 调用（可能触发工具）
    const tools = getTools();
    const { message: response, usage: usage1 } = await chat(
      messages,
      tools.length > 0 ? tools : null
    );

    // 记录 token 消耗
    if (usage1) {
      addCost(userId, usage1.prompt_tokens || 0, usage1.completion_tokens || 0);
    }

    // 4. 保存用户消息
    addMessage(userId, 'user', userMessage);

    // 5. 处理工具调用
    if (response.tool_calls && response.tool_calls.length > 0) {
      // 保存 assistant 的工具调用请求
      addMessage(userId, 'assistant', response.content || '', response.tool_calls);

      // 执行每个工具
      for (const tc of response.tool_calls) {
        const result = await execute(tc, userId);
        addMessage(userId, 'tool', result);
      }

      // 6. 第二次 LLM 调用（带工具结果）
      const finalMessages = [systemMsg, ...getContext(userId)];
      const { message: finalResponse, usage: usage2 } = await chat(finalMessages);
      if (usage2) {
        addCost(userId, usage2.prompt_tokens || 0, usage2.completion_tokens || 0);
      }
      addMessage(userId, 'assistant', finalResponse.content);
      return finalResponse.content;
    } else {
      // 直接返回回复
      addMessage(userId, 'assistant', response.content);
      return response.content;
    }
  }

  clearMemory(userId) {
    const { clearContext } = require('./memory');
    clearContext(userId);
    return '🧹 对话历史已清空';
  }
}

module.exports = { Agent };
