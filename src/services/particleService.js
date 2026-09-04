const axios = require('axios');
const config = require('../config/env');

function getDeviceToken(deviceId) {
  return config.particle.altUnits.includes(String(deviceId))
    ? config.particle.altToken
    : config.particle.token;
}

const particleService = {
  async getDeviceInfo(deviceId) {
    const token = getDeviceToken(deviceId);
    const url = `${config.particle.apiUrl}/${deviceId}/?access_token=${token}`;
    try {
      const response = await axios.get(url, {
        headers: { accept: 'application/json' },
        timeout: 15000,
      });
      const data = response.data || {};
      return {
        connected: Boolean(data.connected),
        cellular: data.cellular,
        last_heard: data.last_heard,
      };
    } catch (err) {
      console.error(`Particle getDeviceInfo error for ${deviceId}:`, err.message);
      return { error: 'Failed to retrieve device info', message: err.message };
    }
  },

  async callDeviceConfig(deviceId, arg) {
    const token = getDeviceToken(deviceId);
    const url = `${config.particle.apiUrl}/${deviceId}/config?access_token=${token}`;
    try {
      const response = await axios.post(url, arg, {
        headers: {
          accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        timeout: 15000,
      });
      return response.data;
    } catch (err) {
      console.error(`Particle callDeviceConfig error for ${deviceId}:`, err.message);
      return { error: 'Failed to update device config', message: err.message };
    }
  },

  async callDeviceFunction(deviceId, fn, arg) {
    const token = getDeviceToken(deviceId);
    const url = `${config.particle.apiUrl}/${deviceId}/${fn}/?access_token=${token}`;
    try {
      const response = await axios.post(url, { arg }, {
        headers: {
          accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        timeout: 15000,
      });
      return response.data;
    } catch (err) {
      console.error(`Particle callDeviceFunction error for ${deviceId}/${fn}:`, err.message);
      return { error: 'Failed to call device function', message: err.message };
    }
  },
};

module.exports = particleService;
