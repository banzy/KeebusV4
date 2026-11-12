const axios = require('axios');
const chalk = require('chalk');
const moment = require('moment-timezone');
const { getAsync, setAsync } = require('../config/kvStore');

let currentDST = false;

function isDateWithinRange(date, startDate, endDate) {
  return date.isSameOrAfter(startDate) && date.isSameOrBefore(endDate);
}

function checkIfWithinDSTChangeWindow() {
  const today = moment();
  const dstStart = moment().startOf('year').tz('Europe/Paris').startOf('dst');
  const dstEnd = moment().startOf('year').tz('Europe/Paris').endOf('dst');

  return (
    isDateWithinRange(today, dstStart.clone().subtract(3, 'days'), dstStart) ||
    isDateWithinRange(today, dstEnd.clone().subtract(3, 'days'), dstEnd)
  );
}

const atomicTimeService = {
  getDST() {
    return currentDST;
  },

  checkIfWithinDSTChangeWindow,

  async fetchAtomicTime() {
    try {
      const res = await axios.get('https://worldtimeapi.org/api/ip', { timeout: 8000 });
      if (res.data && res.data.datetime) {
        console.log(chalk.red(`******** Atomic Clock: ${res.data.datetime.split('T')[1]}`));
      }
      return res.data;
    } catch (err) {
      console.warn('WorldTimeAPI lookup failed:', err.message);
      return null;
    }
  },

  async checkAtomic(forceAtomic = false) {
    try {
      const lastAtmClockupd = await getAsync('lastAtmClockupd');
      const cachedDst = await getAsync('DST');
      if (cachedDst !== null) {
        currentDST = cachedDst === 'true' || cachedDst === true;
      }

      const diffMins = lastAtmClockupd ? (Date.now() - Number(lastAtmClockupd)) / 60000 : 9999;
      if (forceAtomic || !lastAtmClockupd || diffMins > 1380) {
        const atmData = await this.fetchAtomicTime();
        if (atmData) {
          currentDST = Boolean(atmData.dst);
        } else {
          // WorldTimeAPI is often down. CET/CEST (Europe/Paris) matches the 3600/7200 offsets.
          currentDST = moment.tz('Europe/Paris').isDST();
          console.warn(`WorldTimeAPI unavailable, Europe/Paris DST fallback: ${currentDST}`);
        }
        await setAsync('lastAtmClockupd', Date.now());
        await setAsync('DST', String(currentDST));
      }
    } catch (err) {
      console.error('checkAtomic error:', err.message);
    }
    return currentDST;
  },
};

module.exports = atomicTimeService;
