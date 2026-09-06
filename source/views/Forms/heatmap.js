import React, { Component } from "react";
import { Row, Col, Card, CardBody, CardHeader } from 'reactstrap';
import axios from 'axios';
import tools from '../modules/tools';
import AnimatedNumber from 'react-animated-number';
import { CircularProgressbar } from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';
// import { jsxOpeningElement } from "@babel/types";
import Config from '../components/config';
import simplify from '../components/simplify';
import Loading from '../modules/Loading'
// const pure = require('../../common/pure.js')

const { hoursDayProd } = tools.getStorage('unit');

// https://www.npmjs.com/package/react-circular-progressbar
//const tools.numberWithCommas = (x) => x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
//const ENABLE_THR = true;

class Heatmap extends Component {
    state = { dataset: null, width: 800, timed: true, text: '', loading: true, settings: {thr: 0, scale:1 }, simplified: false, totalText: '', bincol: [], 
          integral: {sumWork:0, pctProd:0, pctWork:0,avgWork:0, avgAbs:0, max: 0, singlepoints: [{reads:null},{reads:null}]}}
    
    componentDidMount() {
        //console.log(this.props)
        this.updateDimensions();
        window.addEventListener("resize", this.updateDimensions.bind(this))
    }
    componentWillUnmount() {
        this.setState({dataset: null, bincol: null})
        window.removeEventListener("resize", this.updateDimensions.bind(this))
    }
    componentDidUpdate(previousProps, previousState) {
        if (previousProps.dataset !== this.props.dataset) {
           if (this.props.dataset && this.props.dataset[0]!==undefined) { 
              // console.log('componentDidUpdate props',this.props)
               this.setState({ loading: true, settings: this.props.settings, timed: this.props.chunk===0 ? true : false }, () => {
                    // console.log(this.props.settings)
                    //if (this.props.settings.idKey.indexOf('CN')===-1) 
                    this.integralCalc(this.props.dataset, this.state.settings.thr)
               })
            }
        }
    }
    async integralCalc(dataset, thr=0, normalize=true){

        if (this.props.usage!=='rpm') tools.normalizeData(dataset);
        let integratedAread = {};
        let text = 'for the current interval';        
        const obj = {
          recordNow: false,
          collection: `kvalues_${this.props.company}`,
          idDevice: this.props.id
        }

       // console.log(dataset)

        if (dataset[0]) {
          
            if (this.props.settings.idKey === 'FS' && this.props.usage==='rpm') {
              obj.points = [dataset[0][0]/1000,dataset[dataset.length-1][0]/1000];
              const spts = await axios.post(`${Config.serverURL}/getMultiSingleRecords`, obj).then(res => res.data ).catch(err => console.log(err))
              //console.log('spts B: ',spts)
              integratedAread = tools.integratedEncoder(dataset, 10, hoursDayProd, spts, this.props.max, this.props.avg);
              integratedAread.singlepoints = spts;
              const bincol = integratedAread.bincol;
              delete integratedAread.bincol;
              //console.log('integratedAread',integratedAread)
              this.setState({ 
                bincol,
                integral: integratedAread, 
                text,
                totalText: '',
                loading: false
              })

            } else {

              if (this.props.settings.idKey === 'CN' && this.props.usage==='counters' && this.props.countersToSpeed) { 
                // const toSpeed = pure.countersToSpeed(dataset,false);
                const toSpeed = this.props.countersToSpeed;
                //console.log('toSpeed',toSpeed);
                  // console.log('start',tools.timeConverter(toSpeed.start));
                  // console.log('ended',tools.timeConverter(toSpeed.end));
                  const integral = {
                      sumWork: toSpeed.increment, 
                      pctWork: toSpeed.workratio,
                      pctProd: toSpeed.workratio,  // temp!
                      max: toSpeed.maxSpeed,
                      avgWork: toSpeed.avgSpeed, 
                      avgAbs: toSpeed.avgSpeedAbs,
                      current: toSpeed.current
                  }
                  const settings = {...this.state.settings, units: 'u/min' }
                  this.setState({ integral, text, dataset: null, totalText: 'Units', settings, loading: false }) //forcing not heatmap
              }else{
                  obj.points = [dataset[0][0]/1000,dataset[dataset.length-1][0]/1000];
                  const spts = await axios.post(`${Config.serverURL}/getMultiSingleRecords`, obj).then(res => res.data ).catch(error => error )
                // console.log('spts B: ',spts)
                  integratedAread = tools.integratedAread(dataset,thr,hoursDayProd);
                  integratedAread.singlepoints = spts;
                  const bincol = integratedAread.bincol;
                  delete integratedAread.bincol;
                  // console.log('integratedAread',integratedAread)
                  this.setState({ 
                    bincol,
                    integral: integratedAread, 
                    text,
                    totalText: '',
                    loading: false
                  })
              }
           }
          dataset = []
        }
    }
    toggleClick(){
        if (parseInt(this.props.chunk)===0) this.setState({ timed: !this.state.timed }, () => this.integralCalc(this.state.settings.thr))
        //ok too            
        //this.setState((prevState, props) => ({ counter: prevState.counter + props.increment }));
    }
    updateDimensions() {
        let w = window.innerWidth || document.documentElement.clientWidth || document.body.clientWidth;
        if (w >= 1380) w = 1320; 
        this.setState({ width: w },() => this.state.dataset && this.integralCalc(this.state.settings.thr))
    }
    render () {
      const {integral, settings} = this.state;
      let diffKw = 0;
     // let diffCN = 0;
      // console.log('integral',integral)
      if (integral.singlepoints && integral.singlepoints[0] && integral.singlepoints[0].reads!==null) {
        //console.log('singlepoints',integral.singlepoints);
        const kw1 = integral.singlepoints[0].reads.filter(f => f.k==="KW0")[0] || 0;
        const kw2 = integral.singlepoints[1].reads.filter(f => f.k==="KW0")[0] || 0;
        // const cn1 = integral.singlepoints[0].reads.filter(f => f.k==="CN2")[0];
        // const cn2 = integral.singlepoints[1].reads.filter(f => f.k==="CN2")[0];
        // console.log('cn1',cn1);
        // console.log('cn2',cn2)
        diffKw = (((kw2.v || 0) - (kw1.v || 0))/10).toFixed(1);
        // diffCN = cn2.v - cn1.v;
        // console.log(diffCN)
      }
      return (
        <Card>
         <CardHeader className="strech">
            <strong>Area analysis</strong><small> {this.state.text}</small>
            {/* {tools.summaryCalendar(tools.epochAthisTimeFullDate("00:00","01/11/2019"))} */}
            </CardHeader>
        {!this.state.simplified ?
          <CardBody> 
          { !this.state.loading ? 
            <Row style={{paddingTop:'8px'}}>  
                <Col className='areacounter counterft' sm='5' xs='6'>
                    { this.props.usage !== 'energy' ? 
                        <div><span className="title">{this.state.totalText}</span>
                    
                            <AnimatedNumber
                                style={{ fontWeight: 'bold'}}
                                duration={600} 
                                frameStyle={perc => (perc === 100 ? {} : {opacity: 0.6})}
                                stepPrecision={0}
                                value={integral.sumWork ? parseInt(integral.sumWork/settings.scale) : 0}
                                formatValue={n => `${tools.numberWithCommas(n, this.props.settings.idKey === 'CN' ? 0 : 1 )}`}
                            />
                   
                     <span style={{fontSize:'.5em'}}> {settings.integral_units}</span> 
                           { integral.current!==undefined && this.state.timed &&
                              <div style={{color: parseInt(integral.current)!==0 ? '#15feff' : '#d4c0a2' }}>
                               <span className={ parseInt(integral.current)!==0 ? 'pulsating' : ''} style={{fontSize:'10px',paddingRight:'8px'}}>speed</span>  
                                <AnimatedNumber
                                  style={{ fontWeight: 'bold', fontSize:'24px'}}
                                  duration={800} 
                                  frameStyle={perc => (perc === 100 ? {} : {opacity: 0.6})}
                                  stepPrecision={0}
                                  value={integral.current} 
                              />
                              </div> 
                          }
                          {/* { !isNaN(integral.oee) && <div style={{fontSize:'10px'}}>performance <span style={{fontSize: '1.4em'}}><b>{ Math.round(integral.oee * 10000)/100}</b>%</span></div> } */}
                          
                        </div> 
                    :  
                        <p style={{fontSize:'1.8em'}}>{ diffKw } <span>kW/h</span></p>  
                    } 
                </Col>
               
                <Col className='counter noborder' xs='6' sm='7'>
                    <Row> 
                    <Col style={{textAlign: 'right'}} className="micro" sm='8' xs="12">
                      <div className="textbox">
                         <p className="alignleft"><b>max</b></p>
                         <p className="alignright" style={{marginBottom:'2px'}}><span className="mediumb"><b>{((isNaN(integral.max) ? 0 : integral.max)/settings.scale).toFixed(1)}</b></span> {settings.units}</p>
                         <div style={{clear: 'both'}}></div>
                         <p className="alignleft"><b>avg</b> work.</p>
                    
                         <p className="alignright" style={{marginBottom:'2px'}}><span className="mediumb">{((isNaN(integral.avgWork) ? 0 : integral.avgWork)/settings.scale).toFixed(1)}</span> {settings.units}</p>
                         <div style={{clear: 'both'}}></div>
                         <p className="alignleft"><b>avg</b> abs.</p>
                         <p className="alignright" style={{marginBottom:'2px'}}><span className="mediumb">{((isNaN(integral.avgAbs) ? 0 : integral.avgAbs)/settings.scale).toFixed(1)}</span> {settings.units}</p>
                         <div style={{clear: 'both'}}></div>
                      </div>
                    </Col> 
 
                    <Col sm='4' className='d-none d-sm-block' title='Performance'>
                        <CircularProgressbar strokeWidth="9" value={isNaN(integral.pctProd) ? 0 : integral.pctProd * 100}               
                        styles={{ text: {
                              fill: 'orange', fontSize: '1.5em',
                            }, path: {
                              
                                stroke: '#ff7207', 
                                strokeLinecap: 'butt',
                              },
                              trail: {
                                stroke: '#444444',
                               }
                          }}
                          text={`${ isNaN(integral.pctProd) ? 0 : Math.round(integral.pctProd*100)}%`} 
                        />
                    </Col> 
                    </Row>    
                </Col>
             </Row> 
              : <Loading/> } 

             </CardBody> 

            :
             
           <CardBody> 
             { !this.state.loading ? 
            <Row>  
                <Col className='areacounter counterft' xs='6'>
                    <div> 
                        <span className="title">Total</span>
                        <AnimatedNumber
                                style={{ fontWeight: 'bold'}}
                                duration={1000}
                                frameStyle={perc => (perc === 100 ? {} : {opacity: 0.6})}
                                stepPrecision={0}
                                value={parseInt(integral.sumWork/settings.scale)}
                                formatValue={n => `${tools.numberWithCommas(n)}`}
                             //   formatValue={n => `${tools.numberWithCommas(Math.round(10*n/1000)/10)  }`}
                        />
                      <span className="small"> {settings.integral_units}</span>
                    </div> 
                </Col>
                <Col className='counter noborder' xs='6'>
                      <div className="textbox">
                          <p className="alignleft">max</p>
                          <p className="alignright"><span className="mediumb"><b>{(integral.max/settings.scale).toFixed(1)}</b></span> {settings.units}</p>
                          <div style={{clear: 'both'}}></div>
                       {settings.idKey !== 'EG' ? 
                          <div><p className="alignleft">average</p>
                          <p className="alignright"><span className="mediumb">{(integral.avgWork/settings.scale).toFixed(1)}</span> {settings.units}</p>
                          </div> : 
                          <div>
                          <p className="alignleft">min</p>
                          <p className="alignright"><span className="mediumb">{(integral.min/settings.scale).toFixed(1)}</span> {settings.units}</p>
                        </div> }
                          <div style={{clear: 'both'}}></div>
                      </div>
                </Col>
              </Row> 
              : <Loading/> } 
              </CardBody> 
            }     
          
           {this.state.bincol && this.state.bincol[0] && this.state.bincol.length < 19200 && !this.props.hideHeatMap &&
             <CardBody className="bodyheat"> 
              <div> 
                  <div>
                    <div className="micro">Heatmap</div>
                    <div className="heatmap" dangerouslySetInnerHTML={{__html: tools.horizontalBarLines( simplify(this.state.bincol, 1), this.state.width) }} /> 
                  </div>
                </div>
            </CardBody>
          }  
        </Card>
      )
    }
  }

export default Heatmap