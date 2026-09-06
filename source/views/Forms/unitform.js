import React, { Component } from 'react';
import socketIOClient from 'socket.io-client';
import { SketchPicker } from 'react-color';
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  Col,
  FormGroup,
  Label,
  Row,
  Input,
  InputGroup,
  InputGroupText,
} from 'reactstrap';
import async from 'async';
// import classNames from 'classnames';
import { AppSwitch } from '@coreui/react';
import tools from '../modules/tools';
// import axios from 'axios';
import Config from '../components/config';
//import { timingSafeEqual } from 'crypto';
import { toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
//const HOST = 'https://keebus.co';
const HOST = Config.serverURL;
const socket = socketIOClient(Config.socketURL);

// const alertify = window.alertify;
const askEEP = true;
const liveButtons = false;

class Unitform extends Component {
  state = {
    collapse: true,
    fadeIn: true,
    returnEEP: false,
    timeout: 300,
    toggleAdv: false,
    unit: this.props.unit,
    key: this.props.param,
    testExit: this.props.testExit || false,
    idDevice: this.props.id,
    color: this.props.settings.color,
    comment: '',
    enabled: true,
    comm1: false,
    comm2: false,
    comm3: false,
    max: 0,
    errorOnThershold: false,
    duration: 0,
    asyncResult: null,
    rangeMin: this.props.settings.min / this.props.settings.scale,
    rangeMax: this.props.settings.max / this.props.settings.scale,
  };

  async componentDidMount() {
    // alertify.set({ delay: 4000 });
    // tools.getDataFromQuery(`${HOST}/getsingle/?c=alerts&q={idDevice:${this.state.unit},key:${this.state.key}}`, data => { //old
    //  let data = this.props.settings.alert;

    this.checkSocket();
    socket.emit('refresh', { idDevice: this.state.unit });

    console.log('props unitform', this.props);
    const data = this.props.settings.alert;
    //   console.log('data',this.props.settings);
    // console.log('alertparams',datalert);
    if (data.operative !== false) {
      this.setState({
        comment: data.comment,
        enabled: parseInt(data.enabled) === 1 ? true : false,
        comm1: data.ways.substr(0, 1) === '1' ? true : false,
        comm2: data.ways.substr(1, 1) === '1' ? true : false,
        comm3: data.ways.substr(2, 1) === '1' ? true : false,
      });
    } else {
      this.setState({ alertexist: false });
    }
    if (askEEP) {
      console.log({ arg: `${this.state.key}_` });

      const particleResp = await tools.interactWithParticle(
        this.state.idDevice,
        'config',
        `${this.state.key}_`
      );
      if (!particleResp) {
        this.setState({ errorOnThershold: true, returnEEP: true });
      } else {
        this.setState({ max: particleResp, returnEEP: true });

        // Update database with EEPROM value
        const eepromUpdate = {
          collection: 'alerts',
          select: { idDevice: this.state.unit, key: this.state.key },
          data: { eeprom: particleResp },
        };
        tools.postData(`${HOST}/updateRecord/`, eepromUpdate, (res) => {
          console.log('EEPROM value saved to DB:', res);
          // Trigger refresh to update the UI immediately
          socket.emit('requestLiveData', {
            idDevice: this.state.unit,
            socketLink: Math.floor(Math.random() * 1e10),
          });
        });
      }

      //old system
      // axios.post(`${Config.particleAPI}/${this.state.idDevice}/setEvents/?access_token=${Config.token}`, {arg:`${this.state.key}_`})
      //   .then(res => {
      //     console.log('setEvents ->',res.data)
      //   })
      //   .catch(error => {
      //     console.log(error.response)
      // })
    }
  }

  checkSocket() {
    socket.on('events', (data) => {
      // console.log(':::: unitform events :::::::: --> ',data);
      //if (data.event.indexOf('eep')===-1 && data.event.toLowerCase()!='com' && data.event.length > 2)
      if (data.event) {
        let des = data.event.toLowerCase();
        if (des.indexOf('eep_') !== -1) {
          const arr = ['t', 'd', 'l', 'h'];
          const thr = {}; //store values in object
          arr.forEach((entry) => {
            let sparr = des.split(entry);
            thr[entry] = sparr[1];
            des = sparr[0];
            if (entry === 't') sparr[1] = sparr[1] / 60;
            if (isNaN(sparr[1])) sparr[1] = 100;
          });
          if (data.event.toLowerCase().indexOf('t') === -1) thr.t = 3600;
          // console.log(thr);
          this.setState({ max: thr.h, duration: thr.t / 60, returnEEP: true });
        }
      }
    });
  }

  handleChangeComplete = (clr) => {
    this.setState({ color: clr.hex });
  };

  componentWillUnmount() {
    socket.off('events');
  }
  toggle = () => {
    //this.setState({ collapse: !this.state.collapse })
    this.handleSubmit(0);
  };

  async testEvents(key) {
    this.setState({ testExit: false });
    const particleResp = await tools.interactWithParticle(
      this.state.idDevice,
      'config',
      `${key}_TEST`
    );
    if (particleResp) {
      toast.success(
        <div>
          <span className="titletoast"> </span> Test EVENT sent:{' '}
          <b>{this.state.comment}</b>
        </div>
      );
    } else {
      toast.error(
        <div>
          <span className="titletoast"> Error </span> on test on event:{' '}
          <b>{this.state.comment}</b>
        </div>
      );
    }
    this.setState({ testExit: true });
  }

  handleSubmit = (e, m = false) => {
    console.log('m', m);
    if (parseInt(e) !== 0) {
      //let enabled, comm1, comm2, comm3;
      const { enabled, comm1, comm2, comm3, rangeMin, rangeMax } = this.state;
      // const { rangeMin, rangeMax } = this.state;
      //  if (m!==undefined) { if (e=='enabled') enabled = m; else if (e=='comm1') comm1 = m; else if (e=='comm2') comm2 = m; else if (e=='comm3') comm3 = m;  }
      let formData = {
        comment: this.state.comment,
        enabled: enabled ? 1 : 0,
        ways: (comm1 ? '1' : '0') + (comm2 ? '1' : '0') + (comm3 ? '1' : '0'),
      };
      const dataw = JSON.parse(JSON.stringify(this.props.settings));
      delete dataw.alert;
      if (rangeMin !== '' && !isNaN(rangeMin) && rangeMin < rangeMax)
        dataw['min'] = rangeMin * this.props.settings.scale;
      if (rangeMax !== '' && !isNaN(rangeMax) && rangeMin < rangeMax)
        dataw['max'] = rangeMax * this.props.settings.scale;
      dataw['color'] = this.state.color;
      console.log('dataw', dataw);

      const partial = {};
      partial[this.state.key] = dataw;

      const obj = {
        collection: 'alerts',
        select: { idDevice: this.state.unit, key: this.state.key },
        data: formData,
      };
      const objw = {
        collection: 'widgets',
        select: { idDevice: this.state.unit },
        data: partial,
      };

      async.series(
        [
          (callback) => {
            if (!this.state.toggleAdv) {
              tools.postData(`${HOST}/updateRecord/`, obj, (res) => {
                this.props.handleOn(this.props.param, formData.enabled); // ==1 ? true : false);
                callback(null, res.updated);
              });
            } else {
              callback(null, 0);
            }
          },
          (callback) => {
            if (this.state.toggleAdv) {
              tools.postData(`${HOST}/updateRecord/`, objw, (res) => {
                console.log('widgets', res);
                this.props.handleOn(
                  this.props.param,
                  `${this.state.color}_${this.state.key}`
                );
                // this.props.handleStatus(true);
                callback(null, res.updated);
              });
            } else {
              callback(null, 0);
            }
          },
          async (callback) => {
            if (askEEP && !this.state.toggleAdv && m === false) {
              try {
                if (parseInt(this.state.max) !== 0) {
                  // First, store the threshold value in device EEPROM using config
                  const configResp = await tools.interactWithParticle(
                    this.state.idDevice,
                    'config',
                    `${this.state.key}_${this.state.max}`
                  );
                  console.log('Config stored:', configResp);
                  callback(null, configResp);
                } else {
                  this.props.handleStatus(false);
                  callback(null, 0);
                }
              } catch (e) {
                console.log(e);
                callback(null, 0);
              }
            } else {
              callback(null, 0);
            }
          },
          async (callback) => {
            if (askEEP && !this.state.toggleAdv && m === false) {
              try {
                if (
                  parseInt(this.state.max) !== 0 &&
                  parseInt(this.state.duration) !== 0
                ) {
                  //const particle = await tools.askProxy(this.state.idDevice,'setEvents',`${this.state.key}_H${this.state.max}L0D0T${60*this.state.duration}`) // IL0_H5L0D0T3600
                  const particle = await tools.interactWithParticle(
                    this.state.idDevice,
                    'setEvents',
                    `${this.state.key}_H${this.state.max}L0D0T${
                      60 * this.state.duration
                    }`
                  ); // IL0_H5L0D0T3600
                  callback(null, particle);
                } else {
                  callback(null, 0);
                }
              } catch (e) {
                console.log(e);
                callback(null, 0);
              }
            } else {
              callback(null, 0);
            }
          },
        ],
        (err, results) => {
          console.log('results', results);
          if (m === false) {
            // Update database with new EEPROM value after submit
            if (
              askEEP &&
              !this.state.toggleAdv &&
              parseInt(this.state.max) !== 0
            ) {
              const eepromUpdate = {
                collection: 'alerts',
                select: { idDevice: this.state.unit, key: this.state.key },
                data: { eeprom: this.state.max },
              };
              tools.postData(`${HOST}/updateRecord/`, eepromUpdate, (res) => {
                console.log('EEPROM value updated in DB:', res);
                // Trigger refresh to update the UI immediately
                socket.emit('requestLiveData', {
                  idDevice: this.state.unit,
                  socketLink: Math.floor(Math.random() * 1e10),
                });
              });
            }
            this.props.handleStatus(true);
          }
        }
      );
    } else {
      this.props.handleStatus(null);
    }
  };

  toggleFade = () => {
    this.setState((prevState) => {
      return { toggleAdv: !prevState };
    });
  };
  openAdvanced() {
    this.setState({ toggleAdv: !this.state.toggleAdv });
  }
  handleSwitch(e) {
    // console.log(e);
    this.setState({ [e]: !this.state[e] });
    console.log(this.state[e]);
  }

  handleChange = (e) => {
    let newState = {};
    const value =
      e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    newState[e.target.name] = value;
    if (e.target.name === 'comm2' && e.target.checked)
      toast.warning(
        <div>
          <span className="titletoast"> </span>The <b>SMS</b> might have a cost!
        </div>
      );
    console.log(e.target.name, value);
    //  if (e.target.name=='rangeMin' || e.target.name=='rangeMax') value = value * this.props.settings.scale;
    this.setState(newState);
    if (
      liveButtons &&
      e.target.type === 'checkbox' &&
      this.props.dynamicUpdate
    ) {
      this.handleSubmit(e.target.name, value);
      toast.info(
        <div>
          <span className="titletoast"> </span> Alert settings UPDATED
        </div>
      );
    }
  };

  render() {
    // const {setprops} = this.props.settings;
    return (
      <div className="animated fadeIn">
        {/* <ToastContainer /> */}
        {/* { <div>{JSON.stringify(this.props.settings)}</div> }  */}
        {this.state.alertexist !== false ? (
          <Card className="form">
            <CardBody>
              {!this.state.toggleAdv ? (
                <div className="animated fadeIn">
                  <FormGroup style={{ padding: '0 6px', textAlign: 'left' }}>
                    <Row onClick={this.toggle} className="clickable">
                      <Col xs="10">
                        <Label htmlFor="company">
                          <b>Settings</b>
                        </Label>
                      </Col>
                      <Col xs="2 right">
                        <h4>
                          <b>x</b>
                        </h4>
                      </Col>
                    </Row>
                    <Input
                      type="text"
                      id="comment"
                      name="comment"
                      placeholder=""
                      onChange={this.handleChange}
                      value={this.state.comment}
                    />
                  </FormGroup>
                  <Row className="paddingBotom10">
                    {/* <Col xs="2 offset-md-1 right">
                      <Label htmlFor="on">ON</Label>
                  </Col> */}
                    <Col sm="5 left">
                      {/* <label className="switch switch-pill switch-primary paddingTop10">
                       <input type="checkbox" className="switch-input" id="enabled" name='enabled' onChange={this.handleChange} checked={this.state.enabled} />
                        <span className="switch-slider"></span>
                  </label>  */}
                      <AppSwitch
                        className="mx-2 switch-label paddingTop20"
                        size="lg"
                        data-checked="On"
                        data-unchecked="Off"
                        variant="pill"
                        color="warning"
                        id="enabled"
                        name="enabled"
                        onChange={this.handleChange}
                        checked={this.state.enabled}
                      />
                    </Col>

                    <Col sm="7">
                      {this.state.returnEEP ? (
                        //  this.state.testExit===false ?
                        //       <button className="btn btn-primary" type="button" disabled>
                        //       <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                        //     </button>
                        //     :
                        //     <Button color="primary"  onClick={() => this.testEvents(this.state.key)} className="btn-primary">test</Button>

                        <span
                          className="btn-push test"
                          style={{ fontWeight: '200', padding: '5px 8px' }}
                          onClick={() => this.testEvents(this.state.key)}
                        >
                          <b>
                            {!this.state.testExit ? (
                              <span
                                className="spinner-border spinner-border-sm"
                                style={{
                                  marginLeft: '2px',
                                  marginRight: '2px',
                                }}
                                role="status"
                                aria-hidden="true"
                              ></span>
                            ) : (
                              'test'
                            )}
                          </b>
                        </span>
                      ) : null}
                    </Col>
                  </Row>

                  {/* now with global notification Settings */}

                  {/* <Row style={{padding:'20px 12px 0 12px', backgroundColor: 'rgb(249, 249, 249)'}}>
                  <Col xs="4">
                  <FormGroup>
                      <Label htmlFor="email">email</Label>
                       <AppSwitch className={'mx-2 paddingTop20'} size={'sm'} variant={'pill'} color={'info'} id="comm1" name='comm1' onChange={this.handleChange} checked={this.state.comm1} />
                    </FormGroup>
                  </Col>
                  <Col xs="4">
                  <FormGroup>
                      <Label htmlFor="sms">sms </Label>
                       <AppSwitch className={'mx-2'} size={'sm'} variant={'pill'} color={'success'} id="comm2" name='comm2' onChange={this.handleChange} checked={this.state.comm2} />
                    </FormGroup>
                  </Col>
                  <Col xs="4">
                  <FormGroup>
                      <Label htmlFor="push">push</Label>
                       <AppSwitch className={'mx-2'} size={'sm'} variant={'pill'} color={'info'} id="comm3" name='comm3' onChange={this.handleChange} checked={this.state.comm3} />
                    </FormGroup>
                  </Col>
                </Row>  */}
                </div>
              ) : null}

              {this.state.returnEEP && !this.state.toggleAdv ? (
                <div>
                  <Row className="center margintop10">
                    <span className="mini">Device paramaters</span>
                  </Row>

                  {!this.state.errorOnThershold ? (
                    <Row>
                      <FormGroup
                        row
                        className="my-0 animated fadeIn"
                        style={{ padding: '0px 8px 0 8px' }}
                      >
                        <Col xs="6">
                          <span className="micro">Thr.MAX</span>
                          <Input
                            style={{ marginLeft: '8px' }}
                            type="number"
                            id="max"
                            placeholder=""
                            name="max"
                            onChange={this.handleChange}
                            value={this.state.max}
                          />
                        </Col>
                        <Col xs="6">
                          <span className="micro">Delay,mins</span>{' '}
                          <Input
                            style={{ marginLeft: '8px' }}
                            type="number"
                            id="duration"
                            placeholder=""
                            name="duration"
                            onChange={this.handleChange}
                            value={this.state.duration}
                          />
                        </Col>
                      </FormGroup>
                    </Row>
                  ) : (
                    <Row>
                      <FormGroup
                        row
                        className="my-0 animated fadeIn"
                        style={{ padding: '0px 8px 0 8px' }}
                      >
                        <Col
                          style={{
                            color: 'red',
                            fontSize: '.8em',
                            padding: '12px',
                          }}
                        >
                          <div style={{ textAlign: 'center' }}>
                            Error getting values form device
                          </div>
                        </Col>
                      </FormGroup>
                    </Row>
                  )}
                </div>
              ) : (
                !this.state.returnEEP && (
                  <div className="miniGif">
                    <div className="mini">
                      <i>Contacting device...</i>
                    </div>
                    <img alt="load" src={`/assets/gif/${Config.onwhitegif}`} />
                  </div>
                )
              )}

              {this.state.toggleAdv ? (
                <div>
                  <Row
                    className="animated fadeIn"
                    style={{ padding: '0px 12px 0 12px' }}
                  >
                    <Col>Gauge options</Col>
                  </Row>
                  <Row>
                    <Col className="micro paddingtop">Range</Col>
                  </Row>
                  <Row>
                    <Col md="6">
                      <InputGroup>
                        <InputGroupText>
                          <i className="fa fa-sort-desc"></i>
                        </InputGroupText>
                        <Input
                          type="number"
                          id="rangeMin"
                          name="rangeMin"
                          className="microlink"
                          onChange={this.handleChange}
                          value={this.state.rangeMin}
                        />
                      </InputGroup>
                    </Col>
                    <Col md="6">
                      <InputGroup>
                        <InputGroupText>
                          <i className="fa fa-sort-asc"></i>
                        </InputGroupText>
                        <Input
                          type="number"
                          id="rangeMax"
                          name="rangeMax"
                          className="microlink"
                          onChange={this.handleChange}
                          value={this.state.rangeMax}
                        />
                      </InputGroup>
                    </Col>
                  </Row>

                  <Row>
                    <div className="center margintop20">
                      <SketchPicker
                        color={this.state.color}
                        onChangeComplete={this.handleChangeComplete}
                      />
                    </div>
                  </Row>
                  <Row>
                    <Col className="micro margintop20">Color</Col>
                  </Row>
                  <Row>
                    <Col className="center margintop10">
                      <InputGroup>
                        <InputGroupText>
                          <i className="fa fa-crosshairs"></i>
                        </InputGroupText>
                        <Input
                          type="text"
                          id="color"
                          name="color"
                          className="microlink"
                          readOnly
                          value={this.state.color}
                        />
                      </InputGroup>
                    </Col>
                  </Row>
                </div>
              ) : null}
            </CardBody>
            <CardFooter>
              <Row>
                <div className="col-6 left">
                  <span
                    className="microlink"
                    title="Gauge options"
                    onClick={() => this.openAdvanced()}
                  >
                    <h4>
                      <i className="fa fa-cog gray"></i>
                    </h4>
                  </span>
                </div>
                <div className="col-6 right">
                  <Button
                    type="button"
                    size="sm"
                    color="warning"
                    onClick={this.handleSubmit}
                  >
                    <i className="fa"></i> Submit
                  </Button>
                </div>
              </Row>
            </CardFooter>
          </Card>
        ) : (
          <Card onClick={this.toggle}>
            <p className="clickable">
              <br />
              alarm not defined
            </p>
          </Card>
        )}
      </div>
    );
  }
}
// https://www.w3schools.com/icons/icons_reference.asp

export default Unitform;
