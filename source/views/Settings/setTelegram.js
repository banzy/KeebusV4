import React, {useState} from 'react';
import { Row, Card, Col, Button } from 'reactstrap';
import { AppSwitch } from '@coreui/react';
import {SlideDown} from 'react-slidedown'
import 'react-slidedown/lib/slidedown.css'

export default (props) => {

  const [showHelp, setShowHelp] = useState(false)  

  return (
            <Card className='telbox'>
                  <Row>
                    <Col sm='4' xs='4' style={{fontSize:'0.84em',paddingTop:'8px'}}><b>Telegram</b></Col>
                    <Col sm="4" xs='4' style={{textAlign: 'left'}}>
                      <AppSwitch className='mx-2 switch-label' size='lg' disabled={false} variant='pill' 
                          onChange={props.handleUnitWays} data-checked="On" data-unchecked="Off" checked={props.checked} color='info' name='unitways_3'/> 
                    </Col>
                    <Col sm='4' xs='4' style={{paddingTop:'6px'}}><a target='_blank' rel="noopener noreferrer" title='Sign up for this Telegram bot' 
                            href={`https://telegram.me/keebusbot/?start=reg_${props.idUser.substr(8)}`}>SIGN </a>
                        <i className="fa fa-question-circle" 
                          style={{paddingLeft:'4px', cursor: 'pointer'}} 
                          onClick={ () => setShowHelp(!showHelp) } 
                          aria-hidden="true">
                        </i>
                    </Col>
                  </Row>
                { showHelp &&
                  <SlideDown><Row style={{padding:'14px 6px 4px 6px', marginTop: '12px', backgroundColor: '#EEE', fontSize:'.8em', color: '#006c8c'}}>
                      <Col> To receive Telegram alerts from KeebusBot: 
                            <ul>
                              <li>1. Click on <b><a target='_blank' rel="noopener noreferrer" title='Sign up for this Telegram bot' 
                            href={`https://telegram.me/keebusbot/?start=reg_${props.idUser.substr(8)}`}>SIGN </a></b></li>
                              <li>2. Go to the new browser page</li>
                              <li>3. Click on <b>SEND MESSAGE</b></li>
                              <li>4. Click <b>START</b> on Telegram</li>
                            </ul>
                       </Col>
                    </Row>
                  </SlideDown>
                }

                  <Row style={{marginTop:'14px', textAlign: 'center'}}>
                    <Col xs="2">
                        ID     
                    </Col>
                    <Col xs="7" style={{textAlign: 'left'}}>
                            <input className='form-control'
                                type='number'    
                                onChange={props.handleChange}
                                name="telegram" 
                                value={props.telegram || ''}
                            /> 
                    </Col>
                    <Col xs="3">
                    { props.telegram && props.telegram.length>7 && <Button title="test Telegram" className="minbutton" onClick={props.testTelegram} block color="info"><b>T</b></Button> }
                    </Col>
                  </Row>
             </Card> 

  )
}