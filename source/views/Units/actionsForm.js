import React,{useState, useEffect} from 'react';
import { Row, Input, Col, CardBody, Button } from 'reactstrap';
import socketIOClient from 'socket.io-client';
import tools from '../modules/tools';
import Config from '../components/config';
// import UnitsContext from './unitsContext';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

const socket = socketIOClient(Config.socketURL);

const Buttons = (props) => {
    return <Col sm={props.sm || 2} xs={props.xs || 4} style={{textAlign:'left',marginBottom: '18px'}}>
            <Button type='button' name={props.action} size='md' disabled={props.disabled || props.loader || false} 
                style={{minWidth: '80px'}} onClick={props.handleAction} color={props.color || 'warning'}>
                {props.loader ? <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> 
                    : <><i className='fa fa-rss'></i> {props.title || props.action}</> } 
            </Button> 
        </Col>
}


export default (props) => {
   
    const [keebusParams, setKeebusParams] = useState({TXD: '', KID: '', KAL: ''})
    const [genericResp, setGenericResp] = useState(setDefault())
    const [loading, setLoading] = useState(setDefault())
   // const [terminal, setTerminal] = useState('')

    function setDefault(){
        const btns = ['setevents', 'config', 'KID', 'TXD', 'KAL','RST_1','RL0_1','RL0_0','IL0_TEST','BEE_2','TXN_'];
        const btnsLoaders = {};
        btns.forEach(b => btnsLoaders[b] = false);
        return btnsLoaders
    }


    function handleChange(e){
        let {name,value} = e.target;
       // console.log(name,value);
        name = name.substring(1);
        setKeebusParams({...keebusParams, [name]: value })
    }

    useEffect(() => {
        socket.emit('refresh',{'idDevice': props.idUnit });
        socket.on('events', data => {
            //console.log(data.event)
            data.event && data.event!=='COM' && tools.isOutOfRebound(300) && 
                    toast.success(<div><span className="titletoast"> IL0 TEST </span> event OK</div>)
        })
        setLoading(setDefault());
        setKeebusParams({...keebusParams, KAL:'', KID: props.idUnit })
       // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [props.idUnit])

    async function handleParticleResp(e){
        const name = e.target.name;
        //console.log(keebusParams[name])
        setLoading({...loading, [name]: true});
        const action = keebusParams[name]==='' ? `${name}_` : `${name}_${keebusParams[name]}`
        console.log(name,action);
        if (name && name.length>2) {
            const resp = await tools.interactWithParticle(props.id, 'config', action, 3);
            if (resp) {   
                if (Number.isInteger(resp)) setKeebusParams({...keebusParams, [name]: resp })
                toast.success(<div><span className="titletoast"> Config </span> {action} OK</div>)
            } else { 
                toast.error(<div><span className="titletoast"> Error </span> in config {action} </div>)
            }
        }
        setLoading({...loading, [name]: false})
   }
   function ElectronEnabled(){
        const KID = keebusParams.KID;
        return (KID && String(KID).substring(0,2)!=='12') ? true : false
   }

    async function handleGeneric(e){
        const {name} = e.target;
        setLoading({...loading, [name]: true});
        const action = document.getElementById(`v_${name}`).value;
        if (action && action.length>3 && action.substring(3,4)==='_') {
            const resp = await tools.interactWithParticle(props.id, name, action.toUpperCase(), 3);
            if (resp) {   
                setGenericResp({...genericResp, [name]: ` ${resp}` })
                toast.success(<div><span className="titletoast"> Generic call </span> {action} OK</div>)
            } else { 
                toast.error(<div><span className="titletoast"> Error </span> in generic call {action} </div>)
            }
            setLoading({...loading, [name]: false})
        }
    }

   async function handleBtnAction(e){
     const action = e.target.name;
     console.log('action',action)
     setLoading({...loading, [action]: true});
     if (action && action.length>2) {
        const resp = await tools.interactWithParticle(props.id, action.indexOf('TEST')===-1 ? 'config' : 'setEvents', action, 3);
        if (resp) {   
            toast.success(<div><span className="titletoast"> Call </span> {action} OK</div>)
        } else { 
            toast.error(<div><span className="titletoast"> Error </span> in call {action} </div>)
        }
     }
     setLoading({...loading, [action]: false})
  }

  return (
    <>
        <ToastContainer closeButton={false} hideProgressBar={true} />
        <CardBody className='contanerUnit' style={{ marginTop:'0', paddingTop:'0' }}>  
            <Row style={{textAlign:'right', marginBottom:'20px'}}>
                {/* <Col xs='12' style={{textAlign:'center', marginBottom:'8px'}}>{terminal}</Col> */}

                <Col sm='2' xs='6'>
                    <Input type='number' name='vKID' onChange={handleChange} style={{width: '120%', padding:'0px 8px'}} value={keebusParams.KID || ''}/> 
                </Col>
                <Buttons xs='6' action='KID' color='info' loader={loading.KID} handleAction={handleParticleResp} />
                <Col sm='2' xs='6'>
                    <Input type='number' name='vTXD' onChange={handleChange} style={{width: '120%', padding:'0px 8px'}} value={keebusParams.TXD}/> 
                </Col>
                <Buttons xs='6' action='TXD' color='info' loader={loading.TXD} handleAction={handleParticleResp} />
                <Col sm='2' xs='6'>
                    <Input type='number' name='vKAL' onChange={handleChange} disabled={ElectronEnabled()} style={{width: '120%', padding:'0px 8px'}} value={keebusParams.KAL}/> 
                </Col>
                <Buttons xs='6' action='KAL' title='KAL*' color='info' loader={loading.KAL} disabled={ElectronEnabled()} handleAction={handleParticleResp} />
                <Buttons action='RST_1' title='REBT' color='primary' loader={loading.RST_1} handleAction={handleBtnAction} />
                <Buttons action='IL0_TEST' title='IL0 TST' loader={loading.IL0_TEST} handleAction={handleBtnAction} />
                <Buttons action='BEE_2' title='BEE 2' loader={loading.BEE_2} handleAction={handleBtnAction} />
                <Buttons action='RL0_1' loader={loading.RL0_1} handleAction={handleBtnAction} />
                <Buttons action='RL0_0' loader={loading.RL0_0} handleAction={handleBtnAction} />
                <Buttons action='TXN_' title='TXN*' loader={loading.TXN_} handleAction={handleBtnAction} />
                </Row>
                <Row>
                <Col sm='6'>
                        <div className="device-functions__function">
                            <span className="device-functions__function__fnicon">f</span>
                            <span className="device-functions__function__name">setEvents</span>
                               <strong>{genericResp.setevents}</strong>
                            <div className="device-functions__function__argument">
                            <input max="63" type="text" placeholder="Argument" id="v_setevents" name='v_setevents' className="ember-text-field"/>
                            <Button type='button' size='md' color='info' name='setevents' onClick={handleGeneric}>
                               {loading.setevents ? <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> : 'CALL' }
                            </Button> 
                            </div>
                        </div>
                </Col>
                <Col sm='6'>
                        <div className="device-functions__function">
                            <span className="device-functions__function__fnicon">f</span>
                            <span className="device-functions__function__name">config</span>
                                <strong>{genericResp.config}</strong>

                            <div className="device-functions__function__argument">
                                <input max="63" type="text" placeholder="Argument" id="v_config" name='v_config' className="ember-text-field"/>
                                <Button type='button' size='md' color='info' name='config' onClick={handleGeneric}>
                                   {loading.config ? <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> : 'CALL' }
                                </Button> 
                            </div>
                        </div> 
                </Col>  
            </Row> 
        </CardBody>
    </>
  )
}