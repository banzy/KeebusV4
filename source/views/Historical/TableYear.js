import React,{useState, useEffect} from 'react';
import { Col, Row } from 'reactstrap';
import tools from '../modules/tools';


export default (props) => {

    const [tableyear, setTableyear] = useState(<Row></Row>)

     useEffect(() => {
        const table = [];
        const yt = props.yearTotals;
        table.push(<Row className='summaries small center' key='0'>
             <Col xs='1'style={{textAlign:'center'}} className='energy light'>{props.stateYear}</Col>
             { yt['CN1'][0].start===null && parseInt(yt['CN1'][0].elapsed)===0 &&  
                <>
                    <Col className='energy light'><span className="offitem">Current</span> avg</Col>
                    <Col className='energy light'>Current max</Col>
                    <Col className="pf0 offitem">φ avg</Col> 
                </>
             }
             <Col className='energy light'><span className="offitem">Power</span> avg</Col>
             <Col className='energy light'>Power max</Col>
            { yt['CN1'][0].start && 
                <>
                    <Col className='energy light'>CN1 units</Col>
                    <Col className='energy light'>CN2 units</Col> 
                </>
            }
             <Col className='energy light'>kW/h</Col>
             <Col className='energy light offitem'>kVAr/h</Col>
           </Row>)
   
        let [yElapsedA, yElapsedR, yElapsedCN1, yElapsedCN2] = [0,0,0,0]; 
   
        for(let m=0;m<12;m++){
           yElapsedA += yt['KW0'][m].elapsed;
           yElapsedR += yt['KR0'][m].elapsed;
           
           if (yt['CN1'][0].start!==null && yt['CN1'][m].elapsed!==undefined) yElapsedCN1 += yt['CN1'][m].elapsed; 
           if (yt['CN2'][0].start!==null && yt['CN2'][m].elapsed!==undefined) yElapsedCN2 += yt['CN2'][m].elapsed;  
        
           table.push( yt['IL0'][m].avg!==null && 
            <Row key={m+1} className='summaries' style={{borderBottom: '0.5px solid rgba(220,220,220,0.1)'}} >
                 <Col xs='1' className='link' style={{textAlign:'center', cursor: 'pointer'}} onClick={ ()=> props.jumptoMonth(props.stateYear,m) } >{props.months[m]}</Col> 
               
                { yt['CN1'][0].start===null && parseInt(yt['CN1'][0].elapsed)===0 && 
                    <>
                        <Col className="current">{ yt['IL0'][m].avg!==0 ? yt['IL0'][m].avg.toFixed(2) : '-' } <span className='small'>A</span></Col> 
                        <Col className="current offitem">{ yt['IL0'][m].max!==0 ? yt['IL0'][m].max.toFixed(1) : '-' }<span className='small'>A</span></Col> 
                        <Col className="pf0 offitem">{yt['PF0'][m].avg!==0 ? yt['PF0'][m].avg.toFixed(2) : '-'} </Col>
                    </>
                }  
                <Col>{ yt['PW0'][m].avg!==0 ? (yt['PW0'][m].avg/1000).toFixed(3) : '-' } <span className='small'>kW</span></Col>
                <Col className="offitem">{ yt['PW0'][m].max!==0 ? (yt['PW0'][m].max/1000).toFixed(3) : '-' } <span className='small'>kW</span></Col> 

                { yt['CN1'][0].start &&
                    <>
                     <Col className="cns"><b>{tools.fmtComa(yt['CN1'][m].elapsed.toFixed(0))}</b></Col> 
                     <Col className="cns"><b>{tools.fmtComa(yt['CN2'][m].elapsed.toFixed(0))}</b></Col> 
                    </>
                }
                 <Col className="energy"><b>{tools.fmtComa(yt['KW0'][m].elapsed.toFixed(1))}</b></Col> 
                 <Col className="energy offitem"><b>{tools.fmtComa(yt['KR0'][m].elapsed.toFixed(1))}</b></Col>
             </Row> )
         }   
   
         table.push(<Row key={13} style={{paddingTop:'10px'}} className="summaries">
               <Col></Col>
               <Col></Col>
               <Col></Col>
               {yt['CN1'][0].start ? 
               <Col className="cns" style={{textAlign:'center', fontSize:'1.1em'}}>
                    {tools.fmtComa(yElapsedCN1)} 
                </Col>
               : 
               <>
                <Col></Col>
                <Col></Col>
               </> } 
               {yt['CN2'][0].start ? 
                  <Col className="cns" style={{textAlign:'center', fontSize:'1.1em'}}>
                   {tools.fmtComa(yElapsedCN2)} 
                 </Col> 
                : 
                <Col></Col> } 
               <Col className="energy lcd" style={{textAlign:'right'}}>
                 <div dangerouslySetInnerHTML={{__html: tools.fmtComaHTML(yElapsedA.toFixed(1)) }}/> 
                </Col>
                <Col className="energy lcd" style={{textAlign:'right'}}>
                 <div dangerouslySetInnerHTML={{__html: tools.fmtComaHTML(yElapsedR.toFixed(1)) }}/> 
               </Col>
               </Row>)
         setTableyear(table)
     }, [props])

    return (
        <div className="yearTable">
                {tableyear}
        </div>
    )
}  