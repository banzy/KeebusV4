import React, { useState, useEffect } from 'react';
import { Card, CardHeader, Button } from 'reactstrap';
import axios from 'axios';
import socketIOClient from 'socket.io-client';
import tools from '../modules/tools';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Config from '../components/config';
import EventsMap from './EventsMap';
import DatePicker from './DatePicker'
//import Hooks from '../components/hooksobject'; //ok
// import AppContext from '../components/AppContext';

const LIMIT_EVENTS = 128;
const socket = socketIOClient(Config.socketURL);
// const Loading = () => <div className='microGif'><img alt="gif" src={`/assets/gif/${Config.minigif}`}/></div>;

// function Context(){ return useContext(AppContext) }

const Events = () => {
    console.time('timer'); 
    const [unit] = useState(tools.getStorage('activeUnit'));
    const [events, setEvents] = useState(null);
    const [widgets, setWidgets] = useState({});
    const [rangeAct, setRangeAct] = useState(null);

    const [ran,setRan] = useState(null);

    const getEvents = async (unit,range) =>{
        const obj = {collection: 'events', query: { idDevice: unit, range }, projection: {_id:0, idDevice: 0, ways:0 }, limit: LIMIT_EVENTS, sort:-1 }
        console.log('obj',obj)
        return axios.post(`${Config.serverURL}/getrecords`, obj).then(res => { return res.data }).catch(error => { return error });
    }

     // query: {unit: this.state.unit, idTime: {$gte: "2020-04-09T19:56:00Z" }}
    const getWidgets = async unit =>{
        const obj = {collection: 'widgets', query: { idDevice: unit }, projection: {_id:0, idDevice: 0, deviceID: 0 }, limit:1 }
        return axios.post(`${Config.serverURL}/getrecords`, obj).then(res => { return res.data }).catch(error => { return error });
    }
      
    // console.log('hook',Context())

    async function setterElements(u,range,cb){
        setEvents(await getEvents(u,range));
        if (u!==unit) setWidgets((await getWidgets(u))[0]);
        setRangeAct(range);
        cb(u)
    }

    function onDatesChange(e){
        const start = e.startDate;
        const end = e.endDate;
        console.log(start, end)
        console.log(tools.objectIdFromEpoch(start), tools.objectIdFromEpoch(end))
        setterElements(unit[0],[tools.objectIdFromEpoch(start),tools.objectIdFromEpoch(end)],()=>{});
    }

    useEffect(() => {
        (async ()=> {
            const storage = await tools.getStorageProm('activeUnit')
            //console.log('storage',storage)
            socket.emit('refresh',{'idDevice': storage[0] });
            setterElements(storage[0],null,()=>{});
           // console.timeEnd('timer');
            socket.on('events', async data => {
                if (data.event && data.event!=='COM') {
                    toast.info(<div><span className="titletoast">Event {data.event}</span> registered!</div>);
                    setterElements(unit[0],null, () =>{
                        document.getElementById(0).classList.add("show");
                        document.getElementById('rwp_0').classList.add("active");
                        setRan(Date.now())
                    })
                }
            })
        })()
    },unit);  // eslint-disable-line react-hooks/exhaustive-deps

    //  const handleClick = async (unit) => {
    //         console.log(unit);
    //         setUnit(["110010006", "NeveraCamin"]);
    //  }

     return (
           <div>
                 <ToastContainer closeButton={false} hideProgressBar={true} />
                <Card>
                   
                    <CardHeader className="strech">
                    {/* <Hooks.Joke /> */}
                        Events from <strong>{unit[1]}</strong>
                    </CardHeader>
                   <div className='dateRange'>
                     <DatePicker onChangeDate={e => onDatesChange(e)} />           
                    { rangeAct!==null && <Button color="success" onClick={()=>setterElements(unit[0],null,()=>{})} style={{marginLeft:'22px', padding:'12px 20px'}}>now</Button> }
                    </div>
                    <div className="events" style={{marginTop: '20px'}}>
                        <EventsMap events={events} ran={ran} widgets={widgets} /> 
                    </div>
                </Card>  
            </div>
        ) 
    }  

export default Events