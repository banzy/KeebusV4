import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { FormGroup, Label, CardBody, Col } from 'reactstrap';
import Config from '../components/config';
import UnitsContext from './unitsContext';
const log = JSON.parse(sessionStorage.getItem('user'));

export default () => {

    const [companies, setCompanies] = useState([])
    const [units, setUnits] = useState([])
    const [masters, setMasters] = useState([]);
    const [masterOn, setmasterOn] = useState('');
    const { objContext, setObjContext } = React.useContext(UnitsContext)

    const handleChange = async (e) => {
        const {name,value} = e.target;
        //console.log(name,value)
        name==='company' && checkUnits(value); 
        if (name==='units') {
          const selUnit = units.filter(unit => unit._id === value);
          setObjContext({ unit: selUnit[0], widgets: await getWidgets(selUnit[0].idDevice) })
        }

        if (name==='masters') {
          if (value==='0') {
            setmasterOn('')
            checkUnits('001') 
          } else {
            setmasterOn('hidden');
            const selUnit = masters.filter(unit => unit._id === value);
            setObjContext({ unit: selUnit[0], widgets: await getWidgets(selUnit[0].idDevice) })
          }
        }
    }

    useEffect(() => {
        refreshUnits(objContext.company)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [objContext]) 

    useEffect(() => {
      axios.post(`${Config.serverURL}/distincts`, { collection: 'units',field: 'company' }).then(res => 
        setCompanies(res.data.sort()) 
      ).catch(err => err ) 
  
      axios.post(`${Config.serverURL}/getrecords`, { collection: 'units', query: { master:  { $exists: true }}, sort: {master:1} }).then(res => 
         setMasters(res.data) 
      ).catch(err => err ) 
      
      checkUnits('001')
      // eslint-disable-next-line react-hooks/exhaustive-deps 
    }, []) 


    async function getUnits(company) {
      const obj = {
        collection: 'units',
        query: { company },
        sort: {idDevice: 1},
      }
      const axiosConfig = {
        headers: {
            'Content-Type': 'application/json',
            "Access-Control-Allow-Origin": "*",
            "Authorization": log.token
        }
      }
      return await axios.post(`${Config.serverURL}/recordsAuth`, obj, axiosConfig).then(res => res.data ).catch(err => err ) 
    }

    async function getWidgets(idDevice) {
      const obj = {
        collection: 'widgets',
        query: { idDevice }, 
        limit:1
      }
      const axiosConfig = {
        headers: {
            'Content-Type': 'application/json',
            "Access-Control-Allow-Origin": "*",
            "Authorization": log.token
        }
      }
      return await axios.post(`${Config.serverURL}/recordsAuth`, obj, axiosConfig).then(res => res.data[0] || [] ).catch(err => err ) 
    }

    async function checkUnits(company) {
          const units = await getUnits(company);
          setUnits(units);
          setObjContext({ unit: units[0], widgets: await getWidgets(units[0].idDevice), company })  // a:1, b:2 OK too 
    }
    async function refreshUnits(company) {
      const units = await getUnits(company);
      setUnits(units)
    }

    //selected={ company==='003' ? 'selected' : '' }

    return (
        <CardBody className='contanerUnit'>
               <FormGroup row>
                        <Col md="2">
                        <Label htmlFor="role">Company</Label>
                          <select name="company" className={`form-control ${masterOn}`} onChange={handleChange} value={objContext.company}> 
                            { companies.map((comp,i) => 
                                  <option key={i} value={comp}>{comp}</option>
                            ) }
                          </select>
                        </Col>

                        <Col md="6">
                        <Label htmlFor="role">Unit</Label>
                          <select name="units" className={`form-control ${masterOn}`} onChange={handleChange}> 
                           { units.map((unit,i) =>            
                              <option key={i} value={unit._id}>{unit.idDevice} - {unit.idUnit}</option>
                           )}
                          </select>
                        </Col>

                        <Col md="4">
                        <Label htmlFor="role">Master</Label>
                          <select name="masters" className='form-control' onChange={handleChange}> 
                            <option value="0"> ---- master ---- </option>
                            { masters.map((mt,i) =>            
                              <option key={i} value={mt._id}>{mt.master}  -  {mt.idUnit}</option>
                           )} 
                          </select>
                        </Col>
               </FormGroup>
       </CardBody>
    )
}