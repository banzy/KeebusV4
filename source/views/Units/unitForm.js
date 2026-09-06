import React, { useState, useEffect } from 'react';
import { Row, FormGroup, Label, Button, Col, CardBody } from 'reactstrap';
import { useForm } from "react-hook-form";
import { AppSwitch } from '@coreui/react'
const styles = {
  input: {
    width: "100%"
  }
}


export default (props) => {
  const { register, handleSubmit, errors, formState } = useForm({
    mode: "onBlur",
  })

   const [unit, setUnit] = useState({})

   function handleChange(e){
      const {name,value} = e.target;
      setUnit( {...unit, [name]:value })
  }

  function handleSwitch(e){
      const {checked} = e.target;
      console.log(checked)
      setUnit( { ...unit, enabled: checked })
  }

   useEffect(() => {
       setUnit(props.unit)
   }, [props.unit])


  return (
    <CardBody className='contanerUnit units'>
        <form onSubmit={handleSubmit(props.onSubmit)}> 

            <FormGroup row>
            <Col sm="5">
                  <Label htmlFor="text-input">ID Unit</Label>
                  <input className='form-control'
                    onChange={handleChange}
                    name="idDevice" 
                    ref={register({ 
                        required: true,
                         minLength: 9,
                         maxLength: 9
                    })}
                    style={{ ...styles.input, borderColor: errors.name && "red" }}
                    value={unit.idDevice || ''}
                /> 
                </Col>
                <Col sm="5">
                 <Label htmlFor="text-input">Unit name</Label>
                 <input className='form-control'
                    name="idUnit"
                    onChange={handleChange}
                    ref={register({ 
                        required: true,
                        minLength: 2,
                        maxLength: 20
                    })}
                    style={{ ...styles.input, borderColor: errors.name && "red" }}
                    value={unit.idUnit || ''}
                /> 
                </Col>

                <Col sm="2">
                 <Label htmlFor="text-input"></Label><br/>
                 <AppSwitch className='mx-2 switch-label' size='lg' variant='pill' color='warning' name='swenabled' 
                         data-checked="On" data-unchecked="Off" onChange={handleSwitch} checked={unit.enabled} />
                  <input className='form-control' type='hidden'
                    name="enabled"
                    ref={register({ 
                      required: true
                    })}
                    style={{ ...styles.input }}
                    defaultValue={unit.enabled}
                /> 
                </Col>

                <Col sm="5">
                  <Label htmlFor="text-input">ID Device - Particle</Label>
                  <input className='form-control'
                      name="deviceID"
                      onChange={handleChange}
                      ref={register({ 
                          required: true, 
                          minLength: 1
                      })}
                      style={{ ...styles.input, borderColor: errors.id && "red" }}
                      value={unit.deviceID || '' }
                  /> 
                </Col>
                <Col sm="5">
                  <Label htmlFor="text-input">ICCID</Label>
                  <input className='form-control'
                      name="ICCID"
                      onChange={handleChange}
                      ref={register({ 
                          required: false, 
                          minLength: 0
                      })}
                      style={{ ...styles.input, borderColor: errors.id && "red" }}
                      value={unit.ICCID || ''}
                  /> 
                </Col>
                <Col sm="2"></Col>
                </FormGroup>
                <FormGroup row>
                <Col sm="4" >
                  <Label htmlFor="text-input">Company</Label>
                  <input className='form-control'
                      name="company"
                      onChange={handleChange}
                      ref={register({ 
                          required: false,
                          minLength: 3,
                          maxLength: 3,
                          pattern: /^[0-9]+$/i
                      })}
                      style={{ ...styles.input, borderColor: errors.id && "red" }}
                      placeholder=""
                      value={unit.company || ''}
                  /> 
                </Col>
                <Col sm="4">
                  <Label htmlFor="text-input">Firmware</Label>
                  <input className='form-control'
                    name="firmware"
                    onChange={handleChange}
                    ref={register({ 
                        required: false,
                        minLength: 4,
                        maxLength: 20
                    })}
                    style={{ ...styles.input, borderColor: errors.name && "red" }}
                    placeholder=""
                    value={unit.firmware || ''}
                /> 
                </Col>
                <Col sm="4" >
                  <Label htmlFor="text-input">Simplify</Label>
                  <input className='form-control'
                    name="simplify"
                    onChange={handleChange}
                    ref={register({ 
                        required: false,
                        minLength: 1,
                        maxLength: 3,
                        pattern: /^[0-9]+$/i
                    })}
                    style={{ ...styles.input, borderColor: errors.name && "red" }}
                    placeholder=""
                    value={unit.simplify || 0}
                /> 
                </Col> 
              </FormGroup>
              <FormGroup row>
                <Col sm="4">
                   <Label htmlFor="text-input">Def. Unit</Label>
                    <input className='form-control'
                      name="defunit"
                      onChange={handleChange}
                      ref={register({ 
                          required: false,
                          minLength: 1,
                          maxLength: 8,
                      })}
                      style={{ ...styles.input, borderColor: errors.id && "red" }}
                      placeholder=""
                      value={unit.defunit || ''}
                  /> 
                </Col>
                <Col sm="4">
                  <Label htmlFor="text-input">Def. key</Label>
                  <input className='form-control'
                    name="defkey"
                    onChange={handleChange}
                    ref={register({ 
                        required: false,
                        minLength: 3,
                        maxLength: 6
                    })}
                    style={{ ...styles.input, borderColor: errors.name && "red" }}
                    placeholder=""
                    value={unit.defkey || 'PW0'}
                /> 
                </Col>
                <Col sm="4">
                  <Label htmlFor="text-input">Def. scale</Label>
                  <input className='form-control'
                    name="defscale"
                    onChange={handleChange}
                    ref={register({ 
                        required: false,
                        minLength: 1,
                        maxLength: 6,
                        pattern: /^[0-9]+$/i
                    })}
                    style={{ ...styles.input, borderColor: errors.name && "red" }}
                    placeholder=""
                    value={unit.defscale || 1000}
                /> 
                </Col>
            </FormGroup>

           <Row style={{textAlign:'right',marginTop:'40px'}}>
              <Col md='3' sm='2' xs='0'>
              </Col>
              <Col md='4' sm="4" xs='6'>
                <Button type="submit" name="update" size="md" color="danger"><i className='fa fa-check'></i>  update</Button> 
              </Col>
              <Col md='4' sm="4" xs='6'>
                <Button disabled={formState.isSubmitting} name="clone" type="submit" size="md" color="success"><i className='fa fa-copy'></i>  clone</Button> 
              </Col>
           </Row>
       </form>
    </CardBody>
  )
}