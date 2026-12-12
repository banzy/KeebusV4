const Config = {
  localhost: 'http://localhost:3000',
  serverURL: 'https://keebus.pro', //remote operations on local
  socketURL: 'https://keebus.pro', //remote operations on local
  serverIP: '3.121.8.179',
  loginProtected: !true,
  checkconnection: false,
  minimalSimp: 0,
  normalSimp: 16,
  ExtraSimp: 64,
  daysforGraph: 7,
  limitUsers: 1,
  debugCompany: '001',
  cryptr: 'ADN0ABEEEFF0001000BBRT7',
  gifsped: 0.15,
  gif: 'cutround80.gif',
  minigif: 'indicator_mini.gif',
  onwhitegif: '91b.gif',
  secondarygif: '91.gif', //'manyball96.gif'
  liveStarts: '07:00',
  IS_LOCAL_HOST: true,
  dateRangeDays: 120,
  datasetLimit: 196000,
  forceCurrentMonth: false,
  minMachineHours: 100,
  SIMconsumptionYear: 250, //Mb
  tries_to_particle: 4,
  dashboard_refresh: 300000,
};

if (window.location.href.indexOf('172.26.0.62') !== -1) {
  Config.localhost = 'http://172.26.0.62:2001';
  Config.serverURL = Config.localhost;
  Config.socketURL = Config.localhost;
  Config.IS_LOCAL_HOST = false;
} else if (window.location.href.indexOf('https://keebus.pro') !== -1) {
  Config.localhost = 'https://keebus.pro';
  Config.serverURL = Config.localhost;
  Config.socketURL = Config.localhost;
  Config.IS_LOCAL_HOST = false;
} else if (window.location.href.indexOf('keebus.co') !== -1) {
  Config.localhost = 'https://keebus.co';
  Config.serverURL = Config.localhost;
  Config.socketURL = Config.localhost;
  Config.IS_LOCAL_HOST = false;
}

// working local -> localhost:3000 (npm start) using DEV REMOTE server, start with  bitnami@ip-172-26-13-6:~$ node keebusAmazonDEV
// if (window.location.href.indexOf('localhost')!==-1) {
//     Config.serverURL = 'http://keebus.pro:50901';
//     Config.socketURL = 'http://keebus.pro:50901';
//     Config.IS_LOCAL_HOST = true;
// }

// working local -> localhost:3000 (npm start) using DEV LOCAL server, start with node serverlocalDEV
// if (window.location.href.indexOf('localhost') !== -1) {
//   Config.serverURL = 'http://localhost:5001';
//   Config.socketURL = 'http://localhost:5001';
//   Config.IS_LOCAL_HOST = true;
// }

// // OK for using real server
if (['localhost', '127.0.0.1'].includes(window.location.hostname)) {
  Config.serverURL = import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:3000`;
  Config.socketURL = Config.serverURL;
  Config.localhost = window.location.origin;
  Config.IS_LOCAL_HOST = true;
}

export default Config;
