import React, { Component } from 'react';
import socketIOClient from 'socket.io-client';
import AnimNumbers from '../modules/animnumbers';
import QR from './QR'
import _s from '../modules/localization'; 
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Config from '../components/config';
import tools from '../modules/tools';
//import Cryptr from 'cryptr';
import ReactHowler from 'react-howler'
import { CardHeader, Col, Row, Input} from 'reactstrap';
import Loading from '../modules/Loading';

//import { bold } from 'chalk';
// import { connect } from 'react-redux';
// import { getPayloadfromId } from '../../actions/';
// const mapStateToProps = state => ({...state})
const checkGSM = true;
const socket = socketIOClient(Config.socketURL);
const unitStored = (tools.getStorage('unit') || {}).idDevice;
// const id = unitStorage.idDevice.toString();
//const liveStarts = usStorage.liveStarts || Config.liveStarts || "00:00";
//console.log('unitStored',unitStored)

// https://www.the-qrcode-generator.com
// https://keebus.pro/setup?u=110010003es

const token = (tools.getStorage('user') || {}).token; //assign null to token if tools.getStorage('user') = null

let mainCount = 0;
let timer = 0;
let startTime = 0;
//const Loading = () => <div className='microGif'><img alt="gif" src={`/assets/gif/${Config.minigif}`}/></div>;

class Setup extends Component {

    state = {
      forcedInterval: false, collapse: true, basicElectric: null, live:null, settings: null, energy: [0,0], digital: 0, analog: [{k: "AI0",v: 0}], DI_filter: null,status: '',
      alarmClamp: false, fadeIn: true, idUnit: unitStored, dataset: null, company: '001', reload: false, height: 0, dbm: [{v: 0, k: "DBM"}], email: '', cn: 0,
      tm: parseInt(Date.now()/1000), lang: 'en', loading: true
    }

  componentWillMount(){
    //console.log('params',this.getUrlParameter());
    const params = this.getUrlParameter() || '';
    this.setState({idUnit: params.substring(0,9) || this.state.idUnit, tm: parseInt(params.substring(9,19)) || this.state.tm, lang: params.substring(19,21) || 'en'})
  }

  handleClick = async (param='BEE_1') => {
      const particle = await tools.interactWithParticle(this.state.settings[0].deviceID, 'config', param,1);
      if (!particle) {  
          toast.error(<div><span className="titletoast">Error</span>, BUZZER command has failed!</div>); 
      }else{ 
          toast.success(<div><span className="titletoast">Command for BUZZER succesful.</span></div>);
      }
  }


  getPlayMobile() {
    this.player.playing()
  }
 
  async checkConnectionStatus(settings){
      const particle = await tools.askProxyInsec(settings[0].deviceID);
      console.log('✅ checkConnectionStatus -> ',particle);
      this.setState({status: particle.connected, lastComm: particle.last_heard, 
          basicElectric: particle.connected ? this.state.basicElectric :
                    [{v: 0, k: "VL0"},
                      {v: 0, k: "IL0"},
                      {v: 0, k: "PW0"},
                      {v: 0, k: "PR0"},
                      {v: 0, k: "PA0"},
                      {v: 0, k: "PF0"}]  })
  }

  getUrlParameter(part='setup?') {
    return window.location.href.split(part)[1];
  }

  handleChange = (e) => {
      let newState = {};
      const value = e.target.value;
      const target = e.target.name;
      newState[target] = value;
      newState.evalid = tools.isValidEmail(value);
      this.setState(newState)
  }

  componentWillUnmount(){
    clearInterval(this.interval);
    socket.off();
  }
  // componentDidUpdate(previousProps, previousState) {
  //   const activeUnit = getPayloadfromId(this.props.reducer.result,'activeUnit');
  //   console.log('from redux hist', activeUnit);
  //   console.log(previousState.idUnit, activeUnit);
  //   if (activeUnit!==undefined && previousState.idUnit!==activeUnit[0]) this.mainMechanism(activeUnit[0])
  // }
  componentDidMount(){
    this.mainMechanism(this.state.idUnit)
  }
  
  mainMechanism(idUnit){
    console.log(idUnit)
   // this.mainMechanism(this.state.unit, false)
    if(token!==undefined) {
      document.getElementById('email').onkeydown = e =>{
        if(e.keyCode === 13){
            this.setState({cn: this.state.cn + 1})
        }
      }
    }
    _s.setLanguage(this.state.lang);
   
   // console.log('state',this.state);

    let alarmClamp = false;
     // alertify.set({ delay: 4000 });
    socket.emit('refresh',{'idDevice': idUnit });
   
    socket.on(idUnit, data => {
      console.log('socket UDP --> ',data)
    })

    
    socket.on('events', data => {
        //console.log('socket events --> ',data);
        if (data.event!==undefined) {
          if (this.state.alertsArr!==undefined && data.event.length > 2 && data.event.indexOf('eep')===-1 && data.event!=='COM') {
              console.log('data.event',data.event);
          }
        }
        this.requestLiveData()
        // console.log('read_cookie',read_cookie('filter'))
    })
     socket.on("liveDataMongo", data => {
       
        //  console.log('liveData ::::::::::: ',data);
          const settings = data.settings[0];
          const liveArr = [];
          const todayArr = [];
          if (Date.now() - timer > 1000) {  
            
           // console.log('liveDataMongo data settings[0] ------- ', settings)

            if (parseInt(mainCount)===0 && checkGSM && settings) this.checkConnectionStatus(data.settings)
            mainCount++;
            const todaysObj = data.todaystart[0];
            data.values.map(obj => liveArr[obj.k] = obj.v);
            if (data.todaystart[0]!==undefined && todaysObj.reads!==undefined) todaysObj.reads.map(obj => todayArr[obj.k] = obj.v);

            if (Date.now() - tools.timeToTS(data.timestamp) > 86400000) toast.error(<div><span className="titletoast">Warning: </span>DATA is older than 24 hours!</div>);
            const basicParams = ['IL0','VL0','PW0','PR0','PA0','PF0'];
            const basicElectric = data.values.filter(obj => basicParams.indexOf(obj.k)!== -1);

            const electricObj = [];
            basicElectric.forEach(b => electricObj[b.k] = b.v)

           // console.log('data.settings[0].defkey',settings.VL0.scale)
           //console.log('electricObj',electricObj)
           //console.log('basicElectric',basicElectric)
           if (electricObj.IL0) {
              if (electricObj.VL0/settings.VL0.scale > 210 && electricObj.IL0/settings.IL0.scale > 0.1 && electricObj.PW0 < 0) alarmClamp = true; else alarmClamp = false;             
              
              //console.log('set', settings)
              let dbm = data.values.filter( obj => ['DBM'].indexOf(obj.k)!== -1);
              if (dbm[0]===undefined) dbm = [{k: "DBM",v: 0}];
              // console.log('settings start ',data.settings[0]);
              data.settings['cnt'] = Date.now(); 
              timer = Date.now();
              //console.log(alarmClamp);
              if (alarmClamp) toast.error(<div><span className="titletoast">Problem: </span>the clamp must be inverted.</div>);

              this.setState({ basicElectric, settings: data.settings, alarmClamp, energy: [liveArr['KW0'],liveArr['KR0']], dbm, company: idUnit.substr(2, 3), idUnit,  
                energyToday: [liveArr['KW0'] - todayArr['KW0'] || 0, liveArr['KR0']-todayArr['KR0']], lastComm: data.timestamp, live: liveArr, loading: false })
              }  
           }
     })
     this.interval = setInterval(() => this.requestLiveData(), 20000);
    }
 
   requestLiveData(unit=this.state.idUnit){
      //console.log('------> requestLiveData: ',unit)
      if (Date.now() - startTime > 9000) {  socket.emit('requestLiveData',{'idDevice':unit, socketLink: Math.floor(Math.random() * 1e10) }); startTime = Date.now() } 
  }

  render() {
    const { basicElectric, settings, dbm } = this.state; 
    const signaln = [90,80,72,60,54];
    const signalw = ['one','two','three','four','five'];
    let s = 0;

    signaln.forEach( (item, i) => { if (Math.abs(dbm[0].v) < item)  s = i });
    let signal = signalw[s];
    return (
      <>
      <div className="animated fadeIn live" onTouchStart={()=>this.getPlayMobile}>
        
       <ToastContainer closeButton={false} hideProgressBar={true} />
       {this.state.alarmClamp ? <ReactHowler src='https://keebus.pro/alarm.mp3' loop={true} playing={true} /> : null }
       { basicElectric && 
        <Row>
            <Col>
              <CardHeader className="strech"> 
                  <strong>Power</strong>
                  <small> electrical</small>
                </CardHeader>
                
                <div className="chart-wrapper p95">
                  {!this.state.loading ? 
                      <AnimNumbers showUnits={true} initial="16" forcedStyle="animmobile col-6" settings={settings} wrong={this.state.alarmClamp} live={basicElectric} /> 
                      : 
                      <div style={{width:'10px',margin: '2em auto'}}><Loading/></div>
                  }
                </div>

            </Col> 
         </Row> }
        
        { this.state.alarmClamp ? 
          <Row>
              <Col xs='1'></Col>
              <Col className='invertedClamp'>The position of the clamp is wrong and must be inverted.</Col>
              <Col xs='1'></Col>
          </Row>
          : null }
          <CardHeader className="strech" style={{marginBottom: '10px'}}>Connection</CardHeader>
          <Row className='p95'>
              
              <Col xs='4'>
                    <div className="iconled" style={{marginTop:'20px'}}><span className={`ledconn ${this.state.status}`}></span></div>
              </Col>
              <Col xs="4">
                    <div className={`signal-bars mt1 sizing-box ok ${signal}-bars`} title={`${dbm[0].v}dB`}>
                        <div className="first-bar bar"></div>
                        <div className="second-bar bar"></div>
                        <div className="third-bar bar"></div>
                        <div className="fourth-bar bar"></div>
                        <div className="fifth-bar bar"></div>
                    </div>
                </Col>
                <Col xs="4">
                    <p style={{color:'#20a9fb', fontSize: '22px', marginTop: '10px'}} className="center"><b>{dbm[0].v}</b><span className="dbm">dbm</span></p>
                </Col>
               
        </Row>
        <Row>
         { this.state.energy[0]!==undefined ? 
          <Col sm="6">
              <CardHeader className="strech">
                Energy
              </CardHeader>
             <Row className="lcd bklcd">
                <Col className="ecard">
                    { settings!==null ?
                    <ul className='energy lcd'>
                        <li id="AI6">
                        <span className="pactive">
                          {this.state.energy[0]!==undefined ? Math.round(10 * this.state.energy[0]/settings[0]['KW0'].scale) /10 : 0}
                        </span>
                        <span className="light">&nbsp;&nbsp;kWh</span></li>
                    </ul> 
                   : null}
                </Col>
              </Row>         
            </Col> 
            : 
                null
            }
        <Col sm="6">
            <CardHeader className="strech">
                Test buzzer
            </CardHeader>
            <Row>
                <Col style={{paddingTop:'10px',minHeight: '56px', textAlign: 'center'}}>
                <span className='btn-push test' onClick={() => this.handleClick('BEE_3')}><b>
                      {this.state.waitingTest ? <span className="spinner-border spinner-border-sm" style={{marginLeft:'12px',marginRight:'12px'}} role="status" aria-hidden="true"></span> : 'test' } </b></span> 
                </Col>
                
            </Row>
        </Col>

        </Row>  
        <Row>         
          <Col>
              <CardHeader className="strech">
                QR
              </CardHeader>
              </Col>
            </Row>  
        <Row>
                <Col sm='6' className={`center ${token!==undefined ? 'effect' : ''} ${this.state.evalid ? 'on' : 'off'}`} style={{ cursor: 'pointer', margin: '0 auto', width: '200px', paddingTop: '20px'}}>
                    <QR token={token} email={this.state.email} cn={this.state.cn} id={this.state.idUnit} tm={this.state.tm} lang={this.state.lang}/>
                </Col> 
             {token!==undefined ? 
                <Col xs='12' sm='6' className='center'>
                     <Input style={{ fontWeight: 'bold', color: 'navy', margin: '0 auto', width: '90%', marginTop: '20px'}} placeholder="email to" type="text" id="email" name="email" onChange={this.handleChange} value={this.state.email}/>
                </Col>  : null }
        </Row>  
        
                
      </div>
      </>
    )
  }
}
//export default connect(mapStateToProps, null)(Power); //only reading from reducer
export default Setup