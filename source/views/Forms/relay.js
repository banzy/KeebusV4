import React, { useState, useEffect } from 'react';
import { Row, Col, Card, CardHeader } from 'reactstrap';
import { toast } from 'react-toastify';
import tools from '../modules/tools';
import Loading from '../modules/Loading';
const requestLiveTime = 300 * 1000;

export default (props) => {

        const checkProxy = true;    
        const [active, setActive] = useState(false);
        const [pushed, setPushed] = useState('');
        const [startTime, setStartTime] = useState(0);

        useEffect(() => {
            const fetchData = async () => {
                await tools.delayPromised(900);
                const particleResp = await tools.interactWithParticle(props.id,'config','RL0_');
                particleResp ? setActive(true) : setActive(false); 
                setStartTime(Date.now())
            }
            if (props.id!==null && checkProxy && (Date.now() - startTime > requestLiveTime)) fetchData();
          }, [props.id]); // eslint-disable-line react-hooks/exhaustive-deps

     const handleClick = async () => {
            setPushed('pushed');
            const particleResp = await tools.interactWithParticle(props.id, 'config', `RL0_${active ? '0' : '1'}`);
            if (!particleResp) {  
                toast.error(<div><span className="titletoast"> Error </span> relay {active ? 'OFF' : 'ON' } command failed!</div>)
              }else{ 
                toast.success(<div><span className="titletoast">relay {active ? 'OFF' : 'ON' }</span> command succesful.</div>);
                setActive(!active)
             }
             setPushed('');
     }

       return (
           <div data-test="component-relay">
            {props.live!==null ? 
                <Card>
                    <CardHeader className="strech">
                        <strong>Ouput </strong> <small>10A relay</small>
                    </CardHeader>
                      <Row>
                        <Col xs='5' className='alert-info' style={{paddingRight:'20px', color: '#ffa502'}}>
                        <div style={{textAlign:'center', paddingTop: '1em', paddingLeft: '1.6em', fontWeight: 'normal'}}>Relay <b>{active ? 'ON' : "off"}</b></div>
                          
                        </Col>
                        <Col xs='7' className='alert-info' style={{paddingRight:'36px', color: '#ffa502'}}>

                        <div className="relay">
                            <ul>
                                <li id='link-id' onClick={handleClick}><span className={`${pushed}${active ? 'active' : ''}`}><i className="fa fa-power-off" aria-hidden="true"></i></span></li>
                            </ul>
                         </div>

                        </Col>
                    </Row>
                </Card> : <Loading id="loader" /> } 
            </div>
        ) 
} 