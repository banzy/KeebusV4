import React from 'react';
import { FormGroup, Label, Col, CardBody } from 'reactstrap';
import UnitsContext from './unitsContext';

const styles = {
  input: {
    width: "100%"
  }
};

export default (props) => {

  const { objContext } = React.useContext(UnitsContext);  
  const obj = objContext || {};

  return (
    obj.widgets!==undefined &&
    <CardBody className='contanerUnit units'>
            <FormGroup row>
                <Col sm="8">
                  <Label htmlFor="text-input">ID Device - Particle</Label>
                  <input className='form-control'
                      name="deviceID"
                      disabled
                      style={{ ...styles.input }}
                      value={obj.widgets.deviceID || '' }
                  /> 
                </Col>
                <Col sm="4">
                  <Label htmlFor="text-input">Def key</Label>
                  <input className='form-control'
                      name="defkey"
                      onChange={props.handleChangeWd}
                      style={{ ...styles.input }}
                      value={obj.widgets.defkey || ''}
                  /> 
                </Col>
        </FormGroup>
        <FormGroup row>
           { obj.widgets && obj.widgets.FS1 && obj.widgets.FS1.coef &&
                <>
                <Col sm="3">
                  <Label htmlFor="text-input">FS1 coef A</Label>
                  <input className='form-control'
                      name="FS1_a"
                      type='number'
                      onChange={props.handleChangeWd}
                      style={{ ...styles.input }}
                      value={ obj.widgets.FS1.coef.a || 1}
                  /> 
                </Col>
                 <Col sm="3">
                  <Label htmlFor="text-input">FS1 coef B</Label>
                  <input className='form-control'
                      name="FS1_b"
                      type='number'
                      onChange={props.handleChangeWd}
                      style={{ ...styles.input }}
                      value={ obj.widgets.FS1.coef.b || 0}
                  /> 
                </Col>  
                </>
            } 

          { obj.widgets && obj.widgets.FS2 && obj.widgets.FS2.coef &&
                <>
                <Col sm="3">
                  <Label htmlFor="text-input">FS2 coef A</Label>
                  <input className='form-control'
                      name="FS1_a"
                      type='number'
                      onChange={props.handleChangeWd}
                      style={{ ...styles.input }}
                      value={ obj.widgets.FS2.coef.a || 1}
                  /> 
                </Col>
                 <Col sm="3">
                  <Label htmlFor="text-input">FS2 coef B</Label>
                  <input className='form-control'
                      name="FS1_b"
                      type='number'
                      onChange={props.handleChangeWd}
                      style={{ ...styles.input }}
                      value={ obj.widgets.FS2.coef.b || 0}
                  /> 
                </Col>  
                </>
            } 
            </FormGroup>

    </CardBody> 
    
  )
}