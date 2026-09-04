const nodemailer = require('nodemailer');
const config = require('../config/env');

let transporter = null;

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: {
        user: config.smtp.user,
        pass: config.smtp.pass,
      },
    });
  }
  return transporter;
}

const emailService = {
  getTransporter,
  async sendEmail({ to, subject, html, text, from = 'info@keebus.com' }) {
    try {
      const client = getTransporter();
      const info = await client.sendMail({
        from,
        to,
        subject,
        text,
        html,
      });
      console.log('Email sent: %s', info.messageId);
      return { success: true, messageId: info.messageId };
    } catch (err) {
      console.error('Email sendMail error:', err.message);
      return { success: false, error: err.message };
    }
  },
};

module.exports = emailService;
