import React, { Component } from 'react';
import axios from 'axios';
import tools from '../modules/tools';
import Config from '../components/config';
import { Row, Col } from 'reactstrap';
// import { controllers } from 'chart.js';
// const HOST = Config.serverURL;
const ledStatus = {true : 'CONNECTED', false: 'disconnected', '': 'checking' };

class Connection extends Component {
    state = { status: '', lastComm: 0, dbm: 100, dropdownOpen: false, name : '', units: null}
    
    componentDidMount(){
      if (this.props.checkconnection) this.checkConnectionStatus();
  
      //  this.getUnits(this.props.company, res =>{
      //       //if (typeof(res.idUnit)=='string' && typeof(res[0])=='undefined') res = [res];
      //       const active = res.filter(unit => this.props.id == unit.idDevice );
      //       console.log('active',active)
      //       this.setState({ units:res, name: active[0].idUnit })
      //  })
    }
    // toggle = ()=> {
    //     //console.log(getUrlParameter('forms/'))
    //     this.setState({ dropdownOpen: !this.state.dropdownOpen })
    // }
    select = event => {
        const thisunit = this.state.units.filter(item => (item.idDevice === event.target.id))
        sessionStorage.setItem('unit', JSON.stringify(thisunit[0]), 
             window.location.href = '/forms'
        )
    }
    getUnits(c,cb) {
        const obj = {
            collection: 'units',
            query: { company: c, enabled: true }, 
            projection: {_id:0, firmware: 0 },
            sort: {idUnit : 1}
          }
           axios.post(`${Config.serverURL}/getrecordsMap`, obj)
             .then(res => {
               console.log('getUnits connection :::: ',res.data)
               //let arr = [];
               //res.data.map(item => { if (item.idDevice==this.state.idUnit) arr.push(item.key+ '_' + item.enabled) })
               cb(res.data);
             })
             .catch(error=> console.log(error))
    }

    async checkConnectionStatus(){
        this.props.handleStatus(0);
        const particle = await tools.askProxy(this.props.deviceID)
        console.log( particle.connected ? '✅ device connected' : '😡 device NOT connected!');
        this.setState({status: particle.connected, lastComm: particle.last_heard, dbm: parseInt(this.props.dbm)})
    }
    render () {
      const signaln = [90,80,72,60,50];
      const signalw = ['one','two','three','four','five'];
      let s = 0;
      signaln.forEach( (item, i) => { if (Math.abs(this.state.dbm) < item)  s = i });
      let signal = signalw[s];
      return (
         <Row className="rowPadding"> 

              <Col sm="3" xs='4' style={{ color: '#20a9fb'}}><span style={{fontSize:'1.8em'}}>
                {this.state.status && this.state.dbm ? this.state.dbm : '-- ' }</span>db
              </Col>

              <Col sm="6" xs='5'>
                    <div style={{textAlign: 'center' }} className="statusLED clickable" onClick={e => this.checkConnectionStatus()}>
                        <div className="iconled"><span className={`ledconn ${this.state.status}`}></span></div>
                        <p className={`${this.state.status}`}>{ledStatus[this.state.status]}<br/>
                       { this.state.lastComm!==0 ? <span className="micro" style={{fontWeight:'200', opacity: .7}}>checked {Math.round(tools.diffToNow(this.state.lastComm || 0)/60) }m ago</span> : null }
                       </p>
                    </div>
                </Col>
                <Col sm="3" xs='3'>
                    <div className={`signal-bars mt1 sizing-box ok ${signal}-bars`} title={this.state.dbm!==100 ? `${this.state.dbm}dB` : ''}>
                        <div className="first-bar bar"></div>
                        <div className="second-bar bar"></div>
                        <div className="third-bar bar"></div>
                        <div className="fourth-bar bar"></div>
                        <div className="fifth-bar bar"></div>
                    </div>
                    {/* d-none d-xl-block https://getbootstrap.com/docs/4.0/utilities/display/  */}
                    {/* <p className="mini center">{this.state.dbm}<span className="dbm">dbm</span></p> */}
                </Col>
        </Row>
      )
    } 
  } 

export default Connection;