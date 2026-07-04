/**
 * 入口文件
 */
const { validate } = require('./config');
const { FeishuBot } = require('./feishuClient');

function main() {
  validate();
  const bot = new FeishuBot();
  bot.run();
}

main();
