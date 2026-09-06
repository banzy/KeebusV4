import React,{useState, useEffect} from 'react';
import { Col, Row } from 'reactstrap';
import tools from '../modules/tools';


export default (props) => {

    const [tablemonth, setTablemonth] = useState(<Row></Row>)

     useEffect(() => {
            const dataset = props.dataset;
            const table = [];
            table.push(<Row className='summaries small' key='50'><Col xs='2' style={{textAlign:'center'}}></Col><Col>avg</Col><Col>max (time)</Col><Col>min</Col></Row>);
            table.push( props.params.map((p,i)=> dataset.totals[p].max!==undefined &&
                           <Row className='summaries' key={i} style={{borderBottom: '0.5px solid rgba(220,220,220,0.2)'}}>
                                <Col xs='2' style={{textAlign:'center'}}>{props.units[i]}</Col>
                                <Col> { tools.fmtComa(dataset.totals[p].avg.toFixed(2)) } </Col>
                                <Col>{ tools.fmtComa(dataset.totals[p].max.toFixed(1)) } &nbsp; <i className="fa fa-clock-o timed" title={ dataset.totals[p].tmMax !== 0 ?
                                         tools.timeConverter(dataset.totals[p].tmMax) : ''} aria-hidden="true"></i> </Col>
                                <Col> { dataset.totals[p].min.toFixed(1)  }</Col>
                           </Row>
                         )
                        )
            table.push(<Row className='summaries small' key='100' style={{marginTop:'8px'}}><Col xs='2' style={{textAlign:'center'}}></Col>
                <Col>start</Col><Col>end</Col><Col>elapsed</Col></Row>);
            table.push(<Row key={20}>
                <Col>{ props.params.map((p,i)=> dataset.totals[p].elapsed!==undefined ?
                    <Row className={`summaries ${props.units[i].indexOf('CN')!==-1 ? 'cns':''}`} key={i}>  
                      <Col xs='2' style={{textAlign:'left'}}>{props.units[i]}</Col>
                      <Col>{ tools.fmtComa(dataset.totals[p].start) } </Col>
                      <Col>{ tools.fmtComa(Math.round(1 * (dataset.totals[p].start + dataset.totals[p].elapsed))/1)  }</Col>
                      <Col> { tools.fmtComa(dataset.totals[p].elapsed) } </Col>
                    </Row>
                  : null ) 
                }</Col> 
                </Row>) 
         setTablemonth(table)
     }, [props])

    return (
        <div className="histTable">
              {tablemonth}
        </div>
    )
}       