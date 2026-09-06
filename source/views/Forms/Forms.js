import React, { Component } from 'react';
import {
  Card,
  CardBody,
  CardHeader,
  Col,
  Row,
  Button,
  Input,
} from 'reactstrap';
import socketIOClient from 'socket.io-client';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
// import { connect } from 'react-redux';
//import { useFetch } from '../components/hooks';
import AnimNumbers from '../modules/animnumbers';
// import Analogs from '../modules/analogs';
import axios from 'axios';
import { CircularProgressbar } from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';
import AnimateHeight from 'react-animate-height';
import DateRangePicker from '../modules/dateRange';
// import Dial from '../modules/dial.js';
import StockChart from '../modules/stockChart';
import Counters from './counters';
import Freqs from './freq';
// import Comminfo from '../modules/comminfo';
import Connection from './connection';
import AvgValues from './avgvalues';
import Inputs from './inputs';
import Heatmap from './heatmap';
import HoursMachine from './hoursmachine';
import Relay from './relay';
// import Connredux from '../modules/connredux';
// import Test from '../modules/test';
// import Chart from '../modules/charts'; //OK
import ReactCardFlip from 'react-card-flip';
import Config from '../components/config';
import tools from '../modules/tools';
import Maths from '../modules/maths';
import Unitform from './unitform';
import GraphBars from './GraphBars';
import Loading from '../modules/Loading';
// import { contextHOC } from '../components/hooksHOC';
// import { connect } from 'react-redux';
// import { setObject, getPayloadfromId } from '../../actions/';
// const mapDispatchToProps = dispatch => ({
//   setObject: (p) => dispatch(setObject(p))
// })
// const mapStateToProps = state => ({...state})
const pure = require('../../common/pure.js');
const requestLiveTime = 4000000;

// Helper function to map alert keys to sensor keys for live data
const getSensorKeyFromAlert = (alertKey) => {
  if (!alertKey) return alertKey;
  // Temperature events (TMX, TMN, TDF) -> TC
  if (alertKey.startsWith('T') && alertKey !== 'TC') {
    console.log('Mapping alert key', alertKey, '-> TC');
    return 'TC';
  }
  // Humidity events (HMX, HMN, HDF) -> HM
  if (alertKey.startsWith('H') && alertKey !== 'HM') {
    console.log('Mapping alert key', alertKey, '-> HM');
    return 'HM';
  }
  return alertKey;
};
const socket = socketIOClient(Config.socketURL);
const usStorage = tools.getStorage('user');
if (!usStorage) window.location.href = '/login';

let timer = 0;
let startTime = 0;
let graphTimer = 0;

let numClicks = 0;

class Forms extends Component {
  state = {
    forcedInterval: false,
    collapse: true,
    basicElectric: null,
    live: null,
    settings: null,
    energy: [0, 0],
    digital: 0,
    analog: [{ k: 'AI0', v: 0 }],
    DI_filter: null,
    toggleCntSpeed: false,
    activeKey:
      tools.getKeyfromStorage('user', 'filter') !== undefined
        ? tools.getKeyfromStorage('user', 'filter')
        : 'PW0',
    testExit: true,
    alertsDig: [],
    maxOnDataset: 0,
    avgOnDataset: 0,
    chunk: 0,
    originalDataset: [],
    // Dynamic flip states: isFlipped1, isFlipped2, isFlipped3, etc. created on demand
    radioSelected: 1,
    widthDial: 148,
    heightDial: 120,
    counterParams: null,
    counterToday: null,
    fadeIn: true,
    idUnit: null,
    dataset: null,
    company: null,
    alerts: ['TC', 'HM'],
    temps: null,
    freqs: null,
    reload: false,
    timeInterval: '',
    height: 0,
    usage: null,
    vtriphasic: null,
    liveStarts: '00:00',
    hideModules: [],
    epochEnd: Math.floor(Date.now() / 1000),
    epochStart:
      Math.floor(Date.now() / 1000) -
      (usStorage.daysforGraph || Config.daysforGraph) * 86400,
    countersToSpeed: null,
    paramOptions: [],
  };

  componentWillUnmount() {
    socket.off();
  }

  componentDidMount() {
    const unitStorage = tools.getStorage('unit');
    if (!unitStorage || !unitStorage.idDevice) {
      window.location.href = '/dashboard';
      return;
    }

    if (!usStorage) {
      window.location.href = '/login';
      return;
    }

    const id = unitStorage.idDevice.toString();
    if (!id || id === 'undefined') {
      window.location.href = '/dashboard';
      return;
    }

    this.setState(
      {
        idUnit: id,
        liveStarts: unitStorage.starthour || '00:00',
        usage: unitStorage.usage,
        vtriphasic: unitStorage.vtriphasic || null,
        company: id.substr(2, 3),
        hideModules: unitStorage.hideModules || [],
      },
      () => {
        this.mainMechanism();
      }
    );
    // setInterval(()=> this.mainMechanism(), requestLiveTime + 300000);
  }

  mainMechanism() {
    // alertify.set({ delay: 4000 });
    socket.emit('refresh', { idDevice: this.state.idUnit });
    console.log('refresh ', `${this.state.idUnit} ${Date.now()}`);

    socket.on(this.state.idUnit, (data) => {
      console.log('socket UDP --> ', data);
    });

    socket.on('keepalive', (data) => {
      console.log('keepalive', data);
    });

    socket.on('events', (data) => {
      if (data.event) {
        // console.log('data.event',data.event);

        if (
          this.state.alertsArr &&
          data.event.length > 2 &&
          data.event.indexOf('eep') === -1 &&
          data.event !== 'COM'
        ) {
          //console.log('data.reads',data.reads);
          socket.emit('requestLiveData', {
            idDevice: this.state.idUnit,
            socketLink: Math.floor(Math.random() * 1e10),
          });
          const activeAlertAng = data.reads.filter(
            (obj) => obj.k === data.event
          );
          const activeAlertDig = data.reads.filter(
            (obj) => obj.k === data.event.substr(0, 2)
          );
          this.state.alertsArr.forEach((item) => {
            //console.log('item.alert',item.alert)
            if (item.alert.key === data.event) {
              this.setState({ testExit: true, event: null });
              activeAlertAng[0] &&
                toast.info(
                  <div>
                    <span className="titletoast">Alert:</span>{' '}
                    {item.alert.comment}{' '}
                    {activeAlertAng[0].v /
                      this.state.settings[0][data.event].scale}{' '}
                    {this.state.settings[0][data.event].units}
                  </div>
                );
            }
          });
          // console.log('alertsDig socket evn',this.state.alertsDig)
          // console.log('activeAlertDig',activeAlertDig)
          this.state.alertsDig.forEach((item) => {
            //console.log('item.alert.key',item.alert.key)
            if (data.event === item.alert.key) {
              // check DI vs DIn
              // digital = Math.round(Math.random()*16); // random _temp!
              const status = ['inactive', 'ACTIVE'];
              const index = parseInt(data.event.substr(2, 1)) - 1;
              let digital = parseInt(activeAlertDig[0].v);
              if (digital > 15 || digital < 0) digital = 0;
              digital = 15 - digital;
              let bin = digital.toString(2);
              bin = '0'.repeat(4).substr(bin.length) + bin;
              bin = bin.split('').reverse().join('');
              this.setState({ digital });
              toast.info(
                <div>
                  <span className="titletoast">Alert:</span>{' '}
                  {item.alert.comment} <b>{status[bin.substr(index, 1)]}</b>
                </div>
              );
            }
          });
        } else {
          this.setState({ event: data.event });
        }
      }
      this.requestLiveData();
    });
    socket.on('liveDataMongo', async (data) => {
      console.log('liveDataMongo ::::::::::: ', data);
      const liveArr = [];
      const todayArr = [];
      if (Date.now() - timer > 2000) {
        data.values.forEach((item, index) => {
          const setparam = data.settings[0][item.k] || {};
          if (setparam['coef'] !== undefined) {
            data.settings[0][item.k]['units'] =
              data.settings[0][item.k]['prounits'];
            data.settings[0][item.k]['name'] =
              data.settings[0][item.k]['legend'];
            data.values[index] = {
              v: Maths.regrsLinear(item.v, setparam['coef'], 2),
              k: item.k,
            };
          }
        });
        //console.log('liveDataMongo values ------ ',data)
        console.log(
          `last record: ${parseInt(
            Date.now() / 1000 - tools.ISODateToEpoch(data.timestamp)
          )}s ago`
        );

        //   console.log('data.todaystart ::::::::::: ',data.todaystart[0])
        const todaysObj = data.todaystart[0] || {};

        data.values.map((obj) => (liveArr[obj.k] = obj.v));
        if (todaysObj.reads !== undefined)
          todaysObj.reads.map((obj) => (todayArr[obj.k] = obj.v));

        //  console.log('todayArr ::::::::::: ',todayArr)

        //console.log('liveDataMongo ----> ',data.values);

        if (Date.now() - tools.timeToTS(data.timestamp) > 86400000)
          toast.error(
            <div>
              <span className="titletoast">Warning: </span>DATA is older than 24
              hours!
            </div>
          );
        // console.log('liveArr',liveArr);
        // console.log('todayArr',todayArr);
        const basicParams = ['IL0', 'VL0', 'PW0', 'PR0', 'PA0', 'PF0'];
        const counterParams = ['CN1', 'CN2', 'CN3'];
        const analogParams = [
          'AI0',
          'AI1',
          'AI2',
          'AI3',
          'AI4',
          'TP1',
          'TP2',
          'FS1',
          'FS2',
        ]; // TP1 temp
        const tempParams = ['TP1', 'TP2'];
        const freqsParam = ['FS1', 'FS2'];

        data.values.forEach((dat) => {
          if (dat.k === 'VL0' && this.state.vtriphasic)
            dat.v = Math.round(dat.v * Math.sqrt(3));
        });
        data.values.forEach((dat) => {
          if (dat.k === 'PW0' && this.state.vtriphasic)
            dat.v = Math.round(dat.v * Math.sqrt(3));
        });

        const basicElectric = data.values.filter(
          (obj) => basicParams.indexOf(obj.k) !== -1
        );

        console.log('basicElectric', basicElectric);

        let counters = data.values.filter(
          (obj) => counterParams.indexOf(obj.k) !== -1
        );
        const analog = data.values.filter(
          (obj) => analogParams.indexOf(obj.k) !== -1
        );
        const temps = data.values.filter(
          (obj) => tempParams.indexOf(obj.k) !== -1
        );
        let freqs = data.values.filter(
          (obj) => freqsParam.indexOf(obj.k) !== -1
        );

        //  console.log('basicParams',basicParams)

        let dbm = data.values.filter((obj) => ['DBM'].indexOf(obj.k) !== -1);
        let digital = data.values.filter((obj) => ['DI'].indexOf(obj.k) !== -1);

        if (dbm[0] === undefined) dbm = [{ k: 'DBM', v: 0 }];
        if (digital[0] === undefined) digital = [{ k: 'DI', v: 0 }];
        //  if (analog[0]===undefined) analog = [{k: "AI1",v: 0}];  //_temp

        digital = parseInt(digital[0].v);
        // digital = Math.round(Math.random()*16); // random _temp!
        if (digital > 15 || digital < 0) digital = 0;
        digital = 15 - digital; //reversing inputs

        //   console.log('counters[0] ::::::::: ',counters[0])
        //  console.log('data.todaystart.reads ::::::::: ',todaysObj.reads)

        const incCounters = [];
        if (
          counters[0] !== undefined &&
          todaysObj &&
          todaysObj.reads !== undefined
        ) {
          const todayCounters = todaysObj.reads.filter((obj) =>
            counterParams.includes(obj.k)
          );
          // console.log('todayCounters ::::::', todayCounters)
          if (todayCounters[0] !== undefined)
            counters.forEach((cnt, i) =>
              todayCounters[i].v !== undefined
                ? incCounters.push({
                    v: cnt.v - todayCounters[i].v,
                    k: todayCounters[i].k,
                  })
                : null
            );
          // console.log('incCounters ------- > ',incCounters)
        }

        // console.log('settings start ',data.settings[0]);
        data.settings['cnt'] = Date.now();
        timer = Date.now();

        const res = await this.getAlerts(this.state.idUnit);

        //  console.log('alerts',res)
        const sett = data.settings[0];
        let alertsArr = [];
        // Only include alerts that exist in BOTH widgets and alerts collections
        res.angAlerts.forEach((item) => {
          if (sett[item.key] !== undefined) {
            let _at = tools.cloneObject(sett[item.key]); //cloning to avoid changing the original object
            _at.alert = item;
            // Ensure eeprom value is synced from database
            if (item.eeprom !== undefined) {
              _at.alert.eeprom = item.eeprom;
            }
            alertsArr.push(_at);
          }
        });
        // No fallback - only show alerts that exist in both collections
        //  console.log('res.digAlerts',res.digAlerts)
        let alertsDig = [];
        res.digAlerts.forEach((item) => {
          if (sett[item.key.substr(0, 2)] !== undefined) {
            //widgets DI vs alerts DIn
            let alt = JSON.parse(JSON.stringify(sett['DI'])); //cloning to avoid changing the original object
            alt.alert = item;
            alertsDig.push(alt);
          }
        });
        //console.log('alertsDig live ============ ',alertsDig);
        console.log('data.settings[0].defkey ', data.settings[0].defkey);
        // Build parameter options for selector
        const settings0 = data.settings[0] || {};
        const defkey = data.settings[0].defkey;
        const paramEntries = Object.entries(settings0)
          .filter(([k, v]) => {
            if (!v || typeof v !== 'object') return false;
            if (!v.idKey) return false;
            // exclude only meta keys; include hidden/disabled params
            if (['deviceID', 'idDevice', 'defkey', 'cnt'].includes(k))
              return false;
            if (k === 'DBM') return false;
            return true;
          })
          .map(([k, v]) => ({ key: k, label: `${v.name || k} (${k})` }));
        // sort: default key first, then by label
        const paramOptions = paramEntries.sort((a, b) => {
          if (a.key === defkey) return -1;
          if (b.key === defkey) return 1;
          return a.label.localeCompare(b.label);
        });
        if (Date.now() - graphTimer > requestLiveTime)
          this.updateGraph(data.settings[0].defkey || 'IL0');

        this.setState(
          {
            basicElectric,
            activeKey: data.settings[0].defkey,
            counterParams: counters,
            counterToday: incCounters,
            settings: data.settings,
            energy: [liveArr['KW0'], liveArr['KR0']],
            temps,
            // hide DBM from UI modules
            dbm,
            analog,
            energyToday: [
              liveArr['KW0'] - todayArr['KW0'] || 0,
              liveArr['KR0'] - todayArr['KR0'],
            ],
            lastComm: data.timestamp,
            live: liveArr,
            freqs,
            alertsArr,
            alertsDig,
            digital,
            digAlerts: res.digAlerts,
            paramOptions,
          },
          () => null
        );
        //  console.log('this.state ::::::::::::',this.state))
        // })
      }
    });
  }
  // dispActionSet = (obj) => this.props.setObject(obj);
  // dispActionGet = (id) => this.props.getObject(id);
  toggle = () => {
    const { height } = this.state;
    document
      .getElementById('timeseries')
      .scrollIntoView({ behavior: 'smooth' });
    this.setState({ height: height === 0 ? 'auto' : 0 });
  };

  callbackStock = (obj) => {
    // Avoid redundant updates if extremes haven't changed
    if (this.state.prevMin === obj.min && this.state.prevMax === obj.max) {
      return;
    }
    const chunkFt = this.state.originalDataset.filter(
      (item) => item[0] > obj.min && item[0] < obj.max
    );
    const safeChunk =
      chunkFt.length > 0
        ? chunkFt
        : [
            [obj.min, 0],
            [obj.max || obj.min + 1, 0],
          ];
    const checkisAll =
      safeChunk.length / (this.state.originalDataset.length + 1) > 0.96
        ? 0
        : safeChunk.length;
    let countersToSpeed = null;
    if (
      this.state.activeKey.indexOf('CN') !== -1 ||
      this.state.activeKey.indexOf('SP') !== -1
    ) {
      countersToSpeed = pure.countersToSpeed(safeChunk, false);
    }
    this.setState({
      dataset: safeChunk,
      countersToSpeed,
      chunk: checkisAll,
      timeInterval: this.timeInterval(obj.min, obj.max),
      prevMin: obj.min,
      prevMax: obj.max,
    });
  };
  callBack(e) {
    let key = this.state.activeKey;
    numClicks++;
    // console.log('callBack ======= ',e);
    let startDate = parseInt(new Date(e.selection.startDate).getTime() / 1000);
    let endDate = parseInt(new Date(e.selection.endDate).getTime() / 1000);
    let startTime =
      e.startTime.split(':')[0] * 3600 + e.startTime.split(':')[1] * 60;
    let endTime = e.endTime.split(':')[0] * 3600 + e.endTime.split(':')[1] * 60;
    if (endTime < startTime) endTime = 0;
    if (startDate !== endDate) {
      const days = Math.floor((endDate - startDate) / 86400);
      startDate += startTime;
      // endDate -= 86400 - (endTime===0 ? 86400 : endTime);
      endDate += endTime;
      if (numClicks === 2) endDate += 86400;
      if (days < Config.dateRangeDays) {
        this.handleFilter(key, startDate, endDate);
      } else {
        toast.warning(
          <div>
            <span style={{ paddingLeft: '16px', color: '#222' }}>
              {days + 1} days are too many. Max: <b>{Config.dateRangeDays}</b>
            </span>
          </div>
        );
      }
      numClicks = 0;
    }
  }
  async getDataset(rq) {
    console.log('rq', rq);
    const daysforGraph = usStorage.daysforGraph || Config.daysforGraph;
    const nowTs = Math.floor(Date.now() / 1000);
    if (rq.a === undefined) rq.a = nowTs; // end time = now
    if (rq.b === undefined) rq.b = nowTs - 86400 * daysforGraph; // start time = now - days
    // Add small forward slack to include freshest records written slightly after 'now'
    rq.a = rq.a + 300; // +5 minutes
    rq.a = tools.objectIdFromEpoch(rq.a);
    rq.b = tools.objectIdFromEpoch(rq.b);
    // const exceptions = ['DI','FS1','FS2','FS3','FS4','CN1','CN2','CN3','CN4'];
    //let simplify = unitStorage.simplify || 0;
    const simplify = rq.param.indexOf('CN') === -1 ? 0 : 4;
    const obj = {
      idDevice: rq.idDevice,
      param: rq.param,
      limit: rq.limit || Config.datasetLimit,
      a: rq.a,
      b: rq.b,
      smp: simplify,
      preferFresh: rq.preferFresh || false,
    };
    const dts = await axios
      .post(`${Config.serverURL}/apigraph`, obj)
      .then((res) => res.data)
      .catch((error) => console.log(error));
    const vector = tools.arrayToVector(dts.dataset, 1);
    dts.avgOnWork = 0;
    let cnt = 0;
    for (let i = 0; i < vector.length; i++) {
      // console.log(vector[i]);
      if (parseInt(vector[i]) > 0) {
        dts.avgOnWork += vector[i];
        cnt++;
      }
    }
    if (cnt === 0) cnt = 1;
    dts.avgOnWork = dts.avgOnWork / cnt;
    dts.max = Math.max.apply(null, vector);
    console.log('dts', dts);
    return dts;
  }

  handleFilter = async (filter, epochStart, epochEnd) => {
    // console.log('filter',filter);

    this.state.activeKey.indexOf('CN') !== -1 && filter.indexOf('CN') === -1
      ? tools.updateStorage('user', [{ filter }])
      : tools.updateStorage('user', [{ filter: null }]);
    console.log('handleFilter Key', filter);
    // console.log('handleFilter epochStart',tools.timeConverter(epochStart));
    // console.log('handleFilter epochEnd',tools.timeConverter(epochEnd));
    let DI_filter = null;
    if (filter.toUpperCase().substr(0, 2) === 'DI') {
      DI_filter = filter;
      filter = 'DI';
    }
    if (filter === 'SP1') filter = 'CN1';
    if (filter === 'SP2') filter = 'CN2';

    const forcedInterval = epochStart > 0 && epochEnd > 0 ? true : false;
    const endNow = epochEnd || Math.floor(Date.now() / 1000);
    const daysforGraph = usStorage.daysforGraph || Config.daysforGraph;
    const startCalc = epochStart || endNow - daysforGraph * 86400;
    const data = await this.getDataset({
      param: filter,
      limit: 10240, //config.js has a higher limit
      idDevice: this.state.idUnit,
      a: endNow,
      b: startCalc,
      preferFresh: true,
    });
    if (!data.dataset[0])
      data.dataset = [
        [0, 0],
        [1, 0],
        [2, 0],
      ];
    const sets =
      this.state.settings && this.state.settings[0]
        ? this.state.settings[0][filter]
        : undefined;
    if (sets && typeof sets.coef === 'object' && sets.regression === 'linear') {
      data.dataset.forEach(
        (item, i, arr) =>
          (arr[i] = [item[0], Maths.regrsLinear(item[1], sets.coef)])
      );
    }

    let dst = data.dataset;
    let countersToSpeed = null;

    if (
      sets &&
      sets.idKey &&
      sets.idKey.toUpperCase() === 'CN' &&
      data.dataset.length > 5
    ) {
      this.setState((prevState) => ({
        toggleCntSpeed: !prevState.toggleCntSpeed,
      }));
      countersToSpeed = pure.countersToSpeed(data.dataset, true);
      if (this.state.toggleCntSpeed) {
        dst = countersToSpeed.dataset;
        filter = `SP${filter.substr(-1)}`;
      }
      delete countersToSpeed.dataset;
    }

    this.setState({
      dataset: dst,
      DI_filter,
      activeKey: filter,
      chunk: 0,
      countersToSpeed,
      height: 0,
      forcedInterval,
      epochStart: startCalc,
      epochEnd: endNow,
      timeInterval: this.timeInterval(
        epochStart || this.state.epochStart,
        epochEnd || this.state.epochEnd
      ),
      originalDataset: [...data.dataset],
    });
  };

  async updateGraph(key) {
    const nowTs = Math.floor(Date.now() / 1000);
    const daysforGraph = usStorage.daysforGraph || Config.daysforGraph;
    const data = await this.getDataset({
      param: key,
      idDevice: this.state.idUnit,
      limit: 10240,
      a: nowTs, // end at now
      b: nowTs - daysforGraph * 86400,
      preferFresh: true,
    });
    if (data.dataset[0] === undefined) {
      data.avg = 0;
      data.dataset = [
        [0, 0],
        [1, 0],
        [2, 0],
      ];
    }
    graphTimer = Date.now();
    const sets =
      this.state.settings && this.state.settings[0]
        ? this.state.settings[0][key]
        : undefined;
    // console.log('key updateGraph :::::::::::::::',key);
    console.log('key', key);
    console.log('sets', sets);
    if (sets && typeof sets.coef === 'object' && sets.regression === 'linear') {
      data.dataset.forEach(
        (item, i, arr) =>
          (arr[i] = [item[0], Maths.regrsLinear(item[1], sets.coef)])
      );
    }
    let countersToSpeed = null;

    if (sets && sets.idKey && sets.idKey.toUpperCase() === 'CN') {
      countersToSpeed = pure.countersToSpeed(data.dataset, true);
      delete countersToSpeed.dataset;
    }
    this.setState({
      dataset: data.dataset,
      maxOnDataset: data.max,
      avgOnDataset: data.avgOnWork,
      countersToSpeed,
      originalDataset: tools.cloneObject(data.dataset),
      timeInterval: this.timeInterval(
        data.dataset[0][0],
        data.dataset[data.dataset.length - 1][0]
      ),
    });
  }

  async getAlerts(id) {
    const obj = {
      collection: 'alerts',
      query: { idDevice: id },
      projection: { _id: 0 },
      sort: { key: 1 },
    };

    const recs = await axios
      .post(`${Config.serverURL}/getrecordsMap`, obj)
      .then((res) => res.data)
      .catch((err) => console.log(err));
    const alertsKeys = this.state.alerts;
    const alertExp = ['DI1', 'DI2', 'DI3', 'DI4', 'CP1', 'CP2'];
    if (recs) {
      const angAlerts = recs.filter((item) => !alertExp.includes(item.key));
      //console.log('angAlerts ::::::::',angAlerts);
      const digAlerts = recs.filter((item) => item.key.indexOf('DI') !== -1);
      if (angAlerts.length === 0)
        alertsKeys.map((key) =>
          angAlerts.push({ idDevice: this.state.idUnit, key })
        );
      else if (angAlerts.length === 1)
        angAlerts.push({ idDevice: this.state.idUnit, key: alertsKeys[1] });
      return { angAlerts, digAlerts };
    } else {
      return false;
    }
  }
  requestLiveData() {
    // console.log('requestLiveData: ',this.state.idUnit)
    if (Date.now() - startTime > requestLiveTime) {
      socket.emit('requestLiveData', {
        idDevice: this.state.idUnit,
        socketLink: Math.floor(Math.random() * 1e10),
      });
      startTime = Date.now();
    }
  }

  timeInterval(a, b) {
    const tinv = tools.timeConverterOpts(a);
    const now = tools.timeConverterOpts(b);
    const color = Date.now() - b > 120000 ? 'orange' : 'white';
    return (
      <>
        {tinv.day}-{tinv.month} {parseInt(tinv.hour) !== 0 ? tinv.hour : '00'}:
        {tinv.min < 10 ? `0${tinv.min}` : tinv.min}{' '}
        <i
          style={{ color: 'orange', marginLeft: '3px', marginRight: '3px' }}
          className="fa fa-chevron-circle-right"
        ></i>
        <span style={{ color: color }}>
          {' '}
          {now.day}-{now.month} {parseInt(now.hour) !== 0 ? now.hour : '00'}:
          {now.min < 10 ? `0${now.min}` : now.min}
        </span>
      </>
    );
  }
  toggleFlip(e, param) {
    // Dynamic flip state for any number of alerts
    const flipStateKey = `isFlipped${e}`;
    this.setState((prevState) => ({
      [flipStateKey]: !prevState[flipStateKey],
    }));
    // if (typeof(param=='string') && param!=='IL0') this.handleFilter(param);
  }

  handleRefresh(e) {
    console.log('handleRefresh', e);
    this.setState({ reload: !this.state.reload });
    if (e) socket.emit('refresh', { idDevice: this.state.idUnit }); //temp disabled
  }

  handleSubmitStatus = (e) => {
    if (e !== 0) {
      // Reset all flip states dynamically
      const resetFlipStates = {};
      Object.keys(this.state).forEach((key) => {
        if (key.startsWith('isFlipped') && this.state[key]) {
          resetFlipStates[key] = false;
        }
      });
      if (Object.keys(resetFlipStates).length > 0) {
        this.setState(resetFlipStates);
      }

      if (e)
        toast.success(
          <div>
            <span className="titletoast"> </span> All settings <b>UPDATED</b>
          </div>
        );
    }
    // Request fresh data to update knob widgets with new EEPROM values
    this.requestLiveData();
    // Force immediate refresh to ensure knob values are updated
    setTimeout(() => {
      socket.emit('requestLiveData', {
        idDevice: this.state.idUnit,
        socketLink: Math.floor(Math.random() * 1e10),
      });
    }, 500);
  };
  onRadioBtnClick(e) {
    this.setState({ radioSelected: e });
    // this.requestLiveData()
  }
  handleSubmitOn = (key, status) => {
    status = status.toString();
    //console.log('handleON',key +' '+status);
    if (status.indexOf('#') !== -1) {
      socket.emit('refresh', { idDevice: this.state.idUnit });
      this.handleFilter(status.split('_')[1]);
    }
  };
  handleState(key, index) {
    const alertsArr = this.state.alertsArr[index].alert;
    // console.log(key)
    // console.log('alertsArr',alertsArr.enabled);
    const orig = this.state.alertsArr;
    const newobj = [...orig];
    const enabled =
      parseInt(alertsArr.enabled) === 1 ||
      String(alertsArr.enabled).toLowerCase() === 'true'
        ? 0
        : 1;

    newobj[index].alert.enabled = enabled;
    const data = { enabled };
    const obj = {
      collection: 'alerts',
      select: { idDevice: alertsArr.idDevice, key },
      data,
    };
    axios
      .post(`${Config.serverURL}/updateRecord`, obj)
      .then((res) => {
        this.setState({ reload: !this.state.reload, alertsArr: newobj }, () =>
          socket.emit('refresh', { idDevice: this.state.idUnit })
        );
        console.log('res.data', res.data);
      })
      .catch((error) => console.log(error));
  }
  render() {
    const {
      basicElectric,
      counterParams,
      counterToday,
      settings,
      live,
      dataset,
      activeKey,
      dbm,
      freqs,
      alertsArr,
    } = this.state;
    // console.log('basicElectric',basicElectric);
    // console.log('this.state',this.state);
    const livestart = tools.epochAthisHMtime(this.state.liveStarts);
    const startTime =
      tools.timeConverterOpts(Date.now()).date !==
      tools.timeConverterOpts(livestart).date
        ? tools.epochAthisHMtime('00:00')
        : livestart;

    // console.log('startTime',tools.timeConverter(startTime))

    return (
      <div className="animated fadeIn live" style={{ height: '90%' }}>
        {/* <Comminfo/>  */}
        {/* <ProgressBar percentage={100}/> */}

        <ToastContainer closeButton={false} hideProgressBar={true} />

        {/* <CardColumns className="cols-2"> */}

        <Row id="forms">
          {!this.state.hideModules.includes('powerlive') ? (
            <Col md="6">
              <CardHeader className="strech">
                <strong>Live</strong>
                <small> electrical values</small>
              </CardHeader>
              <CardBody>
                <div className="chart-wrapper">
                  {basicElectric !== null && (
                    <AnimNumbers
                      initial="16"
                      onSelectFilter={this.handleFilter}
                      activeKey={activeKey}
                      settings={settings}
                      live={basicElectric}
                    />
                  )}
                </div>
              </CardBody>
            </Col>
          ) : null}
          {!this.state.hideModules.includes('alerts') ? (
            <Col md="12">
              {/* <CardHeader className="miniHeader"> */}
              <CardHeader className="strech">
                <strong>Analog alerts</strong>
                {window.innerWidth > 414 ? <small> main source</small> : null}
              </CardHeader>
              <CardBody>
                <div className="chart-wrapper">
                  {settings !== null ? (
                    <Row>
                      {/* Dynamic rendering for all alerts */}
                      {alertsArr.map((alert, index) => {
                        const alertKey = alert?.alert?.key;
                        if (!alert || !alert.alert) return null;

                        const flipStateKey = `isFlipped${index + 1}`;
                        const isFlipped = this.state[flipStateKey] || false;
                        const sensorKey = getSensorKeyFromAlert(alertKey);
                        const liveValue = live[sensorKey];

                        return (
                          <Col
                            sm="6"
                            md="3"
                            className="center"
                            key={alertKey || index}
                          >
                            {alert && alert.alert && (
                              <>
                                <ReactCardFlip
                                  isFlipped={isFlipped}
                                  flipDirection="horizontal"
                                  flipSpeedFrontToBack="1"
                                >
                                  <div
                                    key="front"
                                    onClick={() =>
                                      this.toggleFlip(index + 1, alertKey)
                                    }
                                  >
                                    <div className="circularWrapper">
                                      <p
                                        className={
                                          index === 0 ? 'unitsA' : 'unitsB'
                                        }
                                      >
                                        {alert.units || ''}
                                      </p>

                                      {alert.alert?.eeprom !== undefined ? (
                                        <CircularProgressbar
                                          strokeWidth="11"
                                          value={
                                            (alert.alert.eeprom /
                                              (alert.max || 1)) *
                                            100
                                          }
                                          styles={{
                                            pathTransitionDuration: 1,
                                            text: {
                                              fill: '#d0ff00',
                                              fontSize: '1.6em',
                                            },
                                            path: {
                                              stroke: '#d0ff00',
                                              strokeLinecap: 'butt',
                                            },
                                            trail: {
                                              stroke: '#444444',
                                            },
                                          }}
                                          text={`${alert.alert.eeprom}`}
                                        />
                                      ) : (
                                        <p
                                          style={{
                                            padding: '38px 10px 0 10px',
                                          }}
                                        >
                                          --
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                  <div key="back">
                                    {isFlipped ? (
                                      <>
                                        {' '}
                                        <Unitform
                                          unit={this.state.idUnit}
                                          settings={alert}
                                          dynamicUpdate={true}
                                          id={settings[0].deviceID}
                                          param={alertKey}
                                          handleOn={this.handleSubmitOn}
                                          event={this.state.event}
                                          handleStatus={this.handleSubmitStatus}
                                          testExit={this.state.testExit}
                                        />
                                      </>
                                    ) : null}
                                  </div>
                                </ReactCardFlip>
                                <div
                                  style={{
                                    fontSize: '12px',
                                    color: '#8f9bb3',
                                    marginTop: '8px',
                                    textAlign: 'center',
                                    fontWeight: '500',
                                  }}
                                >
                                  {alert.name || alertKey}
                                </div>
                              </>
                            )}
                            {!isFlipped && alertKey !== 'VL0' ? (
                              <div
                                className="alertLed"
                                onClick={() =>
                                  this.handleState(alertKey, index)
                                }
                              >
                                <div
                                  style={{ position: 'relative', top: 0 }}
                                  title="Enabling alert"
                                  className={`led ${
                                    parseInt(alert.alert.enabled) === 1
                                      ? 'connected'
                                      : ''
                                  }`}
                                ></div>
                              </div>
                            ) : null}
                          </Col>
                        );
                      })}
                    </Row>
                  ) : null}
                </div>
              </CardBody>
            </Col>
          ) : null}

          {!this.state.hideModules.includes('connectivity') && (
            <Col md="6">
              <CardHeader className="strech">
                <strong>Network</strong> <small> connectivity</small>
              </CardHeader>
              {settings && settings !== null && (
                <Connection
                  company={this.state.company}
                  deviceID={settings[0].deviceID}
                  id={this.state.idUnit}
                  handleStatus={this.handleSubmitStatus}
                  dbm={dbm[0].v}
                  checkconnection={usStorage.checkconnection}
                />
              )}
            </Col>
          )}

          {this.state.energy[0] !== undefined &&
            !this.state.hideModules.includes('energy') && (
              <Col md="6">
                <CardHeader className="strech">
                  <strong>Energy</strong> <small> absolute - today</small>
                </CardHeader>
                <Row className="lcd bklcd">
                  <Col className="ecard" xs="12" sm="6">
                    <div
                      className="swigdet clickable"
                      onClick={() =>
                        this.handleFilter(
                          'PW0',
                          Math.floor(Date.now() / 1000) - 86400,
                          Math.floor(Date.now() / 1000)
                        )
                      }
                    >
                      <GraphBars dataset={dataset} activeKey={activeKey} />
                    </div>
                  </Col>
                  <Col className="ecard" xs="12" sm="6">
                    {settings !== null && (
                      <ul className="energy">
                        <li id="AI6">
                          <span
                            className="pactive clickable"
                            onClick={() => this.handleFilter('KW0')}
                          >
                            {this.state.energy[0] !== undefined
                              ? Math.round(
                                  (10 * this.state.energy[0]) /
                                    settings[0]['KW0'].scale
                                ) / 10
                              : 0}
                          </span>
                          <span className="light">&nbsp;&nbsp;kW/h</span>
                        </li>
                        <br />
                        <li id="AI7">
                          Today
                          <span className="today">
                            {' '}
                            {(
                              this.state.energyToday[0] /
                              settings[0]['KW0'].scale
                            ).toFixed(1)}
                          </span>
                          <span className="light">kW/h</span>
                        </li>
                      </ul>
                    )}
                  </Col>
                </Row>
              </Col>
            )}

          {!this.state.hideModules.includes('production') && (
            <Col md="6">
              <CardHeader className="strech">
                <strong>Counters/Production</strong>
              </CardHeader>
              <CardBody>
                {' '}
                <div className="chart-wrapper">
                  {freqs !== null &&
                  freqs.length > 0 &&
                  counterToday.length > 0 ? (
                    <Freqs
                      settings={settings}
                      onSelectFilter={this.handleFilter}
                      counters={counterToday}
                      freqs={freqs}
                    />
                  ) : (
                    settings && (
                      <div className="chart-wrapper">
                        <div key={0} className="row">
                          <div className="alert-info counter">
                            <div className="title">
                              {(settings[0] &&
                                settings[0].FS1 &&
                                settings[0].FS1.name) ||
                                ''}
                            </div>
                            0{' '}
                            <span
                              style={{ fontSize: '12px', fontWeight: '100' }}
                            >
                              {(settings[0] &&
                                settings[0].FS1 &&
                                settings[0].FS1.units) ||
                                ''}
                            </span>
                          </div>
                        </div>
                      </div>
                    )
                  )}
                </div>
              </CardBody>
            </Col>
          )}
          {!this.state.hideModules.includes('counters') && (
            <Col md="6">
              <CardHeader className="strech">
                <strong>Counters</strong>
              </CardHeader>
              <CardBody>
                {counterParams !== null && counterParams.length > 0 && (
                  <Counters
                    initial="16"
                    idUnit={this.state.idUnit}
                    onSelectFilter={this.handleFilter}
                    settings={settings}
                    totals={counterParams}
                    today={counterToday}
                  />
                )}
              </CardBody>
            </Col>
          )}
          {!this.state.hideModules.includes('avgvalues') && (
            <Col md="6">
              <CardHeader className="strech">
                <strong>Average</strong> values
              </CardHeader>
              <div className="AvgValues">
                {this.state.dataset ? (
                  <AvgValues
                    activeKey={this.state.activeKey}
                    dataset={this.state.dataset}
                  />
                ) : (
                  <Loading />
                )}
              </div>
            </Col>
          )}
          {!this.state.hideModules.includes('analisys') && (
            <Col md="6">
              {settings && settings[0][activeKey] && (
                <Heatmap
                  hideHeatMap={usStorage.hideheatmap || false}
                  dataset={dataset}
                  countersToSpeed={this.state.countersToSpeed}
                  max={this.state.maxOnDataset}
                  usage={this.state.usage}
                  company={this.state.company}
                  id={this.state.idUnit}
                  forcedInterval={this.state.forcedInterval}
                  avg={this.state.avgOnDataset}
                  settings={settings[0][activeKey]}
                  originalDatasetLen={this.state.originalDataset.length}
                  chunk={this.state.chunk}
                  timex={startTime}
                />
              )}
            </Col>
          )}
          {!this.state.hideModules.includes('digitalInputs') && (
            <Col md="6">
              {settings !== null && (
                <Inputs
                  digital={this.state.digital}
                  digAlerts={this.state.digAlerts}
                  analog={this.state.analog}
                  handleStatus={(e) => this.handleRefresh(e)}
                  onSelectFilter={this.handleFilter}
                  settings={settings}
                />
              )}
            </Col>
          )}
          {!this.state.hideModules.includes('hoursmachine') && (
            <Col md="6">
              <HoursMachine
                id={
                  this.state.settings !== null
                    ? this.state.settings[0].deviceID
                    : null
                }
                idUnit={this.state.idUnit}
              />
            </Col>
          )}

          {!this.state.hideModules.includes('relay') && (
            <Col md="6">
              <Relay
                id={
                  this.state.settings !== null
                    ? this.state.settings[0].deviceID
                    : null
                }
              />
            </Col>
          )}

          {/* <Connredux getter={0} /> */}
        </Row>
        {/* </CardColumns> */}
        <Row>
          <Col>
            <Card>
              {/* Current Values Display */}
              {this.state.paramOptions.length > 0 && (
                <div
                  style={{
                    padding: '15px 20px 10px',
                    borderBottom: '1px solid rgba(255,255,255,0.1)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '20px',
                  }}
                >
                  {this.state.paramOptions.slice(0, 6).map((opt) => {
                    const value = live[opt.key];
                    const setting = settings?.[0]?.[opt.key];
                    if (value === undefined || value === null) return null;

                    return (
                      <div
                        key={opt.key}
                        style={{ flex: '1 1 150px', minWidth: '150px' }}
                      >
                        <div
                          style={{
                            fontSize: '11px',
                            color: '#8f9bb3',
                            marginBottom: '4px',
                            textTransform: 'uppercase',
                          }}
                        >
                          {setting?.name || opt.key}
                        </div>
                        <div
                          style={{
                            fontSize: '24px',
                            fontWeight: 'bold',
                            color: '#d0ff00',
                            lineHeight: '1.2',
                          }}
                        >
                          {(value / (setting?.scale || 1)).toFixed(2)}
                          <span
                            style={{
                              fontSize: '14px',
                              marginLeft: '6px',
                              color: '#8f9bb3',
                            }}
                          >
                            {setting?.units || ''}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <CardHeader className="strech">
                <div className="textbox" id="timeseries">
                  <p onClick={this.toggle} className="alignleft timeseries">
                    <strong>
                      {!this.state.hideModules.includes('graph')
                        ? 'Time series'
                        : 'Date selector'}
                    </strong>
                  </p>
                  <i className="fa fa-calendar-alt"></i>

                  <div className="alignright small">
                    <span style={{ paddingLeft: '10px', paddingRight: '0px' }}>
                      <Button
                        onClick={() => this.handleFilter(activeKey)}
                        style={{
                          margin: 0,
                          padding: '0 4px',
                          fontSize: '11px',
                        }}
                        color="secondary"
                        className="btn"
                      >
                        initial
                      </Button>
                    </span>
                    <span style={{ paddingLeft: '8px' }}>
                      <Input
                        type="select"
                        bsSize="sm"
                        value={
                          activeKey || this.state.settings?.[0]?.defkey || ''
                        }
                        onChange={(e) => this.handleFilter(e.target.value)}
                        style={{ display: 'inline-block', width: '200px' }}
                      >
                        {this.state.paramOptions.map((opt) => (
                          <option key={opt.key} value={opt.key}>
                            {opt.label}
                          </option>
                        ))}
                      </Input>
                    </span>
                  </div>
                  <div
                    onClick={this.toggle}
                    className="alignright timeseries small"
                  >
                    <i className="fa fa-calendar"></i>
                    <span style={{ paddingLeft: '8px', paddingRight: '16px' }}>
                      {this.state.timeInterval}
                    </span>
                  </div>
                </div>

                {/* <small> dataset</small> */}
              </CardHeader>
              {!this.state.hideModules.includes('graph') ? (
                <div className="graph">
                  {dataset !== null &&
                  settings !== null &&
                  dataset[0] &&
                  settings[0] &&
                  settings[0][activeKey] ? (
                    <div>
                      <AnimateHeight
                        duration={500}
                        height={this.state.height || 0}
                      >
                        <div style={{ float: 'right', display: 'block' }}>
                          <DateRangePicker
                            callback={(e) => this.callBack(e)}
                            visible={true}
                            hourselector={usStorage.hourselector || false}
                          />
                        </div>
                      </AnimateHeight>
                      <div style={{ clear: 'both' }}></div>

                      <StockChart
                        type="stockChart"
                        liveStarts={startTime}
                        dataset={dataset}
                        onSelectFilter={this.callbackStock}
                        normalize={false}
                        vtriphasic={this.state.vtriphasic}
                        DI_filter={this.state.DI_filter}
                        settings={settings[0][activeKey]}
                        filter={activeKey}
                        container="stock1"
                      />
                    </div>
                  ) : (
                    // <ProgressBar percentage={100}/>
                    <div className="insideGif">
                      <img alt="load" src={`/assets/gif/${Config.minigif}`} />
                    </div>
                  )}
                </div>
              ) : (
                <AnimateHeight duration={500} height={this.state.height || 0}>
                  <div style={{ float: 'right', display: 'block' }}>
                    <DateRangePicker
                      callback={(e) => this.callBack(e)}
                      visible={true}
                    />
                  </div>
                </AnimateHeight>
              )}
            </Card>
          </Col>
        </Row>
      </div>
    );
  }
}
//export default connect(mapStateToProps, mapDispatchToProps)(Forms)
export default Forms;
