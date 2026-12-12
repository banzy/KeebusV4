const TelegramBot = require('node-telegram-bot-api');
const chalk = require('chalk');
const config = require('../config/env');

let bot = null;
let botCrt = null;

function initTelegram() {
  if (bot) return bot;

  if (!config.telegram.enabled) {
    console.log(chalk.yellow('Telegram bot skipped (TELEGRAM_ENABLED=false).'));
    return null;
  }

  try {
    if (config.telegram.token) {
      bot = new TelegramBot(config.telegram.token, { polling: true });

      bot.onText(/[T|t]est/, (msg) => {
        const chatId = msg.chat.id;
        bot.sendMessage(chatId, 'Test return msg OK', { parse_mode: 'HTML' });
      });

      bot.onText(/reg_[0-9a-f]+/, async (msg) => {
        try {
          await bot.sendMessage(
            msg.chat.id,
            `Your ID for this Telegram bot 'keebusbot', is: <b>${msg.chat.id}</b>\nUse this number to receive alert messages from Keebus.`,
            { parse_mode: 'HTML' },
          );
        } catch (err) {
          console.error('Telegram reg error:', err.message);
        }
      });

      bot.on('polling_error', (error) => {
        console.warn('Telegram polling error:', error.message || error);
      });

      if (config.telegram.restartAlert) {
        bot.sendMessage(config.telegram.adminChatId, 'keebus.pro re-started', {
          parse_mode: 'HTML',
        }).catch((err) => {
          console.error('Telegram restart-alert send failed:', err.message);
        });
      }
      console.log(chalk.keyword('lime')('Telegram bot initialized.'));
    }

    if (config.telegram.cryptoToken) {
      try {
        botCrt = new TelegramBot(config.telegram.cryptoToken, { polling: false });
      } catch (e) {
        // Crypto bot optional
      }
    }
  } catch (err) {
    console.error('Failed to initialize Telegram bots:', err.message);
  }

  return bot;
}

const telegramService = {
  initTelegram,
  getBot: () => bot,
  async sendMessage(chatId, message, options = { parse_mode: 'HTML' }) {
    if (!bot) initTelegram();
    if (!bot) return false;
    try {
      return await bot.sendMessage(String(chatId), message, options);
    } catch (err) {
      console.error('Telegram sendMessage error:', err.message);
      return false;
    }
  },
};

module.exports = telegramService;
