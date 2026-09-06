import React from 'react';
import axios from 'axios';
import Config from '../components/config';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import UnitsContext from './unitsContext';
import UnitForm from './unitForm';
import WidgetForm from './widgetForm';
import Actions from './actionsForm';

export default () => {
   
  const { objContext, setObjContext } = React.useContext(UnitsContext);
  const obj = objContext || {};
  const unit = obj.unit || {};
  const widgets = obj.widgets || {};
 
  const handleChangeWd = (e) => {
    const {name,value} = e.target;
   // console.log(name,value);

    if (name.indexOf('FS')!==-1) {
        const carr = name.split('_');
        const newContextWidget = {...widgets }
        newContextWidget[carr[0]].coef[carr[1]] = parseFloat(value) 
        setObjContext({ widgets: newContextWidget })
    } else {
        setObjContext({ widgets: {...widgets, [name]: value }})
    }
  }

  async function getUnits(unit) {
    const obj = {
      collection: 'units',
      query: { idDevice: unit },
      projection: {idDevice: 1}
    }
    return await axios.post(`${Config.serverURL}/getrecords`, obj).then(res => res.data ).catch(err => err ) 
  }

  async function onSubmit(data,e) {
     // console.log('data',data);
      const brandUnit = {...unit};
      Object.keys(data).forEach(key => brandUnit[key] = data[key])
      const _id = brandUnit._id;
      delete brandUnit._id;
      const widgetsObj = {...objContext.widgets};
      const idW = widgetsObj._id;
      delete widgetsObj._id;
      widgetsObj.deviceID = brandUnit.deviceID;
      widgetsObj.idDevice = brandUnit.idDevice;
      brandUnit.simplify = parseInt(brandUnit.simplify) || 0;
      brandUnit.defscale = parseInt(brandUnit.defscale) || 1000; 
      brandUnit.enabled = String(brandUnit.enabled) === 'true' ? true : false; 

      if (e.nativeEvent.submitter.name==='clone'){
          
          const existantUnits = await getUnits(brandUnit.idDevice)
          let err = false;
          if (existantUnits.length > 0) { err = true; toast.error(<div><span className="titletoast">Error: </span> {existantUnits.length} unit with ID: {brandUnit.idDevice}</div>)}

          if (!err && unit.deviceID!==brandUnit.deviceID && unit.idDevice!==brandUnit.idDevice && unit.idUnit!==brandUnit.idUnit && unit.ICCID!==brandUnit.ICCID && brandUnit.ICCID!==0) {
              delete brandUnit.master;
              const clonedUnit = await axios.post(`${Config.serverURL}/insertRecord`, {collection: 'units', data: brandUnit } ).then(res => res.data ).catch(err => err ) 
              const clonedWidget = await axios.post(`${Config.serverURL}/insertRecord`, {collection: 'widgets', data: widgetsObj } ).then(res => res.data ).catch(err => err ) 
              toast.success(<div style={{color: '#FFF', fontSize:'.8em'}}><span className="titletoast">Cloned:</span>{clonedUnit}<br/> {clonedWidget}</div>);
              setObjContext({ widgets: {...widgetsObj, _id: idW }, n: objContext.n + 1 });
          }else{
              toast.warning(<div style={{color: '#444', fontSize:'.8em'}}><span className="titletoast"></span> ID Device, ID Unit and Name must be different!</div>);
          }

      } else {
          //console.log('widgetsObj',widgetsObj)
          const units = await axios.post(`${Config.serverURL}/updateRecord`, {collection: 'units', select: { _id }, data: brandUnit }).then(res => res.data).catch(err => err );
          const widget = await axios.post(`${Config.serverURL}/updateRecord`, {collection: 'widgets', select: { _id: idW }, data: widgetsObj }).then(res => res.data ).catch(err => err );  
          (units.updated || widget.updated) && toast.success(<div style={{color: '#FFF', fontSize:'.8em'}}><span className="titletoast"> OK </span>Unit updated</div>);
          setObjContext({ widgets: {...widgetsObj, _id: idW}, n: objContext.n + 1 });
      }
  }

  return (
      <>
          <ToastContainer closeButton={false} hideProgressBar={true} />
          <UnitForm unit={unit} onSubmit={onSubmit} />
          <WidgetForm handleChangeWd={handleChangeWd} />
          <Actions id={unit.deviceID} idUnit={unit.idDevice} />
      </>
  )
}

//  https://reedbarger.com/how-to-use-react-hook-form-for-dead-simple-forms/
//  axios.post(`${Config.serverURL}/getRecords`, {collection: 'units', query: { _id: brandUnit._id }}).then(res => { console.log(res.data) }).catch(err => { return err })