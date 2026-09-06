import React from 'react';
import { CardBody, InputGroupText, Col, FormGroup, Input, InputGroupAddon, Label, Row } from 'reactstrap';
import Loader from './Loader';
import PropTypes, { number } from "prop-types";

const FormCard = (props) => {
    const {data} = props;
    return (
      <CardBody>
          <FormGroup>
            <Label htmlFor="nameUnit">Device</Label>
            <h4>{ !data.loading ? data.active.idUnit : '----- -----' }</h4>
          </FormGroup>
          <FormGroup className="markedselector">
            <Label htmlFor="unit">Unit selector</Label>
            <InputGroupAddon addonType="prepend">
              <a href="/forms" title="live values"><InputGroupText><i className="fa fa-microchip"></i></InputGroupText></a>
              <Input type="select" name="unitlist" id="unitlist" onChange={props.handleUnits} value={data.active.idDevice}>
                { data.electrons.map((unit,key) => <option key={key} value={unit.idDevice}>{unit.idUnit}</option>) }
            </Input>
            </InputGroupAddon>
          </FormGroup>
          <FormGroup style={{paddingBottom: '10px', marginTop:'20px'}}>
            <Label htmlFor="nameUnit"><b>Location</b></Label>
          {data.place_name && <p className="small" style={{color: '#222'}}>{data.place_name}</p> }
      
          {!data.loading ?
            <h5><a style={{color: '#8214f7', letterSpacing: '-0.5px'}} target='_blank' rel="noopener noreferrer"
              href={`http://maps.google.com/maps?q=${data.original.latitude},${data.original.longitude}`}>
                <i className="fa fa-globe"></i>&nbsp;&nbsp;{data.original.latitude!==0 ? data.original.latitude.toFixed(5) : '--.-----'},&nbsp;{data.original.longitude!==0 ? data.original.longitude.toFixed(5) : '--.-----'} 
                <span style={{fontSize:'9px'}}> go to Google Maps</span></a></h5>
          : 
            <Loader gif='locate.gif'/>
          }
          </FormGroup>  
          <hr/>  
          <FormGroup style={{paddingTop:'10px'}}>
            <Label htmlFor="nameUnit"><b>SIM vitals</b></Label>
            <Row>
              <Col style={{float:'right', display:'block'}} className='small'><br/>Remaining life:</Col>
              <Col>
              <h3 style={{float:'right',paddingRight:'20px',color:`${data.quota.pcnt>0.1 ? '#222' : 'red'}` }}>
                  <b>{!data.loading ? Math.round(data.quota.pcnt*100) : '--' }</b>% </h3>
                  </Col>
            </Row><br/>
            <Row>
              <Col xs="5" style={{float:'right', display:'block'}} className='small'>End of service:</Col>
              <Col><h6 style={{float:'right',paddingRight:'20px'}}>{!data.loading ? data.quota.dateAprox : '-- --- ----'}</h6></Col>
            </Row><br/>
            <Row>
              <Col className='small' style={{color:'#1583f7'}}><i>* friendly reminders will be sent to you close to the expiration date to renew the service.</i></Col>
            </Row>
          </FormGroup>
      </CardBody>
    ) 
  } 

  FormCard.propTypes = {
    data: PropTypes.shape({
      original: PropTypes.shape({
        latitude: number,
        longitude: number
      }),
      quota: PropTypes.object.isRequired
    })
  } 

  FormCard.defaultProps = {
    data: { original: {latitude: 0, longitude: 0} } 
  }

  export default FormCard;