const express = require('express');
const emailService = require('../services/emailService');
const telegramService = require('../services/telegramService');
const pushoverService = require('../services/pushoverService');

const router = express.Router();

function isValidEmail(email) {
  return /^.+@.+\..+$/.test(email);
}

// POST /sendEmail
router.post('/sendEmail', async (req, res) => {
  const { email, subject, text, html } = req.body;
  if (email && isValidEmail(email)) {
    const result = await emailService.sendEmail({
      to: email,
      subject: subject || 'Keebus Notification',
      text: text || '',
      html: html || undefined,
    });
    return res.status(200).send(result.success);
  }
  return res.status(200).send(false);
});

// POST /sendTelegram
router.post('/sendTelegram', async (req, res) => {
  const { id, msg } = req.body;
  if (id && msg) {
    const result = await telegramService.sendMessage(id, msg);
    return res.status(200).send(Boolean(result));
  }
  return res.status(200).send(false);
});

// POST /push
router.post('/push', async (req, res) => {
  const { title, msg } = req.body;
  if (title && msg) {
    const result = await pushoverService.send(title, msg);
    return res.status(200).json(result);
  }
  return res.status(400).json({ error: 'title and msg required' });
});

module.exports = router;
