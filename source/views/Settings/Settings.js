import React, { Component } from 'react';
// import socketIOClient from 'socket.io-client';
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  FormText,
  CardHeader,
  Col,
  FormGroup,
  Input,
  InputGroupAddon,
  InputGroupText,
  Label,
  Row,
} from 'reactstrap';
import axios from 'axios';
import async from 'async';
import tools from '../modules/tools';
import { AppSwitch } from '@coreui/react';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Config from '../components/config';
import { SlideDown } from 'react-slidedown';
import 'react-slidedown/lib/slidedown.css';
// const socket = socketIOClient(Config.socketURL);
import ZeroVolts from './zerovolts';
import SetTelegram from './setTelegram';

const HOST = Config.serverURL;
const unitStorage = tools.getStorage('unit');
const role = tools.getStorage('user').role;
const currentUser = tools.getStorage('user') || {};
const isMaster010 = currentUser.name === 'master010';

function dateInputValue(date) {
  return date.toISOString().slice(0, 10);
}

function inspectionValue(value) {
  if (value === null || value === undefined) return '';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

const INTELLIGENCE_COLLECTIONS = [
  ['machine-metrics', 'Machine metrics'],
  ['windows', 'Production windows'],
  ['runs', 'Production runs'],
  ['events', 'Production events'],
];

// const inputDigital = unitStorage.usage === 'digital' ? [1,2,3,4] : [1,2];
const modules = [
  'powerlive',
  'alerts',
  'digitalInputs',
  'connectivity',
  'counters',
  'energy',
  'analisys',
  'avgvalues',
  'production',
  'hoursmachine',
  'relay',
  'graph',
];
const modNames = [
  'power live',
  'alerts',
  'ang/dig inputs',
  'connectivity',
  'counters',
  'energy',
  'analisys',
  'avg values',
  'production',
  'hours machine',
  'output relay',
  'graph',
];
//const weekdays = ['sun','mon','tue','wed','thu','fri','sat'];

const UNIQUE_WAYS = true;

const digAlertsinit = [
  { key: 'DI1', comment: 'Digital alert 1', enabled: 0, ways: '100' },
  { key: 'DI2', comment: 'Digital alert 2', enabled: 0, ways: '100' },
  { key: 'DI3', comment: 'Digital alert 3', enabled: 0, ways: '100' },
  { key: 'DI4', comment: 'Digital alert 4', enabled: 0, ways: '100' },
];

function replaceAt(str, pos, value) {
  let arr = str.split('');
  arr[pos] = value;
  return arr.join('');
}

class Settings extends Component {
  state = {
    collapse: true,
    fadeIn: true,
    timeout: 300,
    settings: null,
    units: null,
    index: 0,
    tester: true,
    sendingEmail: false,
    sendingSMS: false,
    modules: {},
    activeUnit: null,
    hoursDayProd: 24,
    notProdDays: '6,0',
    starthour: '6:00',
    sendingPush: false,
    digAlerts: digAlertsinit,
    reqDevDI: [
      [false, false],
      [false, false],
      [false, false],
      [false, false],
    ],
    loading: [null, false, false, false, false],
    unitStorage: unitStorage,
    inputDigital: unitStorage.usage === 'digital' ? [1, 2, 3, 4] : [1, 2],
    loadingZeroVolts: false,
    unitways:
      unitStorage.unitways.length < 4
        ? unitStorage.unitways + '0'
        : unitStorage.unitways,
    otherAlerts: [],
    intelligenceCollection: 'machine-metrics',
    intelligenceFrom: dateInputValue(
      new Date(Date.now() - 365 * 24 * 60 * 60 * 1000)
    ),
    intelligenceTo: dateInputValue(new Date()),
    intelligenceDeviceId: unitStorage.idDevice || '',
    intelligenceLimit: 100,
    intelligenceRecords: null,
    intelligenceLoading: false,
    intelligenceError: '',
    intelligenceBackfillStatus: null,
    intelligenceBackfillLoading: false,
    intelligenceBackfillLine: '',
    intelligenceBackfillLines: [],
  };
  async componentDidMount() {
    await this.setUnitStates();
    if (isMaster010) {
      await this.loadIntelligenceBackfillLines();
      await this.pollIntelligenceBackfill();
    }
    const alerts = await this.getAlerts(this.state.unitStorage.idDevice);
    // console.log('alerts',alerts)
    const objVL0 =
      tools.objectFromId(alerts.otherAlerts, 'VL0', 'key')[0] || {};
    //  console.log('objVL0',objVL0)
    if (alerts.digAlerts[0] !== undefined)
      this.setState({
        digAlerts: alerts.digAlerts,
        otherAlerts: alerts.otherAlerts,
        zerovoltage: objVL0.enabled || false,
      });
  }
  async setUnitStates() {
    const settings = tools.getStorage('user');
    // console.log('settings :::::::',settings)
    const units = await this.getUnits(settings.company, null);
    //  console.log('unitStorage idDevice :::::: ',this.state.unitStorage.idDevice)
    const activeObj =
      tools.objectFromId(
        units,
        this.state.unitStorage.idDevice,
        'idDevice'
      )[0] || {};
    const comm = Array.isArray(activeObj.comm) ? activeObj.comm : [];
    // console.log('activeObj :::::: ',activeObj)
    const modState = {};
    const hideModules = Array.isArray(activeObj.hideModules)
      ? activeObj.hideModules
      : [];
    modules.map((m) => (modState[m] = hideModules.includes(m) ? false : true));

    this.setState({
      settings,
      units,
      nameUnit: activeObj.idUnit || '',
      selectedUnit: activeObj,
      activeUnit: activeObj.idDevice || null,
      enabled: activeObj.enabled || false,
      email: (comm[0] && comm[0].email) || '',
      sms: (comm[1] && comm[1].sms) || '',
      tester: true,
      token:
        (comm[2] &&
          comm[2].pushover &&
          comm[2].pushover[0] &&
          comm[2].pushover[0].token) ||
        '',
      pushuser:
        (comm[2] &&
          comm[2].pushover &&
          comm[2].pushover[1] &&
          comm[2].pushover[1].user) ||
        '',
      usage: activeObj.usage || this.state.usage,
      pin: '',
      comment: activeObj.comment || '',
      eventDig: null,
      modules: modState,
      submitMain: false,
      notProdDays: activeObj.notProdDays || this.state.notProdDays,
      hoursDayProd: activeObj.hoursDayProd || this.state.hoursDayProd,
      starthour: activeObj.starthour || this.state.starthour,
      zerovoltage: false,
      telegram: (comm[3] && comm[3].telegram) || '',
    });
  }
  async getUnits(c, id) {
    const obj = {
      collection: 'units',
      query: c !== null ? { company: c } : { idDevice: id },
      projection: { _id: 0 },
      sort: { idUnit: 1 },
    };
    //console.log('obj',obj);
    return axios
      .post(`${Config.IS_LOCAL_HOST ? HOST : ''}/getrecordsMap`, obj)
      .then((res) => res.data)
      .catch((error) => error);
  }
  async getAlerts(id) {
    const obj = {
      collection: 'alerts',
      query: { idDevice: id },
      projection: { _id: 0 },
      sort: { key: 1 },
    };
    const alerts = await axios
      .post(`${HOST}/getrecordsMap`, obj)
      .then((res) => res.data)
      .catch((error) => error);
    const combined = [];
    const digAlerts = alerts.filter((item) => item.key.indexOf('DI') !== -1);
    const otherAlerts = alerts.filter((item) => item.key.indexOf('DI') === -1);
    digAlertsinit.forEach((item, c) => {
      combined[c] = item;
      digAlerts.forEach((ins) => {
        if (item.key === ins.key) combined[c] = ins;
      });
    });
    return { digAlerts: combined, otherAlerts };
  }
  handleDevicomm = async (e) => {
    //const {reqDevDI} = this.state;
    const key = e.target.name;
    const value = String(e.target.checked) === 'true' ? 1 : 0;
    console.log(key, value);
    const n = key.substr(2, 1);
    var mode = key.indexOf('EAF') !== -1 ? 'RISING edge' : 'FALLING edge';

    const particle = await tools.askProxy(
      this.state.selectedUnit.deviceID,
      'config',
      `${key}_${String(value) === 'true' || String(value) === '1' ? 1 : 0}`
    );
    console.log('✅ particle', particle);

    if (particle.connected !== true) {
      toast.error(
        <div>
          <span className="titletoast"> </span>The device is <b>off-line</b>!
        </div>
      );
    } else {
      if (particle.return_value !== 2000000001)
        toast.error(
          <div>
            <span className="titletoast"> ERROR!</span> the command has failed.
          </div>
        );
      else
        toast.success(
          <div>
            <span className="titletoast">DI{n}</span> {mode} input{' '}
            <b>{parseInt(value) === 1 ? 'ENABLED' : 'DISABLED'}</b>
          </div>,
          { autoClose: 5000 }
        );
    }
  };
  getConfigAlerts(n) {
    const { reqDevDI, selectedUnit, digAlerts, loading } = this.state;
    const params = ['EAF', 'EAR'];
    //const params = [2000,200,800]
    const arryFnc = [];
    loading[n] = 1;
    this.setState(loading);

    params.forEach((item) =>
      arryFnc.push(async (cb) => {
        console.log(selectedUnit.deviceID, `IO${n}_${item}_`);
        await tools.delayPromised(500);
        const resp = await tools.interactWithParticle(
          selectedUnit.deviceID,
          'config',
          `IO${n}_${item}_`,
          2
        );
        console.log('resp', resp);
        cb(null, resp);
      })
    );

    async.series(arryFnc, (err, res) => {
      console.log('getConfigAlerts', res);
      console.log(res[0], res[1]);
      res[0] = res[0] + 0;
      res[1] = res[1] + 0;
      reqDevDI[n - 1] = [
        res[0] === 1 ? true : false,
        res[1] === 1 ? true : false,
      ];
      if (res[0] + res[1] === 0) {
        toast.warning(
          <div>
            <span className="titletoast">WARNING: </span>this alarm will never
            run!
          </div>
        );
        this.handleSubmitDig(2000);
        digAlerts[n - 1].enabled = 0;
      }
      loading[1] = 0;
      this.setState({ eventDig: n, reqDevDI, digAlerts, loading });
    });
  }

  handleChange = async (e) => {
    const newState = {};
    const value =
      e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    const target = e.target.name;
    newState[target] = value;
    const unitStorage = tools.cloneObject(this.state.unitStorage);
    // console.log(e.target.name,value);

    switch (true) {
      case target === 'email' ||
        target === 'sms' ||
        target === 'token' ||
        target === 'user' ||
        target === 'telegram':
        newState['tester'] = false;
        break;
      case target === 'unitlist':
        const index = this.state.units.findIndex(
          (unit) => unit.idDevice === value
        );
        const activeObj = this.state.units[index];
        // console.log("activeObj unit--------------- ",activeObj);
        const alerts = await this.getAlerts(value);
        //console.log('alerts on change ---- ',alerts);
        const objVL0 =
          tools.objectFromId(alerts.otherAlerts, 'VL0', 'key')[0] || {};
        const item =
          ((await this.getUnits(null, activeObj.idDevice)) || [])[0] || {};
        tools.setStorage('unit', activeObj);
        // console.log('item',item)
        const itemComm = Array.isArray(item.comm) ? item.comm : [];
        tools.setStorage('activeUnit', [
          activeObj.idDevice,
          activeObj.idUnit,
          tools.getStorage('activeUnit')[2],
        ]);
        const modState = {};
        modules.map(
          (m) =>
            (modState[m] = activeObj.hideModules.includes(m) ? false : true)
        );
        this.setState({
          selectedUnit: activeObj,
          activeUnit: activeObj.idDevice,
          usage: activeObj.usage,
          tester: true,
          comment: activeObj.comment,
          enabled: activeObj.enabled,
          index,
          modules: modState,
          hoursDayProd: activeObj.hoursDayProd || this.state.activeObj,
          digAlerts:
            alerts.digAlerts[0] !== undefined
              ? alerts.digAlerts
              : digAlertsinit,
          telegram: (itemComm[3] && itemComm[3].telegram) || '',
          otherAlerts: alerts.otherAlerts,
          zerovoltage: objVL0.enabled || false,
          starthour: activeObj.starthour || this.state.starthour,
          nameUnit: item.idUnit,
          unitStorage: activeObj,
          intelligenceDeviceId: activeObj.idDevice || '',
          notProdDays: activeObj.notProdDays || this.state.notProdDays,
          unitways: item.unitways,
          email: (itemComm[0] && itemComm[0].email) || '',
          sms: (itemComm[1] && itemComm[1].sms) || '',
          pin: '',
          token:
            (itemComm[2] &&
              itemComm[2].pushover &&
              itemComm[2].pushover[0] &&
              itemComm[2].pushover[0].token) ||
            '',
          pushuser:
            (itemComm[2] &&
              itemComm[2].pushover &&
              itemComm[2].pushover[1] &&
              itemComm[2].pushover[1].user) ||
            '',
        });

        break;
      case target.indexOf('_') !== -1:
        const module = e.target.name.split('_')[1];
        newState.modules = tools.cloneObject(this.state.modules);
        newState.modules[module] = value;
        const hideModules = [];
        Object.entries(newState.modules).forEach(([key, value]) => {
          if (value === false) hideModules.push(key);
        });
        unitStorage.hideModules = hideModules;
        tools.updateStorage('unit', [{ hideModules }]);
        if (modules.length - hideModules.length > 0)
          this.setState({ newState, unitStorage }, () => {
            console.log('state', this.state);
            this.handleSubmit();
          });
        else
          toast.warning(
            <div>
              <span style={{ color: '#222', paddingLeft: '20px' }}>
                At least <b>one module</b> should exist.
              </span>
            </div>
          );
        break;
      case target === 'usage':
        //   this.state.unitStorage.usage = value;
        unitStorage.usage = value;
        this.setState({ unitStorage });
        tools.updateStorage('unit', [{ usage: value }]);
        break;
      case target === 'enabled':
        const data = { enabled: value };
        const obj = {
          collection: 'units',
          select: { idDevice: this.state.activeUnit },
          data,
        };
        tools.postData(`${HOST}/updateRecord/`, obj, (res) => {
          tools.updateStorage('unit', [{ enabled: value }]);
          toast.success(
            <div>
              <span className="titletoast"> </span>Unit{' '}
              <b>{this.state.selectedUnit.idUnit}</b>{' '}
              {value === true ? 'ENABLED' : 'DISABLED'}
            </div>
          );
        });
        break;

      default:
        console.log('default');
        tools.updateStorage('unit', [newState]);
      // case (target==='notProdDays') :
      //   console.log(newState,value);
      //   console.log(newState,strArr);
      //   newState.notProdDays = strArr;
      // break;
    }

    //  console.log(newState);

    if (
      target !== 'enabled' &&
      target !== 'unitlist' &&
      target.indexOf('_') === -1
    ) {
      if (target !== 'pin') newState['submitMain'] = true;
      this.setState(newState);
    }
  };

  handleUnitWays = (e) => {
    const newState = {};
    var value =
      e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    const key = e.target.name.split('_')[1];
    if (key === '0' && value)
      toast.info(
        <div>
          <span className="titletoast"></span>The alerts will be notified by
          EMAIL
        </div>
      );
    if (key === '1' && value)
      toast.warning(
        <div>
          <span className="titletoast"> </span>The <b>SMS</b> might have a cost!
        </div>
      );
    if (key === '2' && value)
      toast.info(
        <div>
          <span className="titletoast"></span>The alerts will be notified by
          PUSH
        </div>
      );
    if (key === '3' && value)
      toast.info(
        <div>
          <span className="titletoast"></span>Alerts by TELEGRAM enabled
        </div>
      );
    newState.unitways = replaceAt(
      this.state.unitways,
      key.slice(-1),
      value === true ? 1 : 0
    );
    newState.submitMain = true;
    tools.updateStorage('unit', [{ unitways: newState.unitways }]);
    this.setState(newState);
  };

  handleChangeDig = (e) => {
    const newState = {};
    const digAlerts = this.state.digAlerts;
    let value =
      e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    newState[e.target.name] = value;
    const param = e.target.name.split('_')[0];
    const key = e.target.name.split('_')[1];
    if (key === 'enabled' || key.indexOf('ways') !== -1)
      value = value === true ? 1 : 0;
    console.log(key, value);
    if (key === 'ways1' && parseInt(value) === 1)
      toast.warning(
        <div>
          <span className="titletoast"> </span>The <b>SMS</b> might have a cost!
        </div>
      );
    digAlerts.forEach((item) => {
      if (param === item.key) {
        // one setting for each, disable => one setting for all
        item[key] = value;
        if (key.indexOf('ways') !== -1)
          item.ways = replaceAt(item.ways, key.slice(-1), value);
        // console.log('subitem',item)
      }
    });
    if (key !== 'enabled') {
      this.setState({ newState, submitDig: true });
    } else {
      this.handleSubmitDig();
      this.setState(newState);
    }
  };

  testZeroVolts = async () => {
    this.setState({ loadingZeroVolts: true });
    const particleResp = await tools.interactWithParticle(
      this.state.selectedUnit.deviceID,
      'setEvents',
      'VL0_TEST'
    );
    particleResp
      ? toast.success(
          <div>
            <span className="titletoast"> </span> Test for Zero Voltage sent
          </div>
        )
      : toast.error(
          <div>
            <span className="titletoast"> Error </span> on test for Zero Voltage
          </div>
        );

    this.setState({ loadingZeroVolts: false });
  };
  handleZeroVolt = (e) => {
    const newState = {};
    const value = (
      e.target.type === 'checkbox' ? e.target.checked : e.target.value
    )
      ? 1
      : 0;
    newState[e.target.name] = value;
    const data = {
      idDevice: this.state.activeUnit,
      key: 'VL0',
      comment: 'Zero Voltage, main source',
      enabled: parseInt(value),
      time: [
        {
          from: 0,
          to: 1440,
          daysWeek: '1111111',
        },
      ],
      ways: '101',
      company: this.state.activeUnit.substr(2, 3),
    };
    const objUpsert = {
      collection: 'alerts',
      query: { idDevice: this.state.activeUnit, key: 'VL0' },
      data,
    };
    tools.postData(`${HOST}/upsertRecord/`, objUpsert, (res) => {
      res.upserted
        ? toast.success(
            <div>
              <span className="titletoast"> </span>
              <b>Zero Voltage</b> alert updated.
            </div>
          )
        : toast.error(
            <div>
              <span className="titletoast"> </span>
              <b>Zero Voltage</b> alert failed to update!
            </div>
          );
    });
    this.setState(newState);
  };
  handleNewDI(e) {
    const digAlerts = this.state.digAlerts;
    digAlertsinit[e - 1].idDevice = this.state.activeUnit;
    digAlerts[e - 1] = digAlertsinit[e - 1];
    this.setState({ digAlerts, submitDig: true });
    // console.log(digAlerts)
  }
  async testTelegram() {
    // https://telegram.me/keebusbot/?start=59c63f37c9e1ed164fa3af05
    let res = false;
    if (this.state.telegram.length > 7) {
      res = await axios
        .post(`${HOST}/sendTelegram`, {
          id: this.state.telegram,
          msg: 'Keebus Notification\r\nTelegram TEST message delivered.',
        })
        .then((rs) => rs.data)
        .catch((err) => console.log(err));
    }
    res
      ? toast.success(
          <div>
            <span className="titletoast"> </span>
            <b>TELEGRAM</b> message delivered!
          </div>
        )
      : toast.error(
          <div>
            <span className="titletoast"> </span>
            <b>TELEGRAM</b> message FAILED
          </div>
        );
  }

  testEmail() {
    this.setState({ sendingEmail: true });
    axios
      .post(`${HOST}/sendEmail`, { to: this.state.email })
      .then((res) => {
        res.data
          ? toast.success(
              <div>
                <span className="titletoast"> </span>
                <b>EMAIL</b> message delivered!
              </div>
            )
          : toast.error(
              <div>
                <span className="titletoast"> </span>
                <b>EMAIL</b> message FAILED
              </div>
            );
        this.setState({ sendingEmail: false });
        console.log(res.data);
      })
      .catch((error) => console.log(error));
  }
  testPush() {
    if (this.state.token.length > 20 && this.state.pushuser.length > 20) {
      this.setState({ sendingPush: true });
      axios
        .post(`${HOST}/push`, {
          msg: 'PUSH message test OK!',
          token: this.state.token,
          user: this.state.pushuser,
        })
        .then((res) => {
          parseInt(res.data.status) === 1
            ? toast.success(
                <div>
                  <span className="titletoast"> </span>
                  <b>PUSH</b> message delivered!
                </div>
              )
            : toast.error(
                <div>
                  PUSH message <b>FAILED</b> <br />
                  Check your credentials.
                </div>
              );
          // console.log(res.data);
          this.setState({ sendingPush: false });
        })
        .catch((error) => console.log(error));
    }
  }

  componentWillUnmount() {
    if (this.intelligenceBackfillTimer) clearTimeout(this.intelligenceBackfillTimer);
  }
  testSMS() {
    // http://keebus.com:8000/sendmsg?check=1970&msg=hello&numbers=447446083404
    if (this.state.pin.length > 3) {
      this.setState({ sendingSMS: true });
      axios
        .get(
          `${HOST}/sendmsg?check=${this.state.pin}&msg=SMS message test OK!&numbers=${this.state.sms}`
        )
        .then((res) => {
          console.log(res.data.error);
          this.setState({ sendingSMS: false });
          res.data.error
            ? toast.error(
                <div>
                  SMS message <b>FAILED</b>
                </div>
              )
            : toast.success(
                <div>
                  SMS message <b>delivered!</b>
                </div>
              );
        })
        .catch((error) => console.log(error));
    } else {
      toast.warning(
        <div>
          <span className="titletoast"> </span>You may need a <b>PIN</b> for
          this test
        </div>
      );
    }
  }
  handleSubmit = () => {
    const comm = [
      { email: this.state.email || '' },
      { sms: this.state.sms || '' },
      {
        pushover: [
          { token: this.state.token || '' },
          { user: this.state.pushuser || '' },
        ],
      },
      { telegram: this.state.telegram || '' },
    ];

    //console.log(':::::::: notProdDays', typeof(this.state.notProdDays));
    let strArr = this.state.notProdDays;

    if (typeof strArr === 'string') {
      strArr = this.state.notProdDays.split(',').map((s) => {
        if (s === '' || s === undefined) s = 0;
        else s = parseInt(s);
        return s;
      });
    }

    let hoursDayProd = parseFloat(
      (this.state.hoursDayProd + '').replace(',', '.')
    );
    let starthour = this.state.starthour;
    if (starthour.indexOf(':') === -1) {
      starthour = '6:00';
    } else {
      let sp = starthour.split(':');
      sp[0] = isNaN(parseInt(sp[0])) ? '6' : parseInt(sp[0]);
      sp[1] = isNaN(parseInt(sp[1])) ? '00' : parseInt(sp[1]);
      sp[1] = sp[1] < 10 && sp[1] > -1 ? '0' + sp[1] : sp[1];
      starthour = sp[0] + ':' + sp[1];
    }

    //console.log(':::::::: hoursDayProd', hoursDayProd);

    const data = {
      comment: this.state.comment,
      enabled: this.state.enabled,
      usage: this.state.usage,
      idUnit: this.state.nameUnit,
      comm,
      hideModules: this.state.unitStorage.hideModules,
      notProdDays: strArr,
      starthour,
      unitways: this.state.unitways,
      hoursDayProd: hoursDayProd > 24 || hoursDayProd < 0 ? 24 : hoursDayProd,
    };

    // console.log('data',data)

    const obj = {
      collection: 'units',
      select: { idDevice: this.state.activeUnit },
      data,
    };
    tools.postData(`${HOST}/updateRecord/`, obj, (res) => {
      console.log('res', res);
      this.setUnitStates();
      toast.success(
        <div>
          <span className="titletoast"> </span>Unit{' '}
          <b>{this.state.selectedUnit.idUnit}</b> updated
        </div>
      );
      if (
        (this.state.usage === 'digital' &&
          this.state.inputDigital[3] === undefined) ||
        (this.state.usage !== 'digital' &&
          this.state.inputDigital[3] !== undefined)
      )
        window.location.reload();
    });
  };
  handleSubmitDig = (delay = 0) => {
    const { digAlerts } = this.state;
    const arryFnc = [];
    digAlerts.forEach((item) => {
      const objUpdate = {
        collection: 'alerts',
        select: { idDevice: this.state.activeUnit, key: item.key },
        data: item,
      };
      const objInsert = { collection: 'alerts', data: item };
      if (String(item.idDevice) === String(this.state.activeUnit))
        arryFnc.push(
          item.time !== undefined
            ? (callback) =>
                tools.postData(`${HOST}/updateRecord/`, objUpdate, (res) => {
                  console.log('res upd', res);
                  callback(null, res);
                })
            : (callback) => {
                objInsert.data.time = [
                  { from: 0, to: 1440, daysWeek: '1111111' },
                ];
                tools.postData(`${HOST}/insertRecord/`, objInsert, (res) => {
                  console.log('res ins', res);
                  callback(null, res);
                });
              }
        );
    });
    async.series(arryFnc, (err, results) => {
      let result_ok = false;
      results.forEach((item) => {
        if (item.updated || item.inserted) result_ok = true;
      });

      result_ok
        ? toast.success(
            <div>
              <span className="titletoast"> </span> Digital inputs alerts{' '}
              <b>updated</b>
            </div>,
            { delay }
          )
        : toast.error(
            <div>
              <span className="titletoast"> </span> <b>Error</b> updating
              alerts!
            </div>
          );
    });
  };

  toggle = () => {
    this.setState({ collapse: !this.state.collapse });
  };

  toggleFade = () => {
    this.setState((prevState) => {
      return { fadeIn: !prevState };
    });
  };

  handleIntelligenceChange = (event) => {
    this.setState({ [event.target.name]: event.target.value });
  };

  intelligenceParams = () => {
    const {
      intelligenceFrom,
      intelligenceTo,
      intelligenceDeviceId,
      intelligenceLimit,
    } = this.state;
    const deviceId = String(intelligenceDeviceId || '').trim();
    if (!deviceId) throw new Error('Device ID is required');
    const params = {
      from: `${intelligenceFrom}T00:00:00.000Z`,
      to: `${intelligenceTo}T23:59:59.999Z`,
      limit: intelligenceLimit,
      deviceId,
    };
    return params;
  };

  fetchIntelligenceCollection = async (collection) => {
    const user = tools.getStorage('user') || {};
    const response = await axios.get(
      `${HOST}/api/intelligence/master/${collection}`,
      { params: this.intelligenceParams(), headers: { Authorization: user.token } }
    );
    return response.data;
  };

  loadIntelligence = async () => {
    this.setState({ intelligenceLoading: true, intelligenceError: '' });
    try {
      const records = await this.fetchIntelligenceCollection(
        this.state.intelligenceCollection
      );
      this.setState({ intelligenceRecords: records });
    } catch (error) {
      const message =
        (error.response && error.response.data && error.response.data.error) ||
        error.message ||
        'Unable to load intelligence data';
      this.setState({ intelligenceRecords: null, intelligenceError: message });
    } finally {
      this.setState({ intelligenceLoading: false });
    }
  };

  downloadIntelligence = (name, extension, content, type) => {
    const deviceId = String(this.state.intelligenceDeviceId || 'device').trim();
    const filename = `intelligence-${deviceId}-${name}-${dateInputValue(
      new Date()
    )}.${extension}`;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([content], { type }));
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  exportIntelligenceJson = () => {
    this.downloadIntelligence(
      this.state.intelligenceCollection,
      'json',
      JSON.stringify(this.state.intelligenceRecords, null, 2),
      'application/json'
    );
  };

  exportIntelligenceMarkdown = () => {
    const records = this.state.intelligenceRecords || [];
    const columns = Array.from(
      new Set(records.reduce((keys, record) => keys.concat(Object.keys(record)), []))
    );
    const escape = (value) =>
      inspectionValue(value).replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');
    const markdown = [
      `# Intelligence: ${this.state.intelligenceCollection}`,
      '',
      `Device ID: ${this.state.intelligenceDeviceId}`,
      `Records: ${records.length}`,
      `Range: ${this.state.intelligenceFrom} to ${this.state.intelligenceTo}`,
      '',
      `| ${columns.join(' | ')} |`,
      `| ${columns.map(() => '---').join(' | ')} |`,
      ...records.map((record) => `| ${columns.map((column) => escape(record[column])).join(' | ')} |`),
      '',
    ].join('\n');
    this.downloadIntelligence(
      this.state.intelligenceCollection,
      'md',
      markdown,
      'text/markdown'
    );
  };

  exportAllIntelligenceJson = async () => {
    this.setState({ intelligenceLoading: true, intelligenceError: '' });
    try {
      const data = {};
      for (const [collection] of INTELLIGENCE_COLLECTIONS) {
        data[collection] = await this.fetchIntelligenceCollection(collection);
      }
      this.downloadIntelligence(
        'all',
        'json',
        JSON.stringify(data, null, 2),
        'application/json'
      );
    } catch (error) {
      this.setState({
        intelligenceError:
          (error.response && error.response.data && error.response.data.error) ||
          error.message ||
          'Unable to export intelligence data',
      });
    } finally {
      this.setState({ intelligenceLoading: false });
    }
  };

  exportAllIntelligenceMarkdown = async () => {
    this.setState({ intelligenceLoading: true, intelligenceError: '' });
    try {
      const sections = [`# Intelligence: ${this.state.intelligenceDeviceId}`, ''];
      for (const [collection, label] of INTELLIGENCE_COLLECTIONS) {
        const records = await this.fetchIntelligenceCollection(collection);
        const columns = Array.from(
          new Set(records.reduce((keys, record) => keys.concat(Object.keys(record)), []))
        );
        sections.push(`## ${label}`, '', `Records: ${records.length}`, '');
        if (columns.length) {
          const escape = (value) =>
            inspectionValue(value)
              .replace(/\|/g, '\\|')
              .replace(/\r?\n/g, '<br>');
          sections.push(
            `| ${columns.join(' | ')} |`,
            `| ${columns.map(() => '---').join(' | ')} |`,
            ...records.map((record) => `| ${columns.map((column) => escape(record[column])).join(' | ')} |`),
            ''
          );
        }
      }
      this.downloadIntelligence('all', 'md', sections.join('\n'), 'text/markdown');
    } catch (error) {
      this.setState({
        intelligenceError:
          (error.response && error.response.data && error.response.data.error) ||
          error.message ||
          'Unable to export intelligence data',
      });
    } finally {
      this.setState({ intelligenceLoading: false });
    }
  };

  clearAllIntelligence = async () => {
    if (!window.confirm('Clear all intelligence records and checkpoints?')) return;

    const user = tools.getStorage('user') || {};
    this.setState({ intelligenceLoading: true, intelligenceError: '' });
    try {
      const response = await axios.post(
        `${HOST}/api/intelligence/master/clear`,
        {},
        { headers: { Authorization: user.token } }
      );
      const deleted = response.data && response.data.deleted ? response.data.deleted : {};
      const total = Object.values(deleted).reduce((sum, count) => sum + count, 0);
      this.setState({ intelligenceRecords: null });
      toast.success(`Intelligence cleared: ${total} records removed`);
    } catch (error) {
      this.setState({
        intelligenceError:
          (error.response && error.response.data && error.response.data.error) ||
          error.message ||
          'Unable to clear intelligence data',
      });
    } finally {
      this.setState({ intelligenceLoading: false });
    }
  };

  pollIntelligenceBackfill = async () => {
    const user = tools.getStorage('user') || {};
    try {
      const response = await axios.get(
        `${HOST}/api/intelligence/master/backfill`,
        { headers: { Authorization: user.token } }
      );
      const status = response.data;
      this.setState({ intelligenceBackfillStatus: status });
      if (status.running) {
        this.intelligenceBackfillTimer = setTimeout(
          this.pollIntelligenceBackfill,
          2000
        );
      } else {
        this.setState({ intelligenceBackfillLoading: false });
      }
    } catch (error) {
      this.setState({
        intelligenceBackfillLoading: false,
        intelligenceError:
          (error.response && error.response.data && error.response.data.error) ||
          error.message ||
          'Unable to read backfill status',
      });
    }
  };

  loadIntelligenceBackfillLines = async () => {
    const user = tools.getStorage('user') || {};
    try {
      const response = await axios.get(
        `${HOST}/api/intelligence/master/lines`,
        { headers: { Authorization: user.token } }
      );
      const lines = response.data || [];
      const initialLine = lines.find(
        (item) => item.deviceId === this.state.intelligenceDeviceId
      );
      this.setState({
        intelligenceBackfillLines: lines,
        intelligenceBackfillLine: initialLine ? initialLine.line : '',
      });
    } catch (error) {
      this.setState({
        intelligenceError:
          (error.response && error.response.data && error.response.data.error) ||
          error.message ||
          'Unable to load intelligence lines',
      });
    }
  };

  startIntelligenceBackfill = async (allLines = false) => {
    const user = tools.getStorage('user') || {};
    const line = this.state.intelligenceBackfillLine;
    if (!allLines && !line) {
      this.setState({ intelligenceError: 'A line is required for this backfill' });
      return;
    }
    const scope = allLines ? 'all enabled lines' : `line ${line}`;
    if (!window.confirm(`Start intelligence backfill for ${scope}?`)) return;

    this.setState({
      intelligenceBackfillLoading: true,
      intelligenceError: '',
      intelligenceBackfillStatus: null,
    });
    try {
      const response = await axios.post(
        `${HOST}/api/intelligence/master/backfill`,
        {
          allLines,
          line,
          from: this.state.intelligenceFrom,
          to: this.state.intelligenceTo,
          batchSize: this.state.intelligenceLimit,
        },
        { headers: { Authorization: user.token } }
      );
      this.setState({ intelligenceBackfillStatus: response.data });
      this.pollIntelligenceBackfill();
    } catch (error) {
      this.setState({
        intelligenceBackfillLoading: false,
        intelligenceError:
          (error.response && error.response.data && error.response.data.error) ||
          error.message ||
          'Unable to start intelligence backfill',
      });
    }
  };

  render() {
    const intelligenceColumns = Array.from(
      new Set(
        (this.state.intelligenceRecords || []).reduce(
          (keys, record) => keys.concat(Object.keys(record)),
          []
        )
      )
    );
    const {
      units,
      telegram,
      email,
      sms,
      token,
      pushuser,
      digAlerts,
      reqDevDI,
    } = this.state;

    return (
      <div className="animated fadeIn">
        <ToastContainer closeButton={false} hideProgressBar={true} />
        {/* <Row>
            <CardHeader className="bigheader">
                 <h4>Settings</h4>
            </CardHeader>
        </Row> */}
        <Row className="justify-content-md-center settings">
          {/* <Col xs="12" sm="1"></Col> */}
          <Col md="6" lg="5">
            <Card className="form">
              <CardHeader className="settings">
                <div className="row">
                  <div className="col-12">
                    <strong>Unit </strong>
                    <small>settings</small>
                  </div>
                  {/* <div className="col-6" style={{textAlign:'right'}}>
                  {this.state.submitMain===true ? <Button onClick={this.handleSubmit} type="submit" size="sm" color="primary"><i className="fa fa-dot-circle-o"></i> Submit</Button> : null }
                  </div> */}
                </div>
              </CardHeader>
              {units !== null ? (
                <CardBody className="settings">
                  <Row>
                    <Col xs="12" sm="6">
                      <FormGroup className="markedselector">
                        <Label htmlFor="unit">Unit selector</Label>
                        <InputGroupAddon addonType="prepend">
                          <a href="/forms" title="live values">
                            <InputGroupText>
                              <i className="fa fa-microchip"></i>
                            </InputGroupText>
                          </a>
                          <Input
                            type="select"
                            name="unitlist"
                            id="unitlist"
                            onChange={this.handleChange}
                            value={this.state.activeUnit || 0}
                          >
                            {units.map((unit, key) => (
                              <option key={key} value={unit.idDevice}>
                                {unit.idUnit}
                              </option>
                            ))}
                          </Input>
                        </InputGroupAddon>
                      </FormGroup>
                    </Col>
                    <Col xs="12" sm="6">
                      <FormGroup>
                        <Label htmlFor="nameUnit">Name</Label>
                        <Input
                          type="text"
                          id="nameUnit"
                          name="nameUnit"
                          value={this.state.nameUnit}
                          onChange={this.handleChange}
                          required
                        />
                      </FormGroup>
                    </Col>
                  </Row>
                  <Row>
                    <Col xs="8" sm="8">
                      <FormGroup>
                        <Label htmlFor="unit">Type of unit</Label>
                        <InputGroupAddon addonType="prepend">
                          <InputGroupText>
                            <i className="fa fa-bolt"></i>
                          </InputGroupText>
                          <Input
                            type="select"
                            name="usage"
                            id="usage"
                            onChange={this.handleChange}
                            disabled={`${role > 0 ? 'disabled' : ''}`}
                            value={this.state.usage}
                          >
                            <option key="0" value="energy">
                              energy
                            </option>
                            <option key="1" value="counters">
                              counters
                            </option>
                            <option key="2" value="digital">
                              digital
                            </option>
                            <option key="3" value="rpm">
                              rpm
                            </option>
                          </Input>
                        </InputGroupAddon>
                      </FormGroup>
                    </Col>
                    <Col xs="4" sm="4">
                      {' '}
                      <br />
                      <FormGroup>
                        {/* <Label className='mx-4' htmlFor="unit">Enabled</Label> */}
                        <AppSwitch
                          className="mx-2 switch-label"
                          size="lg"
                          variant="pill"
                          color="warning"
                          id="enabled"
                          name="enabled"
                          data-checked="On"
                          data-unchecked="Off"
                          onChange={this.handleChange}
                          checked={this.state.enabled}
                        />
                      </FormGroup>
                    </Col>
                  </Row>
                  <Row>
                    <Col xs="12">
                      <Label htmlFor="unit">Show/hide modules</Label>
                      <div className="comps">
                        <ul className="ks-cboxtags">
                          {modules.map((m, k) => (
                            <li key={k}>
                              <input
                                type="checkbox"
                                onChange={this.handleChange}
                                name={`mod_${m}`}
                                id={m}
                                value={m}
                                checked={this.state.modules[m] || false}
                              />
                              <label htmlFor={m}>{modNames[k]}</label>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </Col>
                  </Row>
                  <Row>
                    <Col>
                      <FormGroup>
                        <Label htmlFor="comment">Comment</Label>
                        <Input
                          type="text"
                          id="comment"
                          name="comment"
                          value={this.state.comment}
                          onChange={this.handleChange}
                        />
                      </FormGroup>
                    </Col>
                  </Row>

                  {this.state.unitStorage.showProduction !== false && (
                    <Row>
                      <Col xs="6">
                        <FormGroup>
                          <Label htmlFor="comment">Start hour</Label>
                          <Input
                            type="text"
                            id="starthour"
                            name="starthour"
                            value={this.state.starthour}
                            onChange={this.handleChange}
                          />
                        </FormGroup>
                      </Col>
                      <Col xs="6">
                        <FormGroup>
                          <Label htmlFor="comment">Production hours</Label>
                          <Input
                            type="number"
                            id="hoursDayProd"
                            name="hoursDayProd"
                            value={this.state.hoursDayProd}
                            onChange={this.handleChange}
                          />
                        </FormGroup>
                      </Col>

                      <Col xs="8">
                        <FormGroup>
                          <Label htmlFor="comment">
                            not Productive days{' '}
                            <span className="small">(0=sun)</span>
                          </Label>
                          <Input
                            type="text"
                            id="notProdDays"
                            name="notProdDays"
                            value={this.state.notProdDays}
                            onChange={this.handleChange}
                          />
                        </FormGroup>
                      </Col>
                    </Row>
                  )}

                  {this.state.submitMain === true && (
                    <div style={{ textAlign: 'right' }}>
                      <Button
                        onClick={this.handleSubmit}
                        type="submit"
                        size="sm"
                        color="primary"
                      >
                        <i className="fa fa-dot-circle-o"></i> Submit
                      </Button>
                    </div>
                  )}
                  <Row>
                    <Col>
                      <br />
                      <h6>
                        <b>Notification ways</b>
                      </h6>
                      <hr />
                    </Col>
                  </Row>

                  <Row
                    className="small comm"
                    style={{ padding: '8px 2px 0 2px' }}
                  >
                    <Col xs="4">
                      <FormGroup>
                        email
                        <AppSwitch
                          className="mx-2 paddingTop20"
                          size="sm"
                          variant="pill"
                          color="danger"
                          name="unitways_0"
                          onChange={this.handleUnitWays}
                          checked={
                            this.state.unitways.substr(0, 1) === '1'
                              ? true
                              : false
                          }
                        />
                      </FormGroup>
                    </Col>
                    <Col xs="4">
                      <FormGroup>
                        sms&nbsp;
                        <AppSwitch
                          className="mx-2"
                          size="sm"
                          variant="pill"
                          color="success"
                          name="unitways_1"
                          onChange={this.handleUnitWays}
                          checked={
                            this.state.unitways.substr(1, 1) === '1'
                              ? true
                              : false
                          }
                        />
                      </FormGroup>
                    </Col>
                    <Col xs="4">
                      <FormGroup>
                        push
                        <AppSwitch
                          className="mx-2"
                          size="sm"
                          variant="pill"
                          color="danger"
                          name="unitways_2"
                          onChange={this.handleUnitWays}
                          checked={
                            this.state.unitways.substr(2, 1) === '1'
                              ? true
                              : false
                          }
                        />
                      </FormGroup>
                    </Col>
                  </Row>

                  <SetTelegram
                    handleChange={this.handleChange}
                    handleUnitWays={this.handleUnitWays}
                    idUser={this.state.settings._id}
                    checked={
                      this.state.unitways.substr(3, 1) === '1' ? true : false
                    }
                    testTelegram={() => this.testTelegram()}
                    telegram={telegram}
                  />

                  <Row>
                    <Col>
                      <Label htmlFor="hf-email">Email</Label>
                    </Col>
                  </Row>

                  <Row>
                    <Col>
                      <FormGroup row>
                        <Col xs="9">
                          <Input
                            type="text"
                            id="email"
                            name="email"
                            onChange={this.handleChange}
                            value={email}
                          />
                        </Col>

                        {this.state.tester && (
                          <Col xs="3" style={{ textAlign: 'left' }}>
                            {this.state.sendingEmail ? (
                              <button
                                className="btn btn-warning"
                                type="button"
                                disabled
                              >
                                <span
                                  className="spinner-border spinner-border-sm"
                                  role="status"
                                  aria-hidden="true"
                                ></span>
                              </button>
                            ) : (
                              <Button
                                title="test email"
                                className="minbutton"
                                onClick={() => this.testEmail()}
                                block
                                color="secondary"
                              >
                                {/* <i className="fa fa-question"></i> */}
                                <b>T</b>
                              </Button>
                            )}
                          </Col>
                        )}
                        <Col>
                          {' '}
                          <FormText className="help-block">
                            separated by commas for multiple emails
                          </FormText>
                        </Col>
                      </FormGroup>

                      <Row>
                        <Col>
                          <Label htmlFor="hf-sms">
                            SMS{' '}
                            <span style={{ fontSize: '10px' }}>
                              full international number
                            </span>
                          </Label>
                        </Col>
                      </Row>
                      <Row>
                        <Col xs="6">
                          <Input
                            type="text"
                            id="sms"
                            name="sms"
                            onChange={this.handleChange}
                            value={sms}
                          />
                        </Col>
                        <Col xs="3">
                          <Input
                            className="pw"
                            type="text"
                            id="pin"
                            name="pin"
                            onChange={this.handleChange}
                            placeholder="PIN"
                            value={this.state.pin}
                          />
                        </Col>

                        {this.state.tester && (
                          <Col xs="3" style={{ textAlign: 'left' }}>
                            {this.state.sendingSMS ? (
                              <button
                                className="btn btn-warning"
                                type="button"
                                disabled
                              >
                                <span
                                  className="spinner-border spinner-border-sm"
                                  role="status"
                                  aria-hidden="true"
                                ></span>
                              </button>
                            ) : (
                              <Button
                                title="test SMS"
                                className="minbutton"
                                onClick={() => this.testSMS()}
                                block
                                color="secondary"
                              >
                                <b>T</b>
                              </Button>
                            )}
                          </Col>
                        )}
                      </Row>
                      <FormGroup row style={{ marginTop: '16px' }}>
                        <Col xs="12">
                          {' '}
                          <Label htmlFor="hf-push">
                            Push{' '}
                            <a
                              href="https://pushover.net"
                              style={{ fontSize: '10px' }}
                              rel="noopener noreferrer"
                              target="_blank"
                            >
                              Powered by Pushover
                            </a>
                          </Label>
                        </Col>
                        <Col xs="12" sm="5">
                          <Input
                            type="text"
                            id="token"
                            name="token"
                            onChange={this.handleChange}
                            placeholder="pushover token"
                            title="token"
                            value={token}
                          />
                        </Col>

                        <Col xs="12" sm="5">
                          <Input
                            type="text"
                            id="pushuser"
                            name="pushuser"
                            onChange={this.handleChange}
                            placeholder="pushover user"
                            title="user"
                            value={pushuser}
                          />
                        </Col>

                        {this.state.tester && (
                          <Col xs="12" sm="2" xl>
                            <div className="row justify-content-end">
                              <Col xs="3" sm="12">
                                {this.state.sendingPush ? (
                                  <button
                                    className="btn btn-warning"
                                    type="button"
                                    disabled
                                  >
                                    <span
                                      className="spinner-border spinner-border-sm"
                                      role="status"
                                      aria-hidden="true"
                                    ></span>
                                  </button>
                                ) : (
                                  <Button
                                    title="test Push"
                                    className="minbutton"
                                    onClick={() => this.testPush()}
                                    block
                                    color="secondary"
                                  >
                                    <b>T</b>
                                  </Button>
                                )}
                              </Col>
                            </div>
                          </Col>
                        )}
                      </FormGroup>
                    </Col>
                  </Row>
                </CardBody>
              ) : null}
              <CardFooter>
                {this.state.submitMain === true ? (
                  <Button
                    onClick={this.handleSubmit}
                    type="submit"
                    size="sm"
                    color="primary"
                  >
                    <i className="fa fa-dot-circle-o"></i> Submit
                  </Button>
                ) : null}
              </CardFooter>
            </Card>
          </Col>

          <Col md="6" lg="5">
            <Card className="form">
              <CardHeader>
                <div className="row">
                  <div className="col-12">
                    <strong>Digital inputs</strong>
                    <small> alerts</small>
                  </div>
                  {/* <div className="col-6" style={{textAlign:'right'}}>
                  {this.state.submitDig===true ? <Button onClick={this.handleSubmitDig} type="submit" size="sm" color="primary"><i className="fa fa-dot-circle-o"></i> Submit</Button> : null }
                  </div> */}
                </div>
              </CardHeader>
              {/* {JSON.stringify(this.state.selectedUnit)} */}
              <CardBody className="settings">
                {this.state.inputDigital.map((i) => (
                  <div key={i} style={{ marginTop: '10px' }}>
                    <Row>
                      <div className="col-6">
                        <Label htmlFor="company">
                          <b>Input {i}</b>
                        </Label>
                      </div>
                      <div
                        className="col-6"
                        style={{ textAlign: 'right', marginBottom: '8px' }}
                      >
                        {digAlerts[i - 1].idDevice === undefined ? (
                          <Button
                            onClick={() => this.handleNewDI(i)}
                            type="button"
                            size="sm"
                            color="success"
                          >
                            <i className="fa fa-plus-square"></i> new
                          </Button>
                        ) : null}
                      </div>
                    </Row>

                    <hr className="hrmin" />
                    {digAlerts[i - 1].idDevice !== undefined ? (
                      <div>
                        <SlideDown>
                          <Row>
                            <Col xs="1">
                              <div
                                style={{ position: 'relative' }}
                                title="enable alert"
                                className={`led ${
                                  parseInt(
                                    this.state.digAlerts[i - 1].enabled
                                  ) === 1
                                    ? 'connected'
                                    : ''
                                }`}
                              ></div>
                            </Col>
                            <Col xs="4" style={{ paddingLeft: 0 }}>
                              <AppSwitch
                                className="mx-2 switch-label"
                                size="lg"
                                disabled={
                                  digAlerts[i - 1].idDevice !== undefined
                                    ? false
                                    : true
                                }
                                variant="pill"
                                onChange={this.handleChangeDig}
                                data-checked="On"
                                data-unchecked="Off"
                                checked={
                                  parseInt(digAlerts[i - 1].enabled) === 1
                                    ? true
                                    : false
                                }
                                color="warning"
                                name={`DI${i}_enabled`}
                              />
                            </Col>
                            <Col
                              xs="6"
                              className="center"
                              style={{ paddingLeft: 0, marginRight: 0 }}
                            >
                              {parseInt(this.state.eventDig) !== parseInt(i) ? (
                                <span
                                  className="btn-push navy"
                                  onClick={() => this.getConfigAlerts(i)}
                                >
                                  <b>DI{i} </b>
                                  {parseInt(this.state.loading[i]) === 1 ? (
                                    <span
                                      className="spinner-border spinner-border-sm"
                                      style={{
                                        marginLeft: '12px',
                                        marginRight: '12px',
                                      }}
                                      role="status"
                                      aria-hidden="true"
                                    ></span>
                                  ) : (
                                    'triggers'
                                  )}
                                </span>
                              ) : (
                                // : <span className='disabled'><b>DI{i}</b> trigger conditions</span>
                                <Row>
                                  {/* className="animated fadeIn" */}
                                  <Col
                                    xs="12"
                                    sm="6"
                                    className="small"
                                    style={{ paddingLeft: 0 }}
                                  >
                                    <span
                                      className="iconstrigg up"
                                      title="falling edge"
                                    ></span>
                                    {/* {JSON.stringify(reqDevDI[i-1][0])} */}
                                    <AppSwitch
                                      className="mx-2"
                                      size="sm"
                                      style={{ marginTop: '30px' }}
                                      variant=""
                                      color="success"
                                      checked={reqDevDI[i - 1][0]}
                                      name={`IO${i}_EAF`}
                                      onChange={this.handleDevicomm}
                                    />
                                  </Col>
                                  <Col
                                    xs="12"
                                    sm="6"
                                    className="small"
                                    style={{ paddingLeft: 0 }}
                                  >
                                    <span
                                      className="iconstrigg down"
                                      title="falling edge"
                                    ></span>

                                    <AppSwitch
                                      className="mx-2"
                                      size="sm"
                                      checked={reqDevDI[i - 1][1]}
                                      color="success"
                                      name={`IO${i}_EAR`}
                                      onChange={this.handleDevicomm}
                                    />
                                  </Col>
                                </Row>
                              )}
                            </Col>
                          </Row>
                          <Row className="spaced">
                            <Col xs="6" sm="4" md="4">
                              Text
                            </Col>
                            <Col xs="6" sm="8" md="8">
                              <Input
                                type="text"
                                name={`DI${i}_comment`}
                                placeholder=""
                                onChange={this.handleChangeDig}
                                value={digAlerts[i - 1].comment}
                              />
                            </Col>
                          </Row>
                          {!UNIQUE_WAYS ? (
                            <Row className="comm small">
                              <Col xs="4">
                                <FormGroup>
                                  <Label htmlFor="email">email</Label>
                                  <AppSwitch
                                    className="mx-2 paddingTop20"
                                    size="sm"
                                    variant="pill"
                                    color="info"
                                    name={`DI${i}_ways0`}
                                    onChange={this.handleChangeDig}
                                    checked={
                                      digAlerts[i - 1].ways.substr(0, 1) === '1'
                                        ? true
                                        : false
                                    }
                                  />
                                </FormGroup>
                              </Col>
                              <Col xs="4">
                                <FormGroup>
                                  <Label htmlFor="sms">sms&nbsp;</Label>
                                  <AppSwitch
                                    className="mx-2"
                                    size="sm"
                                    variant="pill"
                                    color="success"
                                    name={`DI${i}_ways1`}
                                    onChange={this.handleChangeDig}
                                    checked={
                                      digAlerts[i - 1].ways.substr(1, 1) === '1'
                                        ? true
                                        : false
                                    }
                                  />
                                </FormGroup>
                              </Col>
                              <Col xs="4">
                                <FormGroup>
                                  <Label htmlFor="push">push</Label>
                                  <AppSwitch
                                    className="mx-2"
                                    size="sm"
                                    variant="pill"
                                    color="info"
                                    name={`DI${i}_ways2`}
                                    onChange={this.handleChangeDig}
                                    checked={
                                      digAlerts[i - 1].ways.substr(2, 1) === '1'
                                        ? true
                                        : false
                                    }
                                  />
                                </FormGroup>
                              </Col>
                            </Row>
                          ) : null}
                        </SlideDown>
                      </div>
                    ) : null}
                    <br />
                  </div>
                ))}
              </CardBody>
              <CardFooter>
                {this.state.submitDig === true ? (
                  <Button
                    onClick={this.handleSubmitDig}
                    type="submit"
                    size="sm"
                    color="primary"
                  >
                    <i className="fa fa-dot-circle-o"></i> Submit
                  </Button>
                ) : null}
              </CardFooter>
            </Card>

            {isMaster010 && (
              <Card className="form">
                <CardHeader>
                  <strong>Intelligence</strong> <small>inspection</small>
                </CardHeader>
                <CardBody className="settings">
                  <Row>
                    <Col xs="12" sm="6">
                      <FormGroup>
                        <Label htmlFor="intelligenceCollection">Collection</Label>
                        <Input
                          type="select"
                          id="intelligenceCollection"
                          name="intelligenceCollection"
                          value={this.state.intelligenceCollection}
                          onChange={this.handleIntelligenceChange}
                        >
                          {INTELLIGENCE_COLLECTIONS.map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </Input>
                      </FormGroup>
                    </Col>
                    <Col xs="12" sm="6">
                      <FormGroup>
                        <Label htmlFor="intelligenceLimit">Records</Label>
                        <Input
                          type="number"
                          min="1"
                          max="1000"
                          id="intelligenceLimit"
                          name="intelligenceLimit"
                          value={this.state.intelligenceLimit}
                          onChange={this.handleIntelligenceChange}
                        />
                      </FormGroup>
                    </Col>
                  </Row>
                  <Row>
                    <Col xs="6">
                      <FormGroup>
                        <Label htmlFor="intelligenceFrom">From</Label>
                        <Input
                          type="date"
                          id="intelligenceFrom"
                          name="intelligenceFrom"
                          value={this.state.intelligenceFrom}
                          onChange={this.handleIntelligenceChange}
                        />
                      </FormGroup>
                    </Col>
                    <Col xs="6">
                      <FormGroup>
                        <Label htmlFor="intelligenceTo">To</Label>
                        <Input
                          type="date"
                          id="intelligenceTo"
                          name="intelligenceTo"
                          value={this.state.intelligenceTo}
                          onChange={this.handleIntelligenceChange}
                        />
                      </FormGroup>
                    </Col>
                  </Row>
                  <Row>
                    <Col xs="12" sm="6">
                      <FormGroup>
                        <Label htmlFor="intelligenceDeviceId">Device ID</Label>
                        <Input
                          type="select"
                          id="intelligenceDeviceId"
                          name="intelligenceDeviceId"
                          value={this.state.intelligenceDeviceId}
                          onChange={this.handleIntelligenceChange}
                        >
                          {(units || []).map((unit) => (
                            <option key={unit.idDevice} value={unit.idDevice}>
                              {unit.idDevice}
                            </option>
                          ))}
                        </Input>
                      </FormGroup>
                    </Col>
                    <Col xs="12" sm="6">
                      <FormGroup>
                        <Label htmlFor="intelligenceLine">Unit label</Label>
                        <Input
                          type="text"
                          id="intelligenceLine"
                          value={
                            (
                              (units || []).find(
                                (unit) => unit.idDevice === this.state.intelligenceDeviceId
                              ) || {}
                            ).idUnit || ''
                          }
                          disabled
                        />
                      </FormGroup>
                    </Col>
                  </Row>
                  <div className="d-flex justify-content-between align-items-center">
                    <Button
                      size="sm"
                      color="primary"
                      onClick={this.loadIntelligence}
                      disabled={this.state.intelligenceLoading || !this.state.intelligenceDeviceId}
                    >
                      {this.state.intelligenceLoading ? 'Loading...' : 'Load'}
                    </Button>
                    <div>
                      <Button
                        size="sm"
                        color="secondary"
                        className="mr-2"
                        onClick={this.exportIntelligenceMarkdown}
                        disabled={!this.state.intelligenceRecords || !this.state.intelligenceDeviceId}
                      >
                        .md
                      </Button>
                      <Button
                        size="sm"
                        color="secondary"
                        onClick={this.exportIntelligenceJson}
                        disabled={!this.state.intelligenceRecords || !this.state.intelligenceDeviceId}
                      >
                        .json
                      </Button>
                    </div>
                  </div>
                  <div className="mt-2 text-right">
                    <Button
                      size="sm"
                      color="secondary"
                      className="mr-2"
                      onClick={this.exportAllIntelligenceMarkdown}
                      disabled={this.state.intelligenceLoading || !this.state.intelligenceDeviceId}
                    >
                      all .md
                    </Button>
                    <Button
                      size="sm"
                      color="secondary"
                      onClick={this.exportAllIntelligenceJson}
                      disabled={this.state.intelligenceLoading || !this.state.intelligenceDeviceId}
                    >
                      all .json
                    </Button>
                  </div>
                  <hr />
                  <FormGroup>
                    <Label htmlFor="intelligenceBackfillLine">Backfill line</Label>
                    <Input
                      type="select"
                      id="intelligenceBackfillLine"
                      name="intelligenceBackfillLine"
                      value={this.state.intelligenceBackfillLine}
                      onChange={this.handleIntelligenceChange}
                    >
                      <option value="">Select a line</option>
                      {this.state.intelligenceBackfillLines.map((item) => (
                        <option key={item.line} value={item.line}>
                          {item.line} ({item.deviceId})
                        </option>
                      ))}
                    </Input>
                  </FormGroup>
                  <div className="d-flex justify-content-between align-items-center">
                    <strong>Backfill</strong>
                    <div>
                      <Button
                        size="sm"
                        color="warning"
                        className="mr-2"
                        onClick={() => this.startIntelligenceBackfill(false)}
                        disabled={
                          this.state.intelligenceBackfillLoading ||
                          !this.state.intelligenceBackfillStatus ||
                          this.state.intelligenceBackfillStatus.enabled !== true ||
                          !this.state.intelligenceBackfillLine
                        }
                      >
                        selected line
                      </Button>
                      <Button
                        size="sm"
                        color="warning"
                        onClick={() => this.startIntelligenceBackfill(true)}
                        disabled={
                          this.state.intelligenceBackfillLoading ||
                          !this.state.intelligenceBackfillStatus ||
                          this.state.intelligenceBackfillStatus.enabled !== true
                        }
                      >
                        all lines
                      </Button>
                    </div>
                  </div>
                  {this.state.intelligenceBackfillStatus && (
                    <div className="small mt-2">
                      {this.state.intelligenceBackfillStatus.enabled === false
                        ? 'Backfill disabled on server.'
                        : this.state.intelligenceBackfillStatus.running
                        ? 'Backfill running...'
                        : this.state.intelligenceBackfillStatus.exitCode === 0
                          ? 'Backfill complete.'
                          : this.state.intelligenceBackfillStatus.exitCode === null
                            ? 'Backfill ready.'
                            : 'Backfill failed.'}
                      {this.state.intelligenceBackfillStatus.output && (
                        <pre style={{ maxHeight: '180px', overflow: 'auto' }}>
                          {this.state.intelligenceBackfillStatus.output}
                        </pre>
                      )}
                    </div>
                  )}
                  <div className="mt-2 text-right">
                    <Button
                      size="sm"
                      color="danger"
                      onClick={this.clearAllIntelligence}
                      disabled={this.state.intelligenceLoading}
                    >
                      Clear all intelligence
                    </Button>
                  </div>
                  {this.state.intelligenceError && (
                    <div className="text-danger small mt-2">
                      {this.state.intelligenceError}
                    </div>
                  )}
                  {this.state.intelligenceRecords && (
                    <div className="table-responsive mt-3">
                      {this.state.intelligenceRecords.length === 0 ? (
                        <div className="small">No records found.</div>
                      ) : (
                        <table className="table table-sm table-bordered small mb-0">
                          <thead>
                            <tr>
                              {intelligenceColumns.map((column) => (
                                <th key={column}>{column}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {this.state.intelligenceRecords.map((record, index) => (
                              <tr key={record._id || index}>
                                {intelligenceColumns.map((column) => (
                                  <td key={column} style={{ wordBreak: 'break-word' }}>
                                    {inspectionValue(record[column])}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  )}
                </CardBody>
              </Card>
            )}

            {this.state.unitStorage.model === 'electron' && (
              <ZeroVolts
                loadingZeroVolts={this.state.loadingZeroVolts}
                zerovoltage={this.state.zerovoltage}
                handleZeroVolt={this.handleZeroVolt}
                testZeroVolts={this.testZeroVolts}
              />
            )}
          </Col>
        </Row>
      </div>
    );
  }
}

export default Settings;

//    tools.postData(`${HOST}/updateRecord/`, { collection:'units', select:{ idDevice: this.state.activeUnit }, data: {zerovoltage: value} }, res => {
