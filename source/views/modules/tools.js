import axios from 'axios';
import React from 'react';
// import Config from '../components/config';
import { isArray, isObject } from 'util';
const HOST = 'https://keebus.pro'; //!!!!warning
//const HOST = 'http://localhost:5000';

const tools = {
  ts_rebound: 0,
  kwhprice: 0.11822,
  CO2: 0.649,
  binaryCycle: false,
  heatmapCoef: 265,
  unitsLines: {
    B21: { unit: '110100001', cnt: 'CN1' },
    C11: { unit: '110100001', cnt: 'CN2' },
    X00: { unit: '110100002', cnt: 'CN1' },
    X01: { unit: '110100002', cnt: 'CN2' },
    B85: { unit: '110100003', cnt: 'CN1' },
    B31: { unit: '110100003', cnt: 'CN3' },
    B59: { unit: '110100004', cnt: 'CN1' },
    B51: { unit: '110100004', cnt: 'CN2' },
    B12: { unit: '110100005', cnt: 'CN1' },
    B13: { unit: '110100005', cnt: 'CN2' },
    B41: { unit: '110100006', cnt: 'CN1' },
    B42: { unit: '110100006', cnt: 'CN2' },
    B83: { unit: '110100007', cnt: 'CN1' },
    B84: { unit: '110100007', cnt: 'CN2' },
    B58: { unit: '110100008', cnt: 'CN1' },
    B56: { unit: '110100008', cnt: 'CN2' },
  },
  browserSize: () => {
    const w = window,
      d = document,
      e = d.documentElement,
      g = d.getElementsByTagName('body')[0],
      x = w.innerWidth || e.clientWidth || g.clientWidth,
      y = w.innerHeight || e.clientHeight || g.clientHeight;
    return { x: x, y: y };
  },
  numberWithCommas: (x, d = 1) =>
    x.toFixed(d).replace(/\B(?=(\d{3})+(?!\d))/g, ','),
  isEmpty(obj) {
    for (let key in obj) {
      if (obj.hasOwnProperty(key)) return false;
    }
    return true;
  },
  delayPromised: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  swap(obj) {
    const ret = {};
    for (let key in obj) {
      ret[obj[key]] = key;
    }
    return ret;
  },
  resolveAfterNSeconds(n = 2) {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve(`resolved after ${n}s`);
      }, 1000 * n);
    });
  },
  isDST(d = new Date()) {
    const jan = new Date(d.getFullYear(), 0, 1).getTimezoneOffset();
    const jul = new Date(d.getFullYear(), 6, 1).getTimezoneOffset();
    return Math.max(jan, jul) !== d.getTimezoneOffset();
  },
  async atomicTimeDST() {
    return axios
      .get('https://worldtimeapi.org/api/ip')
      .then((res) => res.data)
      .catch((err) => err);
  },
  arrayToVector: function (arr = [], ordinal = 1) {
    return arr.map((i) => i[ordinal]);
  },
  vectorFromObjectsKey(
    ArrayOfObjects = [],
    wantedkey = 'id',
    uniquekey = false
  ) {
    const arr = ArrayOfObjects.map((obj) => {
      const val = Object.entries(obj)
        .filter(([key, value]) => key === wantedkey)
        .map(([key, value]) => value)[0];
      return val;
    });
    return [...new Set(arr.filter((e) => !!e).sort())];
  },
  dateFromEpoch: function (tm) {
    const a = new Date(tm);
    return [a.getFullYear(), a.getMonth(), a.getDate()];
  },
  hourFromEpoch: function (tm = Date.now()) {
    const a = new Date(tm);
    return a.getHours();
  },
  timeConverterOpts: function (ts, returnObj = true) {
    const a = ts > 1e12 ? new Date(ts) : new Date(ts * 1000);
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    const year = a.getFullYear();
    const month = months[a.getMonth()];
    const day = a.getDate();
    const hour = a.getHours();
    const min = a.getMinutes() < 10 ? '0' + a.getMinutes() : a.getMinutes();
    const sec = a.getSeconds() < 10 ? '0' + a.getSeconds() : a.getSeconds();
    if (returnObj)
      return {
        day,
        month,
        nmonth: a.getMonth(),
        year,
        hour,
        min: parseInt(min),
        sec: parseInt(sec),
      };
    else
      return (
        day + ' ' + month + ' ' + year + ' ' + hour + ':' + min + ':' + sec
      );
  },
  xcd(ts = Date.now(), date = true, offset = 0) {
    const t = this.timeConverterOpts(ts + offset * 3600, true);
    // For midnight hours (00:00-05:59), always show the date to provide context
    const showDate = date || (t.hour >= 0 && t.hour < 6);
    return showDate
      ? `${t.day} ${t.month} ${parseInt(t.hour) < 10 ? `0${t.hour}` : t.hour}:${
          parseInt(t.min) < 10 ? '0' + t.min : t.min
        }`
      : `${parseInt(t.hour) < 10 ? `0${t.hour}` : t.hour}:${
          parseInt(t.min) < 10 ? '0' + t.min : t.min
        }`;
  },
  xcdsimple(ts) {
    const t = this.timeConverterOpts(ts, true);
    return `${t.day} ${t.month} ${t.year}`;
  },
  timetoZeroSecs: function (ms) {
    return Math.floor(ms / 60000) * 60000;
  },
  timetoZeroMins: function (ms) {
    return parseInt(ms / 3600000) * 3600000;
  },
  timetoZeroHours: function (ts) {
    //return parseInt(ms/86400000) * 86400000 // check the time zone!
    return new Date(ts).setHours(0, 0, 0, 0);
  },
  // isToday(ts){
  //   return new Date(ts).setHours(0, 0, 0, 0) === new Date().setHours(0, 0, 0, 0);
  // },
  isSameDay(ts1, ts2orToday = new Date().setHours(0, 0, 0, 0)) {
    return new Date(ts1).setHours(0, 0, 0, 0) === ts2orToday;
  },
  average: (data) => data.reduce((sum, value) => sum + value, 0) / data.length,

  epochAthisHMtimePastDays: function (hm = '00:00', daydiff = 1) {
    const h = hm.split(':');
    const currentDate = new Date();
    currentDate.setHours(h[0], h[1], 0, 0);
    const targetDate = new Date(
      currentDate.getTime() - (86400000 * daydiff - 3600000)
    );
    return targetDate.getTime();
  },
  epochAthisHMtime: function (hm = '00:00', daydiff = 0) {
    // '10:00'
    const h = hm.split(':');
    return new Date().setHours(h[0], h[1], 0, 0) + 86400000 * daydiff;
  },
  epochAthisHMtimeAny: function (hm = '00:00', epoch = Date.now()) {
    // '10:00'
    const h = hm.split(':');
    const tm = this.timeConverterOpts(epoch);
    // const tsmd = Date.parse(tm.day+" "+tm.month+" "+tm.year+" "+h[0]+":"+ h[1]); //ok
    const tsmd = Date.parse(
      `${tm.year}/${tm.nmonth + 1}/${tm.day} ${h[0]}:${h[1]}`
    );
    //console.log('tsmd 1 ---------------',tm);
    // console.log('tsmd 2 ---------------',this.timeConverterOpts(tsmd,false));
    return tsmd;
  },
  ISODateToEpoch(isodate) {
    return new Date(isodate).getTime() / 1000;
  },
  epochAthisTimeFullDate: function (hm = '00:00', date = '01/01/2020') {
    // '10:00'
    const h = hm.split(':');
    const tsd = date.split('/');
    const tsmd = Date.parse(
      tsd[2] + '/' + tsd[1] + '/' + tsd[0] + ' ' + h[0] + ':' + h[1]
    );
    // console.log('tsmd 1 ---------------',tsmd);
    // console.log('tsmd 2 ---------------',this.timeConverterOpts(tsmd,false));
    return tsmd;
  },
  summaryCalendar: (unixTStart) => {
    const d = new Date(unixTStart);
    const n = d.getDay();
    // console.log('tsmd 3 ---------------',n);
    return n;
  },
  averageDaysRange: function (arr = []) {
    const avgBar = [];
    let start = this.epochAthisHMtimeAny('00:00', parseInt(arr[0][0]));
    let sum = 0,
      inc = 0;
    arr.forEach((item) => {
      if (item[0] < start + 86400000) {
        sum += item[1];
        inc++;
      } else {
        avgBar.push(Math.round((sum / inc) * 10) / 10);
        start += 86400000;
        sum = inc = 0;
      }
    });
    avgBar.push(Math.round((sum / inc) * 10) / 10);
    return avgBar;
  },
  averageDays: function (arr = [], dayslen = 2) {
    const avgBar = [];
    let start = this.epochAthisHMtime('00:00', 1 - dayslen);
    let cut = arr.filter((obj) => obj[0] > start);
    let sum = 0,
      inc = 0;
    cut.forEach((item) => {
      if (item[0] < start + 86400000) {
        sum += item[1];
        inc++;
      } else {
        avgBar.push(Math.round((sum / inc) * 10) / 10);
        start += 86400000;
        sum = inc = 0;
      }
    });
    cut = null;
    return avgBar;
  },
  dataAverager: function (arr = [], hours = 24, bars = 24) {
    const now = arr[arr.length - 1][0];
    const cut = arr.filter(function (x) {
      return now - x[0] < 3.6e6 * hours;
    });
    const step = parseInt(cut.length / bars);
    let incStep = 0,
      block = 0,
      avg = 0;
    const avgBar = [];
    const yvals = [];
    cut.map((item) => yvals.push(item[1]));
    const average = (arr) => arr.reduce((p, c) => p + c, 0) / arr.length;
    let ymin = Math.min.apply(null, yvals);
    let ymax = Math.max.apply(null, yvals);
    const avgr = average(yvals);
    const mid = (ymax - ymin) / 2;
    if (!this.binaryCycle) {
      for (let n = 0; n < cut.length; n++) {
        if (incStep < step) {
          avg += cut[n][1];
          avgBar[block] = Math.abs(parseInt(avg / step));
          incStep++;
        } else {
          avg = 0;
          incStep = 0;
          block++;
        }
      }
    } else {
      for (let n = 0; n < cut.length; n++) {
        if (incStep < step) {
          avg += cut[n][1];
          avgBar[block] = Math.abs((cut[n][1] > avgr) * 1); // boolean to int
          incStep++;
        } else {
          avg = 0;
          incStep = 0;
          block++;
        }
      }
      ymax = 3; //manual adjust
    }
    ymin = Math.abs(ymin);
    ymax = Math.abs(ymax);
    if (ymax < ymin) {
      [ymax, ymin] = [ymin, ymax];
    } //swap variables
    return {
      avgBar: avgBar,
      xmin: cut[0][0],
      xmax: cut[cut.length - 1][0],
      ymin,
      ymax,
      mid,
      avg: Math.abs(avgr),
    };
  },
  barGraph: function (data, hours = 24, heightredux = 0.14) {
    //forced reduced 14%
    const avgs = this.dataAverager(data, hours); //24 hours default
    const maxHeight = avgs.ymax * (1 + heightredux);
    const d = new Date(avgs.xmin);
    const fhour = d.getHours();
    //console.log(timeConverter(avgs.min));
    //console.log(timeConverter(avgs.max));
    const topVertical = 42; //max pixels
    let inc = 1;
    let h;
    let graphBars = '<ul class="barGraph">';
    for (let n = 0; n < avgs.avgBar.length; n++) {
      h = n + fhour > 23 ? n + fhour - 24 : n + fhour;
      //console.log('avgs.avgBar[n]',avgs.avgBar[n],maxHeight + ' '+  heightredux);
      graphBars +=
        '<li class="p1 cc9" title="' +
        h +
        ':00" style="height: ' +
        parseInt(avgs.avgBar[n] / (maxHeight / topVertical)) +
        'px; left: ' +
        inc +
        'px;"></li>';
      inc += 6;
    }
    graphBars += '</ul><div class="titlebars">last 24 hours</div>';
    return graphBars;
  },
  addZeroes(num) {
    const dec = String(num).split('.')[1];
    const len = dec && dec.length > 2 ? dec.length : 2;
    return Number(num).toFixed(len);
  },
  nameFromObjId: function (obj, id = 0, field = 'name', idf = 'id') {
    const itm = obj.filter((e) =>
      String(e[idf]) === String(id) ? e[field] : null
    );
    return itm[0] !== undefined ? itm[0][field] : null;
  },
  objectFromId: function (obj, id = 0, idf = '_id') {
    return obj.filter((e) => (String(e[idf]) === String(id) ? e : null));
  },
  extractArrayFromKey(ArrayOfObjects, wantedkey) {
    return ArrayOfObjects.map((obj) => {
      let val = null;
      Object.entries(obj).forEach(([key, value]) => {
        if (key === wantedkey) val = value;
      });
      return val;
    });
  },
  extractArrayFromArrayKeys(ArrayOfObjects, wantedkeysArr = []) {
    return ArrayOfObjects.map((obj, i) => {
      const val = [];
      Object.entries(obj).forEach(([key, value]) => {
        if (wantedkeysArr.includes(key)) val[key] = value;
      });
      return val;
    });
  },
  asyncLoop(url, buffer, callback) {
    async function asyncForEach(array, callback) {
      for (let index = 0; index < array.length; index++) {
        await callback(array[index], index, array);
      }
    }
    const startLoop = async () => {
      await asyncForEach(buffer, async (n) => {
        await axios
          .post(url, n)
          .then((res) => {
            //console.log('obj',n)
            console.log('res.data', res.data);
          })
          .catch((error) => true);
        // const fnt = (url,obj) => axios.get(url,obj)...  await fnt(url,n);   if  function is out to this fn
        console.log(n);
      });
      //console.log('Done')
      callback(true);
    };
    startLoop();
    // https://keebus.com/delay?t=2000
  },
  filterbyNextEqual: (data, thrs = 2.5) => {
    //filter based on equality
    let res = [[data[0][0], data[0][1]]];
    //let thrs = 2; // % percentage of variance, 0 removes same values, negative returns all
    thrs /= 100;
    for (var i = 1; i < data.length; i++) {
      //console.log(100 * Math.abs(data[i-1][1] - data[i][1]) /data[i][1]);
      if (Math.abs(data[i - 1][1] - data[i][1]) / data[i][1] > thrs)
        res.push([data[i][0], data[i][1]]);
    }
    return res;
  },
  getUnixTimeObjectId: (_id) => {
    const tm = typeof _id != 'undefined' ? _id.toString().substring(0, 8) : 0;
    return parseInt(tm, 16);
  },
  objectIdFromDate: (date) => {
    if (typeof date === 'string') date = new Date(date);
    return Math.floor(date.getTime() / 1000).toString(16) + '0000000000000000';
  },
  objectIdFromEpoch: (tm) => {
    // console.log('timestamp ------> ',timestamp);
    if (tm > 1e12) tm /= 1000;
    return tm.toString(16) + '0000000000000000';
  },
  timeConverter: (tm, showSeconds = true) => {
    if (isNaN(tm)) {
      return 'Call error!';
    } else {
      tm = tm || 0;
      // let a = new Date(tm);
      const a = tm > 1e12 ? new Date(tm) : new Date(tm * 1000);
      let m = a.getMinutes();
      let s = a.getSeconds();
      let months = [
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'May',
        'Jun',
        'Jul',
        'Aug',
        'Sep',
        'Oct',
        'Nov',
        'Dec',
      ];
      if (m < 10) m = '0' + m;
      if (s < 10) s = '0' + s;
      const str =
        a.getDate() +
        '-' +
        months[a.getMonth()] +
        '-' +
        a.getFullYear() +
        ' ' +
        a.getHours() +
        ':' +
        m;
      return showSeconds ? str + ':' + s : str;
    }
  },
  timeConvSimple: (tm) => {
    tm = tm || 0;
    const a = new Date(tm * 1000);
    return `${a.getDate()}-${a.getMonth() + 1}-${a.getFullYear()}`;
  },
  // timeConvSimpleH: tm => {
  //   tm = tm || 0;
  //   let a = new Date(tm*1000);
  //   return `${a.getDate()}-${a.getMonth()+1}-${a.getFullYear()} ${a.getHours()}`;
  // },
  timeToTS: (str) => {
    return Math.round(Date.parse(str));
  },
  dateAndHour(tmx) {
    tmx = tmx || 0;
    const a = new Date(tmx);
    let m = a.getMonth() + 1;
    let mt = a.getMinutes();
    if (m < 10) m = '0' + m;
    if (mt < 10) mt = '0' + mt;
    return [`${a.getDate()}/${m}/${a.getFullYear()}`, `${a.getHours()}:${mt}`];
  },
  diffToNow(str) {
    // console.log(Date.now(),this.timeToTS(str));
    return Math.abs(parseInt((Date.now() - this.timeToTS(str)) / 1000));
  },
  toHHMM: (tm = 0) => {
    let h = new Date(tm).getHours();
    let m = new Date(tm).getMinutes();
    h = h < 10 ? '0' + h : h;
    m = m < 10 ? '0' + m : m;
    return h + ':' + m;
  },
  toH: (tm = 0) => {
    return new Date(tm).getHours();
  },
  toD: (tm = 0) => {
    return new Date(tm).getDate();
  },
  getDataFromQuery: (url, cb) => {
    console.log(url);
    axios.get(url).then(
      (res) => {
        cb(res.data);
        console.log(res.data);
      },
      (res) => {
        throw new Error('error', res);
      }
    );
  },
  postData: (url, obj, cb) => {
    //console.log(url)
    axios
      .post(url, obj)
      .then((res) => {
        cb(res.data);
        //console.log(res.data);
      })
      .catch((error) => {
        console.log(error);
      });
  },
  getObjectKey: (object = {}) => {
    return Object.keys(object) ? Object.keys(object)[0] : '';
  },
  getObjectValues: (object = {}) => {
    return Object.values(object) ? Object.values(object)[0] : [];
  },
  filterObj(keys = ['_id'], obj = {}) {
    const newObj = {};
    Object.keys(obj).forEach((key) => {
      if (keys.includes(key)) newObj[key] = obj[key];
    });
    return newObj;
  },
  updateStorage(keyName, newkeyval = []) {
    // { companyName: 'ACME'}
    const obj = JSON.parse(sessionStorage.getItem(keyName));
    newkeyval.map((n) => (obj[Object.keys(n)] = Object.values(n)[0]));
    sessionStorage.setItem(keyName, JSON.stringify(obj));
  },
  setStorage: (keyName, obj) => {
    sessionStorage.setItem(keyName, JSON.stringify(obj));
  },
  getStorage: (keyName) => {
    return JSON.parse(sessionStorage.getItem(keyName));
  },
  getStorageCB: (keyName, cb) => {
    cb(JSON.parse(sessionStorage.getItem(keyName)));
  },
  getStorageProm: (keyName) => {
    return new Promise((resolve) => {
      resolve(JSON.parse(sessionStorage.getItem(keyName)));
    });
  },
  getKeyfromStorage(keyName, search) {
    const obj = JSON.parse(sessionStorage.getItem(keyName));
    let match = null;
    Object.entries(obj).forEach(([key, value]) => {
      if (search === key) match = value;
    });
    return match;
  },
  async askProxy(id, fn, argvalue = null) {
    const axiosConfig = {
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        Authorization: this.getKeyfromStorage('user', 'token'),
      },
    };
    const obj = { arg: { arg: argvalue }, fn, id };
    return await axios
      .post(`${HOST}/spark`, obj, axiosConfig)
      .then((res) => res.data)
      .catch((error) => error.response);
  },

  async askProxyInsec(id, fn, argvalue = null) {
    const obj = { arg: { arg: argvalue }, fn, id };
    return await axios
      .post(`${HOST}/sparkins`, obj)
      .then((res) => {
        console.log(res);
        return res.data;
      })
      .catch((error) => error.response);
  },

  async interactWithParticle(id, fnParticle, param, tries = 4) {
    let particle;
    if (param === undefined) return false;
    for (let n = 0; n < tries; n++) {
      particle = await this.askProxy(id, fnParticle, param);
      if (particle.error && particle.error.indexOf('enied') !== -1)
        return false;
      if (
        parseInt(particle.return_value) < 0 ||
        String(particle.ok) === 'false'
      ) {
        console.log(`😡 Particle response ${param}`, particle);
        await this.delayPromised(500);
      } else {
        console.log(`✅ Particle response ${param}`, particle);
        if (particle.return_value) particle.return_value += 0;
        return particle.return_value !== 2000000001
          ? particle.return_value
          : true;
      }
    }
    if (tries > 3) {
      console.log('😬 Force reboot!');
      this.askProxy(id, 'config', 'RST_1');
    }
    // reboot device
    return false;
  },

  getAvgOfArray(numArray, index = 1) {
    let sum = 0;
    for (let i = 0; i < numArray.length; i++) sum += numArray[i][index];
    if (numArray.length > 0)
      return Math.round((sum / numArray.length) * 100) / 100;
    else return 0;
  },

  counterPerformance(dset = [], evalmicrostops = true) {
    const speeds = this.counterToSpeed(dset);
    if (speeds.length < 4) return [];
    const perform = this.performanceValues(speeds, true, evalmicrostops);
    //console.log('perform :::',perform)
    return speeds[0] ? perform : [];
  },

  // PIN counterToSpeed
  counterToSpeed(dset = []) {
    const settings = {
      avgCheckSecs: 60, // for getting the speed average per minutes or less that minute (not recommended)
      intervalSecs: 20, // related for the keebus and data time records 30 default, changed to 20 seconds to avoid problems!
    };
    let ct = 0;
    let diff = 0;
    const work = [];
    const stepControl = settings.avgCheckSecs / settings.intervalSecs;
    //if (normalize)
    // dset = this.normalizeData(dset);
    // console.log('dsete',dset.length)

    for (let n = 1; n < dset.length; n++) {
      diff = diff + (dset[n][1] - dset[n - 1][1]);
      if (diff > 200) diff = 100;
      ct++;
      if (ct > stepControl - 1) {
        work.push([
          dset[n - 1][0],
          (60 * diff) / settings.avgCheckSecs,
          dset[n - 1][1],
        ]);
        // res.counts.push([dset[n-1][0], dset[n-1][1]]);
        // console.log(tools.timeConverterOpts(dset[n-1][0],false))
        ct = 0;
        diff = 0;
      }
    }
    return work;
  },
  timeStrToArray(strHM = '0:00') {
    if (strHM === null || strHM.indexOf(':') === -1) strHM = '0:00';
    const t = strHM.split(':');
    t[0] = isNaN(parseInt(t[0])) ? 0 : parseInt(t[0]);
    t[0] = t[0] > 24 || t[0] < 0 ? 0 : t[0];
    t[1] = isNaN(parseInt(t[1])) ? 0 : parseInt(t[1]);
    t[1] = t[1] > 59 || t[1] < 0 ? 0 : t[1];
    return t;
  },

  // PIN performanceValues
  performanceValues(dsetfull = [], normalize = false, evalmicrostops = true) {
    const settings = {
      microStopThr: 2, //2 mins default
      thersholdtoBin: 1,
    };
    const startHM = [0, 0];

    let dset;

    if (dsetfull[0] !== undefined) {
      const beginDataset =
        new Date(dsetfull[0][0]).setHours(0, 0, 0, 0) +
        (startHM[0] * 3600000 + startHM[1] * 1000);
      dset = dsetfull.filter((f) => f[0] >= beginDataset);
    }
    // console.log('dset tools 1 ::::::: ',dset);

    if (dset === undefined || dset[0] === undefined)
      dset = [
        [Date.now(), 0],
        [Date.now() + 6e4, 0],
        [Date.now() + 12e4, 0],
      ];
    dsetfull = null;
    // console.log('dset len',dset.length);
    const res = { arrlines: [], onWorkonly: [], avgSpeedAbsOffset: 0 };
    let yBin = 0;
    const avg = this.getAvgOfArray(dset, 1);

    res.avgSpeedAbsOffset = this.getAvgOfArray(dset.slice(58), 1);
    res.avgSpeedAbsLastMin = dset.slice(-2)
      ? this.getAvgOfArray(dset.slice(-2))
      : 0;

    if (normalize) dset = this.normalizeData(dset);
    //if (normalize && dset[0].length > 4) dset = this.normalizeData(dset);
    //console.log('dset',dset[0][0]);
    //console.log('dset',tools.timeConverter(dset[0][0]));

    // for(let a=0; a<9; a++) console.log(dset[a][0], tools.timeConverter(dset[a][0]))

    // let arrlines = [];
    let idleTime = [[0, 0]];
    // const onWorkonly = [];
    let cntIdle = 0;
    let started = false;
    let refstart = 0;
    let nmcrStops = 0;
    let rangemcstops = settings.microStopThr;
    let yBinforced = null;
    let flag = null;

    if (avg > 0) {
      dset.forEach((work) => {
        yBin = Math.round(
          Math.round(work[1] / (avg * settings.thersholdtoBin))
        );
        if (yBin > 1) yBin = 1;
        if (yBin === 0) {
          if (!started) {
            if (idleTime[cntIdle][1] > settings.microStopThr * 60000) {
              cntIdle++;
              idleTime[cntIdle] = [[null, null]];
              yBinforced = null;
              rangemcstops = settings.microStopThr;
            } else {
              if (cntIdle !== flag) {
                nmcrStops++;
                yBinforced = 2; //1 assimilates working, 2 its own state
                flag = cntIdle;
              }
            }
            refstart = work[0];
            started = true;
          } else {
            idleTime[cntIdle] = [refstart, work[0] - refstart];
          }
        } else {
          started = false;
          res.onWorkonly.push([work[0], work[1]]);
        }
        if (
          evalmicrostops &&
          yBinforced !== null &&
          rangemcstops > 0 &&
          parseInt(cntIdle) !== 0
        ) {
          yBinforced = 2; // using this pattern this has the color control
          rangemcstops--;
        } else {
          yBinforced = yBin;
        }
        //console.log('res ::::: ',res)
        res.arrlines.push(yBinforced);
      });
    } else {
      //for(var n=0;n<work.length;n++) arrlines.push(0);
      res.arrlines = new Array(dset.length).fill(0);
    }

    idleTime = idleTime.filter(Boolean); //remove empty items
    res.idleTime = idleTime; //for use with the order information
    res.tm_microStops = nmcrStops * settings.microStopThr;
    res.avgSpeed = this.getAvgOfArray(res.onWorkonly, 1);
    res.avgSpeedAbs = avg;
    res.tmstart = dset[0][0] - 6e4;
    res.tmend = dset[(dset.length > 0 ? dset.length : 1) - 1][0];
    res.tmstartFull = this.timeConverterOpts(res.tmstart, false);
    res.tmendFull = this.timeConverterOpts(
      dset[(dset.length > 0 ? dset.length : 1) - 1][0],
      false
    );
    res.arrlines.unshift(res.arrlines[0]);
    res.isToday = this.isSameDay(dset[0][0]);
    //console.log(':::::: :::::: ');
    return res;
  },
  // PIN getAPIorder
  syncGetAPIorder: (line, gte, lte = 0, ref = 'all', callback) => {
    //  1: orderRef, 2: latest, 3: all  orderRef ex: '000012013394'
    gte = typeof gte == 'undefined' || isNaN(gte) ? 0 : gte; //get all
    if (ref === 'last') ref = 'latest';
    const url = `${HOST}/api/readOrders/?line=${line}&gte=${gte}&lte=${lte}&ref=${ref}`;

    console.log(url);

    axios.get(url).then(
      (res) => {
        console.log('res ::::: ', res);
        const allOrdersInPeriod = ref === 'all' ? true : false;
        if (res.data[0] !== undefined) {
          const orders = [];

          const statusObj = {
            paused: 'parada',
            processing: 'activa',
            mcstop: 'mcparada',
            failure: 'fallo',
            cleaning: 'limpieza',
            ended: 'finalizada',
            setup: 'cmb.formato',
            test: 'test',
            fallo_envtap: 'fallo_envtap',
            fallo_detmet: 'fallo_detmet',
            fallo_envmtr: 'fallo_envmtr',
            fallo_encpal: 'fallo_encpal',
            fallo_trans: 'fallo_trans',
            fallo_codif: 'fallo_codif',
            fallo_esliva: 'fallo_esliva',
            falta_mater: 'falta_mater',
            falta_prod: 'falta_prod',
            person_aseo: 'person_aseo',
            person_descanso: 'person_descanso',
            fallo_packf: 'fallo_packf',
            otros_revpes: 'otros_revpes',
            otros_general: 'otros_general',
          };
          const statusrr = {
            pause: 0,
            processing: 1,
            mcstop: 2,
            failure: 3,
            cleaning: 4,
            ended: 7,
            setup: 8,
            empty: 9,
            fallo_envtap: 10,
            fallo_detmet: 11,
            fallo_envmtr: 12,
            fallo_encpal: 13,
            fallo_trans: 14,
            fallo_codif: 15,
            fallo_esliva: 16,
            fallo_packf: 17,
            falta_mater: 20,
            falta_prod: 21,
            person_aseo: 30,
            person_descanso: 31,
            otros_revpes: 40,
            otros_general: 41,
          };

          const ts = Math.floor(Date.now());
          const lastOrderRecord = res.data[0]; // last order
          // dataOrder['secsToNow'] = parseInt(ts/1000) - dataOrder['time_start'];
          const dataOrder = {};
          const simpOrd = [];
          dataOrder.status =
            lastOrderRecord.status === undefined
              ? 'processing'
              : lastOrderRecord.status;
          dataOrder.status_es = statusObj[dataOrder.status];
          let flagOrder = null;

          res.data.forEach((d) => {
            if (String(d.ref) === String(dataOrder.ref) || allOrdersInPeriod)
              simpOrd.push([
                Date.parse(d.idTime) * 1,
                statusrr[d.status || 'processing'],
              ]);
            if (d.idproduct !== flagOrder) {
              if (String(d.time_start) !== '0000-00-00T00:00:00.000Z') {
                const time = tools.mmsecsToTime(
                  parseInt(ts / 1000) - d.time_start
                );
                d.time_since =
                  time.Days + 'd ' + time.Hours + 'h ' + time.Minutes + 'm';
              }
              d.pct = 0; //parseInt(d.RCN2/d.num_items*100);
              d.time_end = 0;
              orders.push(d);
              flagOrder = d.idproduct;
            }
          });

          dataOrder.interval_start = tools.timeConverter(
            simpOrd[simpOrd.length - 1][0]
          );
          dataOrder.interval_end = tools.timeConverter(simpOrd[0][0]);
          simpOrd.reverse();
          console.log(':::::::::::::: mark');
          dataOrder.normaStatus = tools.normalizeData(simpOrd);

          console.log('orders 1', orders[0]);

          for (let a = 1; a < orders.length; a++)
            orders[a].time_end = orders[a - 1].time_start;

          const obj = {
            collection: 'orders_010',
            query: { line, ref: orders[0].ref },
            limit: 1,
            sort: -1,
          };
          //console.log('obj :::::',obj);
          axios
            .post(`${HOST}/getrecords`, obj)
            .then((res) => {
              orders[0] = res.data[0];
              orders[0].time_end = parseInt(
                Date.parse(orders[0].idTime) / 1000
              );
              // orders[0].time_end = res.data[0].time_start;
            })
            .catch((error) => console.log(error));
          //console.log('orders 2',orders[0]);
          dataOrder.orders = orders;
          //TODO check
          //console.log('dataOrder',dataOrder)
          callback(dataOrder);
        } else {
          callback({});
        }
      },
      (res) => {
        throw new Error('error', res);
      }
    );
  },
  getAPIorder: async (line, gte, lte = 0, ref = 'all', callback) => {
    //  1: orderRef, 2: latest, 3: all  orderRef ex: '000012013394'
    gte = typeof gte == 'undefined' || isNaN(gte) ? 0 : gte; //get all
    if (ref === 'last') ref = 'latest';
    const url = `${HOST}/api/readOrders/?line=${line}&gte=${gte}&lte=${lte}&ref=${ref}`;

    //console.log(url)

    await axios.get(url).then(
      async (res) => {
        // console.log('res ::::: ',res)
        const allOrdersInPeriod = ref === 'all' ? true : false;
        if (res.data[0] !== undefined) {
          const orders = [];

          const statusObj = {
            paused: 'parada',
            processing: 'activa',
            mcstop: 'mcparada',
            failure: 'fallo',
            cleaning: 'limpieza',
            ended: 'finalizada',
            setup: 'cmb.formato',
            test: 'test',
            fallo_envtap: 'fallo_envtap',
            fallo_detmet: 'fallo_detmet',
            fallo_envmtr: 'fallo_envmtr',
            fallo_encpal: 'fallo_encpal',
            fallo_trans: 'fallo_trans',
            fallo_codif: 'fallo_codif',
            fallo_esliva: 'fallo_esliva',
            falta_mater: 'falta_mater',
            falta_prod: 'falta_prod',
            person_aseo: 'person_aseo',
            person_descanso: 'person_descanso',
            fallo_packf: 'fallo_packf',
            otros_revpes: 'otros_revpes',
            otros_general: 'otros_general',
          };
          const statusrr = {
            pause: 0,
            processing: 1,
            mcstop: 2,
            failure: 3,
            cleaning: 4,
            ended: 7,
            setup: 8,
            empty: 9,
            fallo_envtap: 10,
            fallo_detmet: 11,
            fallo_envmtr: 12,
            fallo_encpal: 13,
            fallo_trans: 14,
            fallo_codif: 15,
            fallo_esliva: 16,
            fallo_packf: 17,
            falta_mater: 20,
            falta_prod: 21,
            person_aseo: 30,
            person_descanso: 31,
            otros_revpes: 40,
            otros_general: 41,
          };

          const ts = Math.floor(Date.now());
          const lastOrderRecord = res.data[0]; // last order
          // dataOrder['secsToNow'] = parseInt(ts/1000) - dataOrder['time_start'];
          const dataOrder = {};
          const simpOrd = [];
          dataOrder.status =
            lastOrderRecord.status === undefined
              ? 'processing'
              : lastOrderRecord.status;
          dataOrder.status_es = statusObj[dataOrder.status];
          let flagOrder = null;
          res.data.forEach((d) => {
            if (String(d.ref) === String(dataOrder.ref) || allOrdersInPeriod)
              simpOrd.push([
                Date.parse(d.idTime) * 1,
                statusrr[d.status || 'processing'],
              ]);
            if (d.idproduct !== flagOrder) {
              if (String(d.time_start) !== '0000-00-00T00:00:00.000Z') {
                const time = tools.mmsecsToTime(
                  parseInt(ts / 1000) - d.time_start
                );
                d.time_since =
                  time.Days + 'd ' + time.Hours + 'h ' + time.Minutes + 'm';
              }
              d.pct = 0; //parseInt(d.RCN2/d.num_items*100);
              d.time_end = 0;
              orders.push(d);
              flagOrder = d.idproduct;
            }
          });

          dataOrder.interval_start = tools.timeConverter(
            simpOrd[simpOrd.length - 1][0]
          );
          dataOrder.interval_end = tools.timeConverter(simpOrd[0][0]);
          simpOrd.reverse();
          dataOrder.normaStatus = tools.normalizeData(simpOrd);
          dataOrder.DST = res.data[0].DST;
          // console.log('orders 1',orders[0]);

          for (let a = 1; a < orders.length; a++)
            orders[a].time_end = orders[a - 1].time_start;

          const obj = {
            collection: 'orders_010',
            query: { line, ref: orders[0].ref },
            limit: 1,
            sort: -1,
          };
          //console.log('obj :::::',obj);
          await axios
            .post(`${HOST}/getrecords`, obj)
            .then((res) => {
              orders[0] = res.data[0];
              orders[0].time_end = parseInt(
                Date.parse(orders[0].idTime) / 1000
              );
              // orders[0].time_end = res.data[0].time_start;
            })
            .catch((error) => console.log(error));
          //console.log('orders 2',orders[0]);
          dataOrder.orders = orders;
          //TODO check
          //console.log('dataOrder',dataOrder)
          callback(dataOrder);
        } else {
          callback({});
        }
      },
      (res) => {
        throw new Error('error', res);
      }
    );
  },
  minsToTime(mins, html = true, days = false) {
    mins = parseInt(mins);
    const d = parseInt(mins / 1440);
    const h = parseInt((mins - 1440 * d) / 60);
    mins = mins - d * 1440 - h * 60;
    return html
      ? h > 0
        ? `${d > 0 ? '<b>' + d + '</b>d' : ''}<b>${h}</b>h<b>${mins}</b>m`
        : `<b>${mins}</b>m`
      : h > 0
      ? `${h}h ${mins}m`
      : `${mins}m`;
  },
  getMaxOfArray: (numArray) => Math.max.apply(null, numArray),
  getMinOfArray: (numArray) => Math.min.apply(null, numArray),
  integratedEncoder: function (
    data,
    thr = 0,
    hoursDayProd = 24,
    singlepoints,
    maxOnInitial = 1,
    avgOnInitial = 1
  ) {
    //const thr = 0;
    if (hoursDayProd === null) hoursDayProd = 24;
    const coefProd = parseInt(hoursDayProd) === 0 ? 1 : 24 / hoursDayProd;
    const res = { sumAbs: 0, sumWork: 0, avgAbs: 0, items: [], bincol: [] };
    let overThr = 0;
    // console.log('coefProd',coefProd)
    // console.log('avgOnInitial',avgOnInitial)
    let [n, w] = [0, 0];
    //console.log('singlepoints',singlepoints);

    const lastPointFS =
      singlepoints[1].reads.filter((f) => f.k === 'FS1')[0] ||
      singlepoints[1].reads.filter((f) => f.k === 'FS2')[0];
    //console.log('lastPointFS',lastPointFS);

    data = data[0]
      ? data
      : [
          [0, 0],
          [0, 0],
        ];
    const cnA = singlepoints[0]
      ? singlepoints[0].reads.filter((f) => f.k === 'CN2')[0] ||
        singlepoints[0].reads.filter((f) => f.k === 'CN1')[0]
      : { v: 0 };
    const cnB = singlepoints[1]
      ? singlepoints[1].reads.filter((f) => f.k === 'CN2')[0] ||
        singlepoints[1].reads.filter((f) => f.k === 'CN1')[0]
      : { v: 0 };
    // console.log('cnA',cnA);
    // console.log('cnB',cnB);
    res.sumWork = cnB.v - cnA.v;
    res.max = this.getMaxOfArray(tools.arrayToVector(data, 1)) || 0;
    res.min = this.getMinOfArray(tools.arrayToVector(data, 1)) || 0;
    n = data.length;

    data.forEach((z) => {
      res.sumAbs += z[1];
      // y = 10*z[1]/res.max;
      // res.bincol.push([z[0],y]);
      if (z[1] > thr) {
        w++;
        overThr += z[1];
      }
    });

    if (w < 1) w = 1;
    res.avgAbs = Math.round((10 * res.sumAbs) / n) / 10;
    res.avgWork = Math.round((10 * res.sumAbs) / w) / 10;
    //res.pctWork = (res.avgAbs===0 && res.avgWork===0) ? 0 : Math.round(1000 * w / n)/1000;
    //  res.pctProd = Math.round(1000*res.pctWork * coefProd)/1000;
    res.items = [w, n];
    res.sumAbs = Math.round(10 * res.sumAbs) / 10;

    // res.prodArea = n/coefProd * res.max;
    res.prodArea = (n / coefProd) * maxOnInitial;
    //res.maxArea = n * res.max;
    res.oee = Math.round((1000 * overThr) / res.prodArea) / 1000;
    res.start = parseInt(data[0][0]) || Date.now();
    res.end = parseInt(data[data.length - 1][0]) || Date.now();
    res.startf = this.timeConverter(res.start);
    res.endf = this.timeConverter(res.end);
    res.minutes = (res.end - res.start) / 60000;

    res.maxArea = maxOnInitial * res.minutes; //relative to MAX in the initial period
    //res.maxArea = avgOnInitial * res.minutes; //relative to AVG in the initial period

    // res.pctProd = (res.minutes < (hoursDayProd * 60)) ? res.sumWork/res.maxArea : coefProd * res.sumWork/res.maxArea;  //area pct
    res.pctProd = Math.round((100 * w) / n) / 100; //pure lineal

    res.coefProd = coefProd;
    res.current = lastPointFS.v;
    //console.log('res i',res);
    return res;
  },
  integratedAread: function (data, thr = 0, hoursDayProd = 24, bincol = true) {
    if (!thr) thr = 0;
    if (hoursDayProd === null) hoursDayProd = 24;
    const coefProd = parseInt(hoursDayProd) === 0 ? 1 : 24 / hoursDayProd;
    const res = { sumAbs: 0, sumWork: 0, avgAbs: 0, items: [], bincol: [] };
    let overThr = 0;
    // console.log('coefProd',coefProd)
    let [n, w, y] = [0, 0, 0];
    // console.log('data',data)
    data =
      data[0] === undefined
        ? [
            [0, 0],
            [0, 0],
          ]
        : data;

    res.max = this.getMaxOfArray(tools.arrayToVector(data, 1)) || 0;
    res.min = this.getMinOfArray(tools.arrayToVector(data, 1)) || 0;

    //avoid the if along the full loop
    if (bincol) {
      data.forEach((z) => {
        res.sumAbs += z[1];
        y = (10 * z[1]) / res.max;
        res.bincol.push([z[0], y]);
        if (z[1] > thr) {
          w++;
          overThr += z[1];
        }
        n++;
      });
    } else {
      data.forEach((z) => {
        res.sumAbs += z[1];
        y = (10 * z[1]) / res.max;
        if (z[1] > thr) {
          w++;
          // res.sumWork += z[1];
          overThr += z[1];
        }
        n++;
      });
    }
    if (w < 1) w = 1;
    res.avgAbs = Math.round((10 * res.sumAbs) / n) / 10;
    res.avgWork = Math.round((10 * res.sumAbs) / w) / 10;
    res.pctWork =
      res.avgAbs === 0 && res.avgWork === 0
        ? 0
        : Math.round((1000 * w) / n) / 1000;
    //  res.pctProd = Math.round(1000*res.pctWork * coefProd)/1000;
    res.items = [w, n];
    res.sumAbs = Math.round(10 * res.sumAbs) / 10;
    res.sumWork = Math.round(overThr);
    res.overThr = overThr;
    res.prodArea = (n / coefProd) * res.max;
    res.maxArea = n * res.max;
    res.oee = Math.round((1000 * overThr) / res.prodArea) / 1000;
    res.start = parseInt(data[0][0]) || Date.now();
    res.end = parseInt(data[data.length - 1][0]) || Date.now();
    res.startf = this.timeConverter(res.start);
    res.endf = this.timeConverter(res.end);
    res.minutes = (res.end - res.start) / 60000;
    res.pctProd =
      res.minutes < hoursDayProd * 60
        ? res.pctWork
        : Math.round(1000 * res.pctWork * coefProd) / 1000;
    res.coefProd = coefProd;
    // console.log('res i',res);
    if (!bincol) delete res.bincol;
    return res;
  },
  // PIN normalizeData
  normalizeData: function (data, options = {}) {
    //zero - last - H_H (timed) zulu time <---
    // zeroFillPrePost: false, //ex: 17_8  -> 0 to 8: 0, 17 to 24: 0
    //  strictlast: false,
    // timed: last one inside the interval and 0 outiside
    // zero - last (but avg of minute, strictlast gets strict last one in that minute) - H_H (timed) zulu time <---
    const opts = {
      modeOff: 'last',
      offsetUTC: 0,
      zeroFillPrePost: false,
      strictlast: false,
    };
    Object.entries(options).forEach(([key, value]) => (opts[key] = value));

    // console.log('normalizeData',tools.timeConverter(data[0][0]))
    // console.log('normalizeData',tools.timeConverter(tools.timetoZeroMins(data[0][0])))

    //force start for the zero mins hour
    const pregap = [[tools.timetoZeroMins(data[0][0]), data[0][1], 0]];
    data = pregap.concat(data);
    //end
    let res = [];
    const ftx = [];
    // var resp = [];
    let ft = 0;
    let acmY = 0;
    let acn = 1;
    let i = 0;
    if (data.length > 2) {
      opts.offsetUTC *= 3.6e6;
      //console.log(this.timetoZeroSecs(1549086751000));
      for (let x = 0; x <= data.length - 1; x++) {
        if (
          String(this.timetoZeroSecs(data[x][0])) !==
          String(this.timetoZeroSecs(ft))
        ) {
          ftx.push([
            this.timetoZeroSecs(data[x][0]) + opts.offsetUTC,
            data[x][1],
          ]);
          // console.log([data[x][0] , data[x][1]])
          ft = data[x][0];
          acmY = data[x][1];
          acn = 1;
        } else {
          acn++;
          acmY += data[x][1];
          let y = !opts.strictlast ? parseInt(acmY / acn) : data[x][1]; // average or last value as: data[x][1]
          ftx[ftx.length - 1] = [
            this.timetoZeroSecs(data[x][0]) + opts.offsetUTC,
            y,
          ];
        }
      }

      let startOff = opts.modeOff.split('_')[0];
      let endOff = opts.modeOff.split('_')[1];
      if (
        Number.isInteger(parseInt(startOff)) &&
        Number.isInteger(parseInt(endOff))
      )
        opts.modeOff = 'timed';

      for (let n = ftx[0][0]; n <= ftx[ftx.length - 1][0]; n += 6e4) {
        if (i > ftx.length - 1) break;
        if (n === parseInt(ftx[i][0])) {
          res.push([n, ftx[i][1]]);
          i++;
        } else {
          let hourCtrl = this.hourFromEpoch(ftx[i - 1][0]);
          //  console.log(this.timeConverter(ftx[i-1][0]) + ' ' + this.timeConverter(ftx[i][0]), (ftx[i][0] - ftx[i-1][0])/1000 );
          switch (opts.modeOff) {
            case 'timed':
              if (hourCtrl > startOff || hourCtrl < endOff) res.push([n, 0]);
              else res.push([n, ftx[i - 1][1]]);
              break;
            case 'zero':
              res.push([n, 0]);
              break;
            case 'last':
              res.push([n, ftx[i - 1][1]]);
              break;
            default:
              res.push([n, 0]);
          }
        }
      } //  8  17

      if (opts.zeroFillPrePost) {
        const preFill = [];
        const posfFill = [];
        const dta = this.dateFromEpoch(res[0][0]);
        let b1 = new Date(dta[0], dta[1], dta[2]).getTime();
        b1 = b1 + (endOff || 8) * 3.6e6;
        if (opts.zeroFillPrePost && res[0][0] > b1)
          for (let n = b1; n < res[0][0]; n += 6e4) preFill.push([n, 0]);
        const dtb = this.dateFromEpoch(res[res.length - 1][0]);
        let b2 = new Date(dtb[0], dtb[1], dtb[2]).getTime();
        b2 = b2 + (startOff || 17) * 3.6e6;
        if (opts.zeroFillPrePost && res[res.length - 1][0] < b2)
          for (let n = res[res.length - 1][0] + 6e4; n <= b2; n += 6e4)
            posfFill.push([n, 0]);
        res = preFill.concat(res).concat(posfFill);
        // resp.map( i => console.log('i >',this.timeConverter(i[0]) + ' ' + i[1] ))
        // var dt = new Date(); var tz = dt.getTimezoneOffset(); console.log(tz*(-1));
      }
    }
    //  console.log('len 2',res.length)
    //   console.log('last ',tools.timeConverter(res[res.length-1][0]))
    // for(let y=0;y<12;y++) console.log(tools.timeConverter(res[y][0]))
    //console.log('res norm',res)
    return res;
  },
  fmtComa: (x) => x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','),
  fmtComaHTML: (x) => {
    const rs = x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return `${rs.split('.')[0]}.<span class="smallsplit">${
      rs.split('.')[1]
    }</span>`;
  },
  itemsthisValue: function (arr, value) {
    const n = arr.filter((f) => parseInt(f) === parseInt(value)).length;
    return {
      items: n,
      total: arr.length,
      perc: Math.round((n / arr.length) * 100) / 100,
    };
  },
  memorySizeOf(obj) {
    let bytes = 0;

    function sizeOf(obj) {
      if (obj !== null && obj !== undefined) {
        switch (typeof obj) {
          case 'number':
            bytes += 8;
            break;
          case 'string':
            bytes += obj.length * 2;
            break;
          case 'boolean':
            bytes += 4;
            break;
          case 'object':
            var objClass = Object.prototype.toString.call(obj).slice(8, -1);
            if (objClass === 'Object' || objClass === 'Array') {
              for (var key in obj) {
                if (!obj.hasOwnProperty(key)) continue;
                sizeOf(obj[key]);
              }
            } else bytes += obj.toString().length * 2;
            break;
          default:
        }
      }
      return bytes;
    }

    function formatByteSize(bytes) {
      if (bytes < 1024) return bytes + ' bytes';
      else if (bytes < 1048576) return (bytes / 1024).toFixed(3) + ' KiB';
      else if (bytes < 1073741824) return (bytes / 1048576).toFixed(3) + ' MiB';
      else return (bytes / 1073741824).toFixed(3) + ' GiB';
    }

    return formatByteSize(sizeOf(obj));
  },
  castFloat: function (str, nullValue = 0) {
    str = String(str);
    str = str.replace(',', '.');
    let f = nullValue;
    if (!isNaN(str) && str !== '') f = parseFloat(str);
    return f;
  },
  castInteger: function (str, nullValue = 0) {
    let f = nullValue;
    if (!isNaN(str) && str !== '') f = parseInt(str);
    return f;
  },
  indexMatchingOnArray: function (arr, param) {
    let match = false;
    let i = 0;
    for (i = 0; i < arr.length; i++) {
      if (param === arr[i]) {
        match = true;
        break;
      }
    }
    return match ? i : 0;
  },
  containsStrOnArray: function (arr, str) {
    let contains = 0;
    arr.forEach((s) => {
      if (str.indexOf(s) !== -1) contains++;
    });
    return contains > 0 ? true : false;
  },
  arrFromArrOfObjs: function (arrObjs, field = 'id') {
    return arrObjs.map((x) => (x[field] !== undefined ? x[field] : null));
  },
  isOutOfRebound: function (ms = 100) {
    console.log(Date.now() - this.ts_rebound);
    const ret = Date.now() - this.ts_rebound > ms ? true : false;
    this.ts_rebound = Date.now();
    return ret;
  },
  truncateText: function (str, length) {
    if (length == null) length = 64;
    if (str.length > length) {
      return str.substring(0, length - 3) + '...';
    } else {
      return str;
    }
  },
  sortObjectsbyKey: (arrObjs, k = 'name', asc = true) => {
    asc
      ? arrObjs.sort((a, b) => (a[k] >= b[k] ? 1 : -1))
      : arrObjs.sort((a, b) => (a[k] < b[k] ? 1 : -1));
  },
  cloneObject: function (src) {
    if (isArray(src)) return [...src];
    else if (isObject(src)) return Object.assign({}, src);
    else return {};
  },
  cloneObjectN: function (src) {
    if (src.isArray()) return [...src];
    else if (src !== null && typeof src === 'object')
      return Object.assign({}, src);
    else return {};
  },
  removeDuplicatesObjs: function (arrObjs, filterbyKey = 'name') {
    let uniq = {};
    return arrObjs.filter(
      (obj) => !uniq[obj[filterbyKey]] && (uniq[obj[filterbyKey]] = true)
    );
  },
  gethzDimension: () => {
    return (
      window.innerWidth ||
      document.documentElement.clientWidth ||
      document.body.clientWidth
    );
  },
  arrBarLines: (arr, hours = 24, width = 1040) => {
    //  let coef = 1760; //1728
    //  if (width<1550) coef = 1770;
    //  if (width<1400) coef = 1790;
    //  if (width<1200) coef = 1825;
    //  let dimpixel = Math.round( width /coef * 1000 ) / 1000;
    //  if (dimpixel>1) dimpixel = 1.0;
    const dimpixel = hours === 24 ? 0.72 : 1.55;

    // console.log('horizontalBarLines ----------:: dimpixel '+ width, dimpixel);
    const color = tools.swap({
      idle: 0,
      work: 1,
      mcstop: 2,
      failure: 3,
      cleaning: 4,
      ended: 7,
      setup: 8,
      empty: 9,
      fallo: 10,
      falta: 20,
      person: 30,
      otros: 40,
    });

    const corebars = arr.map((bar, cnt) => (
      <div
        id={cnt}
        key={cnt}
        className={`bars ${color[bar]} ${bar}`}
        style={{ width: `${dimpixel}px` }}
      ></div>
    ));
    return (
      <div className="progress" id="oeebars">
        {corebars}
      </div>
    );
  },
  horizontalBarLines: function (arr, width = 1024, css) {
    let bt = '';
    //console.log('arr',arr)
    if (width < 420) this.heatmapCoef = 124;
    const dimpixel = Math.round((width / arr.length) * 100) / this.heatmapCoef;
    //console.log(dimpixel);
    function heatMapColorforValue(value) {
      return (1.0 - value / 10) * 244;
    }
    if (css && css !== 'heatmap') {
      arr.forEach((bar, cnt) => {
        bt +=
          '<div id="' +
          cnt +
          '" class="progress-bar ' +
          css +
          '' +
          parseInt(bar[1]) +
          '" title="' +
          tools.timeConverter(bar[0]) +
          '" style="width:' +
          dimpixel +
          'px;"></div>';
      });
    } else {
      if (arr.length < 9600) {
        //<div id={cnt} key={cnt} className='progress-bar' title={tools.timeConverter(bar[0])} style={{width:`${dimpixel}px`,backgroundColor:`hsl(${heatMapColorforValue(bar[1])}),'100%',${(bar[1]>0 ? 46 : 22)}%)`}}></div>;
        arr.forEach((bar, cnt) => {
          bt +=
            '<div id="' +
            cnt +
            '" class="progress-bar" title="' +
            tools.timeConverter(bar[0]) +
            '" style="width:' +
            dimpixel +
            'px;background-color:hsl(' +
            heatMapColorforValue(bar[1]) +
            ',100%,' +
            (bar[1] > 0 ? 46 : 22) +
            '%);"></div>';
        });
      } else {
        arr.forEach((bar, cnt) => {
          bt +=
            '<div id="' +
            cnt +
            '" class="progress-bar" style={"width:' +
            dimpixel +
            'px;background-color:hsl(' +
            heatMapColorforValue(bar[1]) +
            ',100%,' +
            (bar[1] > 0 ? 46 : 22) +
            '%);"></div>';
        });
      }
    }
    arr = null;
    return bt;
  },
  isValidEmail(email) {
    if (email.length !== 0) {
      const arr = email.split(',');
      for (let i = 0; i < arr.length; i++) {
        const re =
          /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;
        if (re.test(String(arr[i].trim()).toLowerCase()) === false)
          return false;
      }
    }
    return true;
  },
  compressStr(strInts = '0') {
    let output = '';
    let str = '';
    strInts
      .split('')
      .forEach((c) => (str += String.fromCharCode(c.charCodeAt(0) + 17)));
    while (str.length > 0) {
      let current = new RegExp(str[0] + '+');
      let length = str.match(current).toString().split('').length;
      output += length.toString() + str.match(current)[0][0]; // + ':';
      str = str.replace(str.match(current)[0], '');
    }
    return output;
  },
  // decompressStr(str='10:') {
  //     let output = '';
  //     str.split(':').forEach(n => output += n.substr(-1).repeat(n.slice(0, -1)))
  //     return output;
  // },
  //  is_numeric(str){
  //     return /^\d+$/.test(str);
  //  },
  // decompress string or decompress and return blocks
  decompressStr(str = '1a', returnString = true, offset_time = 0) {
    //
    const m = [];
    let out = '';
    let tmp = '';
    for (let a = 0; a < str.length; a++) {
      let single = str.substr(a, 1);
      tmp += single;
      //if (!this.is_numeric(single)) {
      if (!/^\d+$/.test(single)) {
        m.push(tmp);
        tmp = '';
      }
    }
    let ctr = 0;
    const blocks = [];
    m.forEach((n) => {
      let code = String.fromCharCode(n.substr(-1).charCodeAt(0) - 17);
      let repeat = n.slice(0, -1);
      blocks.push([offset_time + ctr, parseInt(code), parseInt(repeat)]);
      ctr += parseInt(repeat) * 6e4;
      out += code.repeat(repeat);
    });
    return returnString ? out : blocks;
  },

  mmsecsToTime(ms) {
    let x = ms > 1e12 ? ms / 1000 : ms;
    const seconds = Math.round(x % 60);
    x /= 60;
    const minutes = Math.round(x % 60);
    x /= 60;
    const hours = Math.round(x % 24);
    x /= 24;
    const days = Math.round(x);
    return { Days: days, Hours: hours, Minutes: minutes, Seconds: seconds };
  },

  // https://www.regexpal.com

  //   asyncFnsParallelProm(arryFns=[]) {
  //     return new Promise((resolve, reject)=>{
  //       async.parallel(arryFns,(err, res) => {!err ? resolve(res) : resolve(err) })
  //     })
  // }

  // const ret = await this.asyncFnsParallelProm([
  //   async callback => {
  //     callback(null, await axios.post(`${HOST}/getRedisObj/`, {key: userid}).then(res => { return res.data }).catch(err => { return [0] }))
  //   },
  //   async callback => {
  //     callback(null, this.simLocation(0))
  //   }
  // ])
};

// export class TimeFns {
//   // constructor() {
//   //     this.ok = true
//   // }

// }

// const timeFns = new TimeFns();

// export function test() {
//   return [1, 0];
// }

// import tools, {TimeFns} from '../modules/tools';

export default tools;

// https://www.digitalocean.com/community/tutorials/js-modules-es6
