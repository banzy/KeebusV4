import React, { Component } from 'react';
import socketIOClient from 'socket.io-client';
import axios from 'axios';
import AnimatedNumber from 'react-animated-number';
import { contextHOC } from '../components/hooksHOC'; //OK!
import Config from '../components/config';
import tools from '../modules/tools';
import Maths from '../modules/maths';
import { ButtonGroup, Card, CardBody, Col, Row } from 'reactstrap';
import Loading from '../modules/Loading';
// import { concatSeries } from 'async';

// import { connect } from 'react-redux';
// import { setObject, getPayloadfromId } from '../../actions/';

// const mapDispatchToProps = dispatch => ({
//   setObject: (p) => dispatch(setObject(p))
// })
// const mapStateToProps = state => ({...state})
let interval;

const regrKeys = ['FS1', 'FS2', 'FS3', 'FS4', 'CN1', 'CN2', 'CN3', 'CN4'];
//const loadgifs = ['circle80.gif','keebuspower.gif','cutround80.gif','91.gif','progress96.gif','bars.gif'];
const socket = socketIOClient(Config.socketURL);
// const sessCompany = tools.getKeyfromStorage('user','company');
//console.log('sessCompany',sessCompany)

const LoadingHard = () => (
  <div className="centered">
    <Loading />
    <div className="contprog">
      <div className="progressLoad mono"></div>
    </div>
    <br />
  </div>
);

class Dashboard extends Component {
  state = {
    debug: false,
    dropdownOpen: false,
    modal: false,
    company: this.props.global.user.company || 0,
    nounits: true,
    radioSelected: 2,
    units: null,
    active: null,
    lencol: 4,
    user: tools.getStorage('user'),
  };

  componentDidMount() {
    // console.log('cookie filter',read_cookie('filter'));
    //avoid error when history back

    window.onpopstate = () => (window.location.href = '/dashboard');
    this.update();

    //   //temp
    //   socket.emit('refresh',{'id': '001' });
    //  // socket.emit('refresh',{'idDevice': '110010003' });
    //   socket.on('events', data => {
    //     console.log('socket events --> ',data);
    //   })

    const cacheUnits = tools.getStorage('cacheUnits');
    if (cacheUnits) console.log(Date.now() - cacheUnits.time);
    socket.on('response', async (data) => {
      // custom order if true at user's collection
      tools.getStorage('user').customOrder &&
        tools.sortObjectsbyKey(data, 'customOrder');
      //console.log('data ::::',data);
      if (
        cacheUnits &&
        Date.now() - cacheUnits.time < Config.dashboard_refresh
      ) {
        console.log(':::::: from cache');
        this.setState({
          nounits: false,
          units: cacheUnits.units,
          lencol: cacheUnits.units.length > 8 ? 3 : 4,
        });
      } else {
        if (data[0].idDevice) {
          //console.log(':::::: NOT cache');
          const listUnits = [];
          //this.requestUnits(); //ok too
          this.getCoefs((arrFS) => {
            data.forEach((u, k) => {
              const coefObj =
                tools.objectFromId(arrFS, u.idDevice, 'idDevice')[0] || [];
              u.prounits = coefObj.prounits || '';
              u.coef = coefObj.coef || null;
              listUnits.push([u.idDevice, u.idUnit]);
            });
            tools.setStorage('listUnits', listUnits);
            tools.setStorage('cacheUnits', { time: Date.now(), units: data });
            this.setState({
              nounits: false,
              units: data,
              lencol: data.length > 8 ? 3 : 4,
            });
          });
        }
      }
    });

    interval = setInterval(() => this.update(), Config.dashboard_refresh);
  }

  //  async requestUnits(){  //ok too
  //   const units = await axios.post(`${Config.serverURL}/api/unitsgrid`,{c: this.state.company })
  //      .then(res => res.data)
  //      .catch(error=> console.log(error))
  //    console.log('units',units)
  // }

  getCoefs(cb) {
    const obj = {
      collection: 'widgets',
      query: {
        idDevice: { $regex: `^[0-9]{2}${this.state.company}`, $options: 'i' },
      },
      projection: { _id: 0 },
      sort: { idDevice: 1 },
      limit: 4,
    };
    const axiosConfig = {
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        Authorization: tools.getKeyfromStorage('user', 'token'),
      },
    };

    axios
      .post(`${Config.serverURL}/recordsAuth`, obj, axiosConfig)
      .then((res) => {
        if (res.data !== false) {
          const arrFS = [];
          res.data.forEach((item) => {
            Object.entries(item).forEach((a) => {
              if (a[0] === 'FS1' || a[0] === 'FS2') {
                if (a[1].coef !== undefined)
                  arrFS.push({
                    idDevice: item.idDevice,
                    prounits: a[1].prounits,
                    coef: a[1].coef,
                  });
              }
            });
          });
          //console.log('arrFS',arrFS)
          cb(arrFS);
        } else {
          sessionStorage.removeItem('user');
          sessionStorage.removeItem('unit');
          window.location.href = '/login';
        }
      })
      .catch((error) => console.log(error));
  }

  getUnitBoard(unit) {
    const thisunit = this.state.units.filter((item) => item.idDevice === unit);
    if (
      this.state.user.line &&
      thisunit[0].idUnit.indexOf(this.state.user.line) === -1
    )
      return;
    // console.log('thisunit',thisunit[0]);
    //localStorage.setItem('idUnit', unit.toString());
    //localStorage.setItem('idName', thisunit[0].idUnit);
    // sessionStorage.setItem('unit', JSON.stringify(thisunit[0]));
    tools.setStorage('unit', thisunit[0]);
    tools.setStorage('activeUnit', [thisunit[0].idDevice, thisunit[0].idUnit]);

    const stateToPass = [];
    const redirect_to = this.state.user.line ? '/stops' : '/forms';

    if (this.props.location.state !== undefined) {
      stateToPass.push(this.props.location.state[0]);
      stateToPass.push({ unit: thisunit[0] });
      //console.log('ToPass--',stateToPass)
      this.props.history.push({
        pathname: redirect_to,
        state: stateToPass,
      });
    } else {
      window.location.href = redirect_to;
    }
  }

  update() {
    // console.log('refresh');
    socket.emit('refcompany', { company: this.state.company });
  }

  componentWillUnmount() {
    clearInterval(interval);
    socket.disconnect();
  }

  toggle = () => {
    this.setState({ dropdownOpen: !this.state.dropdownOpen });
  };

  onRadioBtnClick = (radioSelected) => {
    this.setState({ radioSelected: radioSelected });
  };

  render() {
    // console.log(this.state)
    return (
      <div className="animated fadeIn dashboard">
        {/* <ObjectView/> <CommInfo/> */}
        <Row>
          {this.state.units !== null ? (
            this.state.units.map((unit, i) => (
              <Col xs="12" sm="6" lg={this.state.lencol} key={i}>
                {/* { console.log('unit',JSON.stringify(unit)) } */}
                {/* <Link to={`/forms/${unit.idDevice}`} style={{ textDecoration: 'none' }}> */}

                <Card
                  onClick={() => this.getUnitBoard(unit.idDevice)}
                  className={`text-white bg-${
                    parseFloat(unit.lastValues.key) === 0 ||
                    (this.state.user.line &&
                      unit.idUnit.indexOf(this.state.user.line) === -1) ||
                    Date.now() -
                      1000 * tools.getUnixTimeObjectId(unit.lastValues._id) >
                      3 * 24 * 60 * 60 * 1000
                      ? 'gray'
                      : 'blueon'
                  } clickable`}
                >
                  {/* onClick={() => this.getUnitBoard(unit.idDevice)}> */}
                  <CardBody className="pb-0">
                    {/* <ButtonGroup className="float-right clickable" onClick={() => this.getUnitBoard(unit.idDevice,unit.defkey)}>  */}
                    <ButtonGroup className="float-right">
                      <div className={`icon ic-${unit.usage}`}></div>
                    </ButtonGroup>
                    {unit.company !== '016' && (
                      <div className="text-value">
                        <h1>
                          <AnimatedNumber
                            style={{ fontWeight: 'bold', color: 'white' }}
                            duration={1200}
                            frameStyle={(perc) =>
                              perc === 100 ? {} : { opacity: 0.6 }
                            }
                            stepPrecision={0}
                            formatValue={(n) =>
                              `${
                                Math.round(
                                  (100 * n) / parseInt(unit.defscale)
                                ) / 100
                              }`
                            }
                            value={
                              unit.coef !== null &&
                              unit.coef !== undefined &&
                              regrKeys.includes(unit.defkey)
                                ? Maths.regrsLinear(
                                    unit.lastValues.key,
                                    unit.coef
                                  )
                                : unit.lastValues.key
                            }
                          />
                          <span
                            style={{ textDecoration: 'none', color: 'white' }}
                            className="m4"
                          >
                            {regrKeys.includes(unit.defkey)
                              ? unit.prounits
                              : unit.defunit}
                          </span>
                          {unit.usage !== 'rpm' &&
                            unit.coef !== null &&
                            unit.coef &&
                            regrKeys.includes(unit.defkey) && (
                              <span
                                className="m4 op40"
                                style={{ paddingLeft: '10px' }}
                              >
                                {' '}
                                {unit.lastValues.key}
                                {unit.defunit}
                              </span>
                            )}
                        </h1>
                      </div>
                    )}
                    {unit.company === '016' &&
                      (unit.lastValues.TC !== undefined ||
                        unit.lastValues.HM !== undefined) && (
                        <div
                          className="text-value"
                          style={{ marginTop: '1em' }}
                        >
                          {unit.lastValues.TC !== undefined && (
                            <h1
                              style={{
                                fontSize: '2.5rem',
                                marginBottom: '0.5rem',
                              }}
                            >
                              <AnimatedNumber
                                style={{ fontWeight: 'bold', color: 'white' }}
                                duration={1200}
                                frameStyle={(perc) =>
                                  perc === 100 ? {} : { opacity: 0.6 }
                                }
                                stepPrecision={1}
                                formatValue={(n) => `${n.toFixed(1)}`}
                                value={unit.lastValues.TC}
                              />
                              <span
                                style={{
                                  textDecoration: 'none',
                                  color: 'white',
                                }}
                                className="m4"
                              >
                                °C
                              </span>
                            </h1>
                          )}
                          {unit.lastValues.HM !== undefined && (
                            <h1 style={{ fontSize: '2.5rem' }}>
                              <AnimatedNumber
                                style={{ fontWeight: 'bold', color: 'white' }}
                                duration={1200}
                                frameStyle={(perc) =>
                                  perc === 100 ? {} : { opacity: 0.6 }
                                }
                                stepPrecision={1}
                                formatValue={(n) => `${n.toFixed(1)}`}
                                value={unit.lastValues.HM}
                              />
                              <span
                                style={{
                                  textDecoration: 'none',
                                  color: 'white',
                                }}
                                className="m4"
                              >
                                %
                              </span>
                            </h1>
                          )}
                        </div>
                      )}
                    <div className="m12">
                      {unit.idUnit}{' '}
                      <span className="m6 op20">{unit.idDevice}</span>
                    </div>
                  </CardBody>
                  <div
                    className="chart-wrapper px-4"
                    style={{
                      height: '50px',
                      padding: '1em',
                      textAlign: 'right',
                    }}
                  >
                    <span className="opacity55">
                      {tools.dateAndHour(Date.now())[0] !==
                      tools.dateAndHour(
                        1000 * tools.getUnixTimeObjectId(unit.lastValues._id)
                      )[0]
                        ? tools.dateAndHour(
                            1000 *
                              tools.getUnixTimeObjectId(unit.lastValues._id)
                          )[0]
                        : 'today'}
                      &nbsp;
                    </span>
                    {
                      tools.dateAndHour(
                        1000 * tools.getUnixTimeObjectId(unit.lastValues._id)
                      )[1]
                    }
                  </div>
                  {/* <p style={{ fontSize: '48px' }}>width: {this.props.width}</p> */}
                  {/* <p>c: { JSON.stringify(this.props.global.user.company) }</p>  */}
                </Card>
              </Col>
            ))
          ) : !this.state.debug ? (
            <LoadingHard />
          ) : (
            <div style={{ width: '100%' }}>
              <br />
              <br />
              <p style={{ textAlign: 'center' }}>No units</p>
            </div>
          )}
          {/* <Minredux/> */}
        </Row>
      </div>
    );
  }
}

export default contextHOC(Dashboard);

//export default connect(mapStateToProps, mapDispatchToProps)(Dashboard);
