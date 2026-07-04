/**
 * 工具集 - 搜索、笔记等
 */
const axios = require('axios');
const { config } = require('./config');
const { saveNote, getNotes } = require('./memory');

function getTools() {
  const tools = [];

  if (config.ENABLE_WEB_SEARCH) {
    tools.push({
      type: 'function',
      function: {
        name: 'web_search',
        description: '搜索互联网获取实时信息',
        parameters: {
          type: 'object',
          properties: {
            query: {
              type: 'string',
              description: '搜索关键词',
            },
          },
          required: ['query'],
        },
      },
    });
  }

  if (config.ENABLE_FILE_TOOLS) {
    tools.push({
      type: 'function',
      function: {
        name: 'save_note',
        description: '保存一条笔记供以后查阅',
        parameters: {
          type: 'object',
          properties: {
            content: {
              type: 'string',
              description: '笔记内容',
            },
          },
          required: ['content'],
        },
      },
    });

    tools.push({
      type: 'function',
      function: {
        name: 'read_notes',
        description: '读取最近保存的笔记',
        parameters: {
          type: 'object',
          properties: {},
        },
      },
    });
  }

  return tools;
}

async function execute(toolCall, userId) {
  const name = toolCall.function.name;
  const args = JSON.parse(toolCall.function.arguments || '{}');

  switch (name) {
    case 'web_search':
      return await webSearch(args.query || '');
    case 'save_note':
      return saveNoteTool(userId, args.content || '');
    case 'read_notes':
      return readNotesTool(userId);
    default:
      return `未知工具: ${name}`;
  }
}

async function webSearch(query) {
  if (!config.TAVILY_API_KEY) {
    return `[搜索功能] 正在搜索: ${query}\n（请配置 TAVILY_API_KEY 以启用真实搜索）`;
  }

  try {
    const res = await axios.post(
      'https://api.tavily.com/search',
      {
        api_key: config.TAVILY_API_KEY,
        query,
        search_depth: 'basic',
        max_results: 5,
        include_answer: true,
      },
      { timeout: 15000 }
    );

    const { results, answer } = res.data;
    let output = '';
    if (answer) {
      output += `🔍 搜索摘要：${answer}\n\n`;
    }
    output += '📎 相关来源：\n';
    results.forEach((r, i) => {
      output += `${i + 1}. ${r.title}\n   ${r.url}\n   ${r.content.slice(0, 150)}...\n\n`;
    });
    return output.trim();
  } catch (err) {
    return `❌ 搜索失败: ${err.response?.data?.error || err.message}`;
  }
}

function saveNoteTool(userId, content) {
  saveNote(userId, content);
  return `✅ 笔记已保存: ${content.slice(0, 50)}...`;
}

function readNotesTool(userId) {
  const notes = getNotes(userId);
  if (notes.length === 0) return '📭 暂无笔记';
  return '📝 最近笔记:\n' + notes.join('\n');
}

module.exports = { getTools, execute };
