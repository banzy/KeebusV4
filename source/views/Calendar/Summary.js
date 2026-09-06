import React, { Component } from 'react';
import { Col, Row, Button } from 'reactstrap';
import axios from 'axios';
import tools from '../modules/tools';
import Config from '../components/config';
const HOST = Config.serverURL;
// const stPr = ['stop','processing','mcstop','failure','cleaning','setup','ended'];

const stPr = tools.swap({stop: 0, processing: 1, mcstop: 2, failure: 3, cleaning: 4, not_def: 5, ended: 7, setup: 8, empty: 9,
  fallo_envtap: 10, fallo_detmet: 11, fallo_envmtr: 12, fallo_encpal: 13, fallo_trans: 14, fallo_codif: 15, fallo_esliva: 16, fallo_packf: 17,
  falta_mater: 20, falta_prod: 21, person_aseo: 30, person_descanso: 31, otros_revpes: 40, otros_general: 41});

  class SummaryDay extends Component {

    state = { ...this.props }
    

    componentWillMount(){
        const active = this.props.activePerformance;
        console.log('this.state',this.state)
        //console.log('weeksData :::',active.weeksData[active.activeWeek]);
        if (this.props.isWeek) { 
            let rangeStart = tools.xcdsimple(active.weeksData[active.activeWeek].weekRange[0]);
            let rangeEnd = tools.xcdsimple(active.weeksData[active.activeWeek].weekRange[1]);
            this.setState({rangeStart, rangeEnd}) 
        } else {
            this.setState({rangeStart: active.startf.split(' ')[0].replace(/-/gi,' ') + ' 06:00', rangeEnd: ' +24h'}) 
        }
    }

    componentDidUpdate(previousProps, previousState) {

      if (previousProps.activePerformance !== this.props.activePerformance) {
        const active = this.props.activePerformance;
        if (this.props.isWeek) { 
            let rangeStart = tools.xcdsimple(active.weeksData[active.activeWeek].weekRange[0]);
            let rangeEnd = tools.xcdsimple(active.weeksData[active.activeWeek].weekRange[1]);
            this.setState({...this.props, rangeStart,rangeEnd}) 
        } else {
            this.setState({...this.props, rangeStart: active.startf.split(' ')[0].replace(/-/gi,' ') + ' 06:00', rangeEnd: ' +24h'}) 
        }
      }
   }

    createStops(){
      const table = [];
      const active = this.state.activePerformance;
      table.push(<Col key='1' className="topblocks" xs="5">{ Object.entries( active.fullblocks ).map(([key, value],i) => 
              <Row className={i%2===0 ? 'tgrow' : ''} key={i}>
                {/* { console.log('-------->',key,stPr[key]) } */}
                <Col style={{textAlign:'left'}} className={'c'+stPr[key].split('_')[0] }><b>{stPr[key].toUpperCase()}</b></Col>
                <Col xs='4' style={{textAlign:'right'}}><div dangerouslySetInnerHTML={{__html: tools.minsToTime(value) }} /></Col>
                <Col xs='3' style={{textAlign:'right'}}>{ Math.round(1000* value / this.state.arrlen)/10 }%</Col>
              </Row> )}
        </Col>)
      table.push(<Col key='2' xs="1"></Col>)
      table.push(<Col key='3' style={{textAlign:'left'}}>{ active.blocks.map((b,i) => 
          <Row className={i%2===0 ? 'tgrow' : ''} key={i}>
              <Col key={i+1} className={'c'+ stPr[b[1]].split('_')[0] } xs="4"><span style={{fontSize:'12px'}}><span className='trans'>{i<9 ? '· ·' : ''}</span>{i+1}.</span> <b>{stPr[b[1]].toUpperCase()}</b></Col>
              <Col key={i+2} className={'c'+ stPr[b[1]].split('_')[0] } xs="4">{tools.xcd(b[0])}</Col>
              <Col key={i+3} className={'c'+ stPr[b[1]].split('_')[0] } xs="2" >{tools.xcd(b[2]*6e4 + b[0],false)}</Col>
              <Col key={i+4} className={'c'+ stPr[b[1]].split('_')[0] } xs="2" style={{textAlign:'right'}}><div dangerouslySetInnerHTML={{__html: tools.minsToTime(b[2]) }} /></Col>
          </Row> )}
       </Col>)
      return table
    }

    getXLS(){
   
      const active = this.state.activePerformance;
      const activeWeek = active.weeksData[active.activeWeek];

      let data = [
            {n:'Unit',c:[1,1],style: {font:{bold:true}}},{n:'Period start',c:[1,2],style: {font:{bold:true}}},{n:'Period end',c:[1,3],style: {font:{bold:true}}},
            {n:'Units',c:[1,4],style: {font:{bold:true}}},{n:'OEE period',c:[1,5],style: {font:{bold:true}}},
            {n:this.state.unitName,c:[2,1],style: {font:{bold:true, color:'#0800FF'}}},{n:this.state.rangeStart,c:[2,2]},{n:this.state.rangeEnd,c:[2,3]},{n:active.counters[1] - active.counters[0],c:[2,4]}, 
                {n: Math.round(1000 * (this.state.isWeek ? activeWeek.oee : active.oee))/1000 ,c:[2,5]},

            {n:'Stops',c:[4,1],style: {font:{bold:true}}},{n:'From',c:[4,2],style: {font:{bold:true}}},{n:'To',c:[4,3],style: {font:{bold:true}}},
            {n:'time',c:[4,4],style: {font:{bold:true}, alignment: {horizontal: ['right']}}},{n:'mins',c:[4,5],style: {font:{bold:true}, alignment: {horizontal: ['right']} }},

            {n:'Order ref',c:[1,7],style: {font:{bold:true}}},{n:'Product',c:[1,8],style: {font:{bold:true}}},{n:'Start',c:[1,9],style: {font:{bold:true}}},
            {n:'End',c:[1,10],style: {font:{bold:true}}},{n:'Elapsed time',c:[1,11],style: {font:{bold:true}}},{n:'mins',c:[1,12],style: {font:{bold:true},alignment: {horizontal: ['right']}}},
            {n:'Units',c:[1,13],style: {font:{bold:true},alignment: {horizontal: ['right']}}},
            {n:'Units box',c:[1,14],style: {font:{bold:true},alignment: {horizontal: ['right']}}}
       ]
       
       const stopsInfo = [];
       active.blocks.forEach((b,i) => {
            stopsInfo.push({n:i+1 +'. '+stPr[b[1]].toUpperCase(),c:[i+5,1],style: {alignment:{shrinkToFit: true}}}) 
            stopsInfo.push({n: tools.xcd(b[0]),c:[i+5,2],style: { alignment: {shrinkToFit: true } }})
            stopsInfo.push({n: tools.xcd(b[2]*6e4 + b[0],false),c:[i+5,3]})
            stopsInfo.push({n: b[2],c:[i+5,4]})
            stopsInfo.push({n: tools.minsToTime(b[2],false),c:[i+5,5],style: {font:{bold:true}, alignment: {horizontal: ['right']} }})
       })
       const ordersInfo = [];
        let offsetO = 2;
        active.apiorder.orders.forEach((order,i) => {
            ordersInfo.push({n:order.ref,c:[i+offsetO,7],style: {alignment: {shrinkToFit: true },font:{color: '#0800FF'}}})
            ordersInfo.push({n:order.aliasref,c:[i+offsetO,8]}) 
            ordersInfo.push({n:tools.timeConverter(order.time_start,false),c:[i+offsetO,9]}) 
            ordersInfo.push({n: order.time_end>0 ? tools.timeConverter(order.time_end,false) : '---',c:[i+offsetO,10]}) 
            const tm = tools.mmsecsToTime(order.time_end - order.time_start);
            let eltime = `${tm.Hours}h ${tm.Minutes}m`;
            if (tm.Days>0) eltime = `${tm.Days}d ${eltime}`;
            ordersInfo.push({n: order.time_end>0 ? eltime : '---', c:[i+offsetO,11]}) 
            ordersInfo.push({n: order.time_end>0 ? parseInt((order.time_end - order.time_start)/60) : '', c:[i+offsetO,12]}) 
           // ordersInfo.push({n: order.RCN2,c:[i+offsetO,13]}) 
            ordersInfo.push({n: order.items_box,c:[i+offsetO,14]}) 
        })
       
    
       data = data.concat(ordersInfo);
       data = data.concat(stopsInfo);
      // console.log('data',data)

        // Articulo,
        // Hora de inicio, 
        // hora final de la orden,
        // Tiempo total utilizado para la producción de esa orden, 
        // Producción realizada
        // Los paros por tipo y el tiempo que ha sido, 
        // Oee por semanal y mensual
         
        const filename = (this.props.unitName + '_' + this.state.rangeStart + (this.state.isWeek ? '_' + this.state.rangeEnd : '')).replace(/ /gi,'');

        axios({
          url: `${HOST}/xls`,
          data,
          method: 'POST',
          responseType: 'blob', // important
        }).then(res => {
          const url = window.URL.createObjectURL(new Blob([res.data]));
          const link = document.createElement('a');
          link.href = url;
          link.setAttribute('download', `${filename}.xlsx`); //or any other extension
          document.body.appendChild(link);
          link.click()
        })
     }
     parseLines(name){
        return name.split(' ');
     }

     toggleLines(newline){
      window.location.href =  window.location.hostname==='localhost' ? 'http://localhost:3000/calendar/' + newline : 'https://' + window.location.hostname + '/calendar/' + newline;
    }

     render() {
      
       const props = this.state;
       const active = props.activePerformance;

       console.log('active ------ ',active);
      //  console.log('active ------ ',active.merged);

      //  console.log('active.weeksData',active.weeksData);
      //  console.log('activeWeek ------ '+active.activeWeek,activeWeek);

       const activeWeek = active.weeksData[active.activeWeek];

        return (
          <>
          { active!==null && active.fullblocks!==undefined ?
              <div>
            { !props.isWeek ? 
              <div className="arrlines">
                {  tools.arrBarLines(active.merged || active.arrlines, props.widthWindow) }
                <div className="timebar"></div>
              </div> 
              : null 
              }
          
            { active.fullblocks[0]!==undefined && active.apiorder!==undefined ?
              <div className="blocks" style={{animation: 'fadein 1.4s'}}>

              <Row style={{marginBottom:'16px',backgroundColor:'#d3e7ff'}}>
            <Col style={{textAlign:'left'}} xs='8'><h2>
                  <span className={`linesLink ${this.parseLines(this.state.unitName)[1] === this.state.activeLine ? 'active' : ''}`} onClick={() => this.toggleLines(this.parseLines(this.state.unitName)[1])}>{this.parseLines(this.state.unitName)[1]}</span>
                  <span className={`linesLink ${this.parseLines(this.state.unitName)[2] === this.state.activeLine ? 'active' : ''}`} onClick={() => this.toggleLines(this.parseLines(this.state.unitName)[2])}> {this.parseLines(this.state.unitName)[2]}</span>
                  </h2><h2>&nbsp;&nbsp;&nbsp;</h2><h3>{this.state.rangeStart} {this.state.rangeEnd}</h3></Col>
                  <Col xs='4' className="btnSummary"><Button onClick={() => this.getXLS()} color="primary"><b>XLS</b> export</Button></Col>
              </Row>  
              {/* <div className="btnSummary"><Button onClick={() => getXLS()} color="primary"><b>XLS</b> export</Button></div> */}
              { active.apiorder.orders.map((order,i) =>  

                <div className={i%2 !== 0 ? 'tgrow' : ''} key={i}>
                  {/* { console.log('active.apiorder.orders',active.apiorder.orders) } */}
                 <Row className="bottborder headerorder">
                  <Col style={{textAlign:'left'}} xs="5">{i===0 ? (active.apiorder.orders.length>1 ? 'Last Order ID' : 'Order ID') : 'Previous Order ID'}</Col>
                  <Col style={{textAlign:'left'}}>REF</Col>
                </Row>
                <Row className="separ">
                  <Col style={{textAlign:'left'}} xs='5' className="legend">{order.ref}</Col>     
                  <Col style={{textAlign:'left',fontSize:'1.2em'}}>{order.aliasref}</Col>
                </Row>
                <Row className="bottborder">
                  <Col xs='3'>order started</Col>
                  <Col xs='3'>order ended</Col>
                  <Col>elapsed time</Col>
                  <Col>boxes set</Col>
                  <Col>units x box</Col>
                </Row>
                <Row className="separ">
                  <Col xs='3'>{tools.timeConverter(order.time_start,false)}</Col>  
                  <Col xs='3'>{ order.time_end>0 ? tools.timeConverter(order.time_end,false) : '---'}</Col>     
                  <Col><div dangerouslySetInnerHTML={{__html:  order.time_end>0 ? tools.minsToTime(parseInt( (order.time_end - order.time_start)/60),true,true) : '---' }} /></Col> 
                  <Col style={{fontSize:'1.4em',color: '#11a40c'}}><b>{tools.fmtComa(order.num_items)}</b></Col>     
                  <Col style={{textAlign:'center',fontSize:'1.2em'}}>{order.items_box}</Col>
                </Row>
                <Row className="bottborder">
                  <Col>units</Col>
                  <Col>boxes</Col>
                  <Col>completion %</Col>
                  <Col>speed</Col>
                </Row>
                <Row className="separ">
                  <Col><span style={{fontSize:'1.4em',color: '#11a40c'}}><b>{tools.fmtComa(order.RCN)}</b></span></Col>  
                  <Col>{tools.fmtComa(Math.round(order.RCN/order.items_box))}</Col>  
                  <Col>
                  <span style={{fontSize:'1.4em',color: 'rgb(17, 98, 14)'}}><b>{Math.round(1000*order.RCN/(order.num_items*order.items_box))/10}</b>%</span>
                  </Col>     
                  <Col style={{textAlign:'center'}}>{order.tops_2}u/m</Col>     
                </Row></div>
              ) 
            }
                <Row style={{margin: '12px 0'}}></Row>

                <Row className="bottborder stoplist">
                  
                  <Col xs="5" style={{textAlign:'left'}}>Summary</Col><Col xs="1"></Col><Col style={{textAlign:'left'}}>Top stops</Col></Row>
                  <Row style={{margin: '10px 0'}} >
                  <Col xs="5"></Col>
                  <Col className='hzright'>
                      <div style={{paddingRight:'8px'}}>microstops filter </div>
                      { [1,2,5,10,15,30].map((m,k)=>
                          <Button key={k} onClick={() => props.checkMcStops(m)} color={parseInt(this.props.minTimeMicroStop)===m ? 'primary' : 'secondary'}>{`${m}m`}</Button>
                      )}
  
                  </Col>
                </Row>
                <Row style={{margin: '6px 0'}}></Row>

                <Row>
                    { this.createStops() }
                </Row>

              { active.avgWork!==undefined ? 
                <div>
                  <Row style={{margin: '12px 0'}}></Row>
                  <Row className="bottborder">
              <Col style={{textAlign:'center'}}>OEE {this.state.isWeek ? 'week' : <span className="small">({props.starthour} to {props.starthour})</span> } </Col>
                    <Col style={{textAlign:'center'}}>AVG work <span className="small">({props.units} x min)</span></Col>
                    <Col style={{textAlign:'center'}}>AVG absolute <span className="small">({props.units} x min)</span></Col>
                    <Col style={{textAlign:'center'}}>{props.units}</Col>
                  </Row>
                  <Row className="bigs">
                    <Col><h1>{Math.round(1000 * (this.state.isWeek ? activeWeek.oee : active.oee)) / 10}%</h1></Col>
                    <Col><h2>{active.avgSpeed}</h2></Col>
                    <Col><h2>{active.avgSpeedAbs}</h2></Col>
                    <Col><h2><b>{tools.fmtComa(active.counters[1] - active.counters[0])}</b></h2></Col>
                  </Row>

              </div> : null }
            </div> : null}
          </div> : null }
        </>
      )
    } 
  }
  export default SummaryDay