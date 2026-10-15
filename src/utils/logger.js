const fs = require('fs');
const path = require('path');
const config = require('../config/env');

const logDir = path.join(__dirname, '../../logs');
if (!fs.existsSync(logDir)) {
  try {
    fs.mkdirSync(logDir, { recursive: true });
  } catch (e) {
    // Ignore
  }
}

function appendLogFile(filename, content) {
  const filePath = path.join(logDir, filename);
  const line = `[${new Date().toISOString()}] ${typeof content === 'string' ? content : JSON.stringify(content)}\n`;
  fs.appendFile(filePath, line, (err) => {
    if (err) console.error(`Error appending to ${filename}:`, err.message);
  });
}

const logger = {
  info(...args) {
    console.log(...args);
  },
  warn(...args) {
    console.warn(...args);
  },
  error(...args) {
    console.error(...args);
    appendLogFile('errors.log', args.join(' '));
  },
  order(payload) {
    if (config.misc.orderLogEnabled) {
      appendLogFile('orders.log', payload);
    }
  },
  sap(event) {
    appendLogFile('sap_create_ticket_attempts.log', event);
  },
  // Exact request body sent to SAP /crea_ticket, one line per attempt, nothing else
  sapBody(body) {
    appendLogFile('sap_body_sent.log', body);
  },
  // Payload forwarded to SAP by /SAP_crea_ticket (old: "SAP FWD" in logsstops.txt)
  sapForward(event) {
    appendLogFile('sap_forwarded.txt', event);
  },
  // Rejected or failed /SAP_crea_ticket requests (old: "SAP ERROR")
  sapError(event) {
    appendLogFile('sap_errors.txt', event);
  },
  stop(payload) {
    appendLogFile('stops.log', payload);
  },
};

module.exports = logger;
