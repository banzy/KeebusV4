import React from 'react';
import { Row, Card, Col, CardBody, CardHeader } from 'reactstrap';
import { AppSwitch } from '@coreui/react';

export default (props) => {

  return (
            <Card className="form">
              <CardHeader>
                  <Row>
                  <Col>
                      <strong>Zero Voltage</strong>
                      <small> alert</small>
                    </Col>

                  </Row>
                </CardHeader>

                <CardBody>
                  <Row>
                    <Col xs="1"><div style={{position: 'relative'}} title="enable alert" className={`led ${props.zerovoltage ? 'connected' : ''}`}></div></Col>
                     <Col xs="4" style={{paddingLeft: 0}}>
                         <AppSwitch className='mx-2 switch-label' size='lg' disabled={false} variant='pill' 
                          onChange={props.handleZeroVolt} data-checked="On" data-unchecked="Off" checked={props.zerovoltage ? true : false} color='warning' name={`zerovoltage`}/> 
                        
                    </Col>
                    <Col xs="6" className="center" style={{paddingLeft: 0, marginRight: 0}}>
                    <span className='btn-push test' onClick={props.testZeroVolts}><b>
                              {props.loadingZeroVolts ? <span className="spinner-border spinner-border-sm" style={{marginLeft:'12px',marginRight:'12px'}} role="status" aria-hidden="true"></span> : 'test' }
                              </b></span> 
                    </Col>
                  </Row>
                </CardBody>
             </Card> 

  )
}