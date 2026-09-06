import React, { Component, Suspense } from 'react';
// import socketIOClient from 'socket.io-client';
import { Button, Card, CardHeader, Col, Row } from 'reactstrap';
import axios from 'axios';
import tools from '../modules/tools';
// import async from 'async';
// import { AppSwitch } from '@coreui/react'
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Config from '../components/config';
import MapGL,{Marker,FlyToInterpolator} from 'react-map-gl';
// import {SlideDown} from 'react-slidedown';
import 'react-slidedown/lib/slidedown.css'
// import { race } from 'core-js/fn/promise';
// const socket = socketIOClient(Config.socketURL);

import FormCard from './FormCard';
import Loader from './Loader';

const HOST = Config.serverURL;
const userid = tools.getStorage('user')._id;
const MAPBOX_TOKEN = 'pk.eyJ1IjoibWFwYm94IiwiYSI6ImNpejY4M29iazA2Z2gycXA4N2pmbDZmangifQ.-g_vE53SD2WrJ6tFX7QHmA';

// https://api.mapbox.com/geocoding/v5/mapbox.places/-122.463,37.7648.json?access_token=pk.eyJ1IjoibWFwYm94IiwiYSI6ImNpejY4M29iazA2Z2gycXA4N2pmbDZmangifQ.-g_vE53SD2WrJ6tFX7QHmA

class Sim extends Component {
 
 state = { collapse: true, fadeIn: true, electrons: [], active: {},quota:{}, loading: true, original: this.getOriginalViewport(51.476852,0), place_name: false }

 // https://medium.com/velotio-perspectives/understanding-node-js-async-flows-parallel-serial-waterfall-and-queues-6f9c4badbc17

//  asyncFnsParallelProm(arryFns=[]) {
//       return new Promise((resolve, reject)=>{
//         async.parallel(arryFns,(err, res) => {!err ? resolve(res) : resolve(err) })
//       })  
//  }

  getOriginalViewport(lat=51.476852,lon=0, zoom=6){
      return {
        latitude: lat,
        longitude: lon,
        zoom,
        bearing: 0,
        pitch: 60
      }
  }

  async simLocation(id,broaderRannge=false){
    return await axios.post(`${HOST}/api/simLocation`, {id, broaderRannge} ).then(res => { return res.data }).catch(err => { return false })
  }

  async simQuota(id){
      return (await axios.post(`${HOST}/api/simQuota`, {id} ).then(res => { return res.data }).catch(err => { return 0 })).volume
  }

  async operations(entity){
    tools.setStorage('unit', entity)
    tools.setStorage('activeUnit', [entity.idDevice, entity.idUnit, tools.getStorage('user').companyName])
    let json = await this.simLocation(entity.ICCID) || {};
    console.log('A',json);
    if (json.cell_location===false || !json.subscriber_info.success) { 
      await tools.delayPromised(2000);
      json = await this.simLocation(entity.ICCID, true) || {};
      console.log('B',json);
    }
    const coords = json.coords || [0,0];
    await tools.delayPromised(1000)
    console.log('B quota now')
    //const quotaObj = {};
    const quota = await this.simQuota(entity.ICCID);
    const daysLeft = (365*quota/Config.SIMconsumptionYear);
    const quotaObj = { pcnt: Math.round(100*quota/500)/100, daysLeft, dateAprox: (tools.timeConverter(Date.now() + daysLeft*86400000)).split(' ')[0] }  
    console.log('quota',quota)
    return {quotaObj, coords, json}
  }


  async componentDidMount(){

    // const ret = await this.asyncFnsParallelProm([
    //   async callback => {         
    //     callback(null, await axios.post(`${HOST}/getRedisObj/`, {key: userid}).then(res => { return res.data }).catch(err => { return [0] }))
    //   },
    //   async callback => { 
    //     callback(null, this.simLocation(0))
    //   }
    // ]) //works 

    const electrons = await axios.post(`${HOST}/getRedisObj/`, {key: userid} ).then(res => { return res.data }).catch(err => { return [0] });
   // console.log('e 0',electrons[0])

    const op = await this.operations(electrons[0])
    console.log('oper',op)
    
    if (op.json.coords!==undefined) { 
       const original = this.getOriginalViewport(op.coords[0],op.coords[1],14)
       this.setState({ original, viewport: original, active: electrons[0], electrons, quota: op.quotaObj, loading: false, place_name: op.json.place_name })
    } else {
      this.setState({ active: electrons[0], viewport: this.state.original, electrons, quota: op.quotaObj, loading: false })
    }
 }


  handleZoom(z) {
   const viewport = this.state.viewport;
   viewport.zoom = this.state.viewport.zoom + z;
   this.setState({viewport})
 }

 handleUnits = async (e) => {
    console.log(e.target.value)
    const activeNow = tools.objectFromId(this.state.electrons,e.target.value,'idDevice')[0]
    //console.log(activeNow)
    this.setState({loading: true, active: activeNow})
    
    const op = await this.operations(activeNow)
    console.log('oper',op)

    if (op.json.coords) {   
      const original = this.getOriginalViewport(op.coords[0],op.coords[1],14)
      this.setState({ original, viewport: original, quota: op.quotaObj, loading: false, place_name: op.json.place_name })  
    } else {
      this.setState({ original: this.state.original, viewport: this.state.original, quota: op.quotaObj, loading: false})  
    }
 }

  async resetPos(){ 
    const newPos = tools.cloneObject(this.state.original);
    newPos.pitch = 0;
    this.setState({viewport: newPos})
}

 render() {

    return (
      <div className="animated fadeIn">
        <ToastContainer closeButton={false} hideProgressBar={true} />
     
        {/* <Row className="justify-content-md-center settings" style={{margin: '6px 16px'}}> */}
        <Row className="justify-content-md-center settings" style={{margin: '0px 0px'}}>
            <Col sm="6" md="5">
             <Card className="form">
              <CardHeader className="settings">
                <div className="row">
                  <div className="col-12">
                      <strong>SIM </strong>
                        <small>info</small> 
                    </div>
                 </div>
              </CardHeader>
  
               <FormCard data={this.state} handleUnits={this.handleUnits}  />

               </Card>
             </Col>

          <Col sm="6" md="7">
            <Card className="form">
              <CardHeader className="settings">
                <div className="row">
                 <div className="col-12">
                     <strong>Cell tower </strong>
                      <small>location</small> 
                  </div>

                 </div>
              </CardHeader>
  
            <Suspense fallback={<Loader/>}>
              <div className="map"> 
                        <Button onClick={()=>this.handleZoom(1) } type="button" size="sm" color="warning" className="plus"><i className="fa fa-plus"></i></Button>
                        <Button onClick={()=>this.handleZoom(-1) } type="button" size="sm" color="warning" className="minus"><i className="fa fa-minus"></i></Button>
                        <Button onClick={()=>this.resetPos() } type="button" size="sm" color="warning" className="reset"><i className="fa fa-dot-circle-o"></i></Button>
                    
                        <MapGL
                            {...this.state.viewport}
                              width="100%"
                              height="100%"
                            // mapStyle="mapbox://styles/mapbox/dark-v9"
                              mapStyle="mapbox://styles/mapbox/streets-v11" //light
                              onViewportChange={viewport => this.setState({viewport})}
                              mapboxApiAccessToken={MAPBOX_TOKEN}
                              transitionDuration={1400}
                              transitionInterpolator={new FlyToInterpolator()} 
                            >
                          
                            <Marker latitude={this.state.original.latitude} longitude={this.state.original.longitude} offsetLeft={0} offsetTop={0}>
                                <div className="markertower"></div>
                            </Marker>
                        </MapGL> 
                </div> 
              </Suspense> 

               </Card>
             </Col>
            </Row> 
            
      </div>
    )
  }
}

export default Sim

// https://www.google.com/maps/@?api=1&map_action=map&center=27.9879012,86.9253141&zoom=15