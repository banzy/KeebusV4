import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Card, CardHeader, Input } from 'reactstrap';
import axios from 'axios';
import { useSelector } from 'react-redux';
import socketIOClient from 'socket.io-client';
import tools from '../modules/tools';
import stptools from './stptools';
import { AppSwitch } from '@coreui/react'
import { ToastContainer, toast } from 'react-toastify';
// import {useScreenWidth} from '../components/hooks' 
import Loader from '../modules/Loading';
import 'react-toastify/dist/ReactToastify.css';
import Config from '../components/config';
const HOST = Config.serverURL;
// const LIMIT_EVENTS = 128;
const socket = socketIOClient(Config.socketURL);
const REFRESH_TIME = 3 * 60 * 1000;
const MICRO_STOPS_THR_MINS = process.env.REACT_APP_MICROSTOPS || 2; 
const FILTER_MSTOPS = true;
const DAYS_PAST = 0; // warning!!!
const FULL_POSTING = !true;
const AUTOMATIC_REPORT = true;
const RED_ALERT = false;
// const Loading = () => <div className='microGif'><img alt="gif" src={`/assets/gif/${Config.minigif}`}/></div>;

console.log('MICRO_STOPS_THR_MINS',MICRO_STOPS_THR_MINS-1)

const Stops = () => {
    //const KEEP_INDIC_ROW = parseInt(window.innerHeight) < 820;
    const user = JSON.parse(sessionStorage.getItem('user'));
    const activeUnit = JSON.parse(sessionStorage.getItem('activeUnit'));
    // const widthScreen = useScreenWidth();  
    const state = useSelector(state => state.simple?.result?.payload[1])
    const unit = state || tools.getStorage('activeUnit')[1] || ['000','ID A B'];
    const [activeLine, setActiveLine] = useState(user.line)
    const hours = ['06:00', '14:00', '22:00']
    const [liveStop, setLiveStop] = useState(false)
    const [orders, setOrders] = useState({normaStatus:[]})
    const [performance, setPerformance] = useState({arrlines:[], merged: []})
    const [activeCat, setActiveCat] = useState(null)
    const [activeSubCat, setActiveSubCat] = useState([])
    const [zeroblocks, setZeroblocks] = useState([])
    const [zeroblocksFull, setZeroblocksFull] = useState([])
    const [activeBlocks, setActiveBlocks] = useState([])
    const [message, setMessage] = useState('');
    const [groups, setGroups] = useState([])
    const [groupsCats, setGroupsCats] = useState([])
    const [error, setError] = useState(null)
    const [zeroLive, setZeroLive] = useState(false)
    const [processing, setProcessing] = useState(false)
    const [showShiftZeros, setShowShiftZeros] = useState(true)
    const [showReported, setShowReported] = useState(true)
    const [allreported, setAllreported] = useState(false)

    const catcolors = {APRO: 'purple', CAL: 'orange', ENV: 'blue', ORG: 'red', PAL: 'cyan', PROD: 'green'}

    async function axsPoster(obj) { 
        return axios.post(`${Config.serverURL}/apigraph`, obj) 
            .then(res => 
                    res.data
                ).catch(error => { 
                return error 
            })
    }
  
    const reftime = () => {
        return hours
            .filter(hour => {
                const cond = ((Date.now() - tools.epochAthisHMtime(hour))/6e4);
                return cond <= 480 && cond > 0;
            })
            .map(hour => tools.epochAthisHMtime(hour)/1000)[0]
    }

    const getRecords = async (line, limit=2000, dayspast=DAYS_PAST) => {
        const {startTimeHour, endTimeHour} = stptools.startEndTimes(tools.hourFromEpoch())
		const a_time = tools.epochAthisHMtime(`${endTimeHour + 1}:00`, startTimeHour > endTimeHour ? 1 : 0 ) - (dayspast * 86400000);
		const b_time = tools.epochAthisHMtime(`${startTimeHour}:00`,0) - (dayspast * 86400000);
		const lte = tools.objectIdFromEpoch(a_time);
		const gte = tools.objectIdFromEpoch(b_time);
        const obj = { 
            line,
            a: lte.substring(0,8),  // start b
            b: gte.substring(0,8),  // end a
            limit,
            seconds: true
        }
        const {dataset} = await axsPoster(obj);
        // console.log('dataset:',dataset.length)
        setLiveStop((dataset[dataset.length-1][1] - dataset[dataset.length-8][1]) === 0)
        for (let i = 0; i < dataset.length; i++) {
            dataset[i][0] = dataset[i][0] * 1000;
        }
        return dataset || []
    }

    const handleMessageChange = useCallback((event) => {
        event.target?.value && setMessage(event.target.value);
      }, [])

    //   useEffect(() => {
    //     const originalConsoleLog = console.log;
      
    //     // Reference to the <div> where you want to log messages
    //     const logDiv = document.getElementById("logDiv");
      
    //     // Override console.log
    //     console.log = function () {
    //       // Capture the arguments passed to console.log
    //       const args = Array.from(arguments);
      
    //       // Convert the arguments to a string and log to the console
    //       originalConsoleLog.apply(console, args);
      
    //       // Create a <p> element to display the message in the <div>
    //       const logMessage = document.createElement("p");
    //       logMessage.textContent = args.join(" "); // Join arguments into a single string
    //       logDiv.appendChild(logMessage);
    //     }

    //     },[])

    useEffect(() => {
        // socket.on('stopsreturn', (data) => {
        //     console.log('Received message from server:', data);
        //     mainActions();
        // })
    
        const intervalId = setInterval(() => {
            mainActions();
        }, REFRESH_TIME);
    
        return () => {
            clearInterval(intervalId);
            // socket.disconnect();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        mainActions();
        resetSubcat();
       // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [unit, activeLine]);
    

    useEffect(() => {
        const reported = zeroblocks.every(bk => bk.reported)
        const lastzblock = zeroblocks[zeroblocks.length - 1];
        setAllreported(reported)
        if (AUTOMATIC_REPORT && orders.status && orders.status!=='processing' && lastzblock && !lastzblock.reported) { 
            console.log('::: automatic SAPREPORTED')
         //   actionReported('SAPREPORTED',lastzblock, false)
            actionReported('SAPREPORTED',lastzblock, false, (err, result) => {
                err ? console.error("Error:", err) : console.log("Result:", result);
            })
        }
     // eslint-disable-next-line react-hooks/exhaustive-deps
     },[zeroblocks])

     useEffect(() => {
        setZeroLive(liveStop)
     },[liveStop])

    const getOrdersPerformData = async(line, points) => {
        const data = await getRecords(line,points)
        const perform = tools.counterPerformance(data,false) || {arrlines:[], merged: []}
        // console.log('perform ::',perform) 
        const pastMax = tools.epochAthisHMtimePastDays('01:00',4)
        const pastMin = pastMax - (120*60000); //120 mins
        const ods = await parseOrders(line,pastMin) || {normaStatus:[]}
        //console.log('orders: ----------------',ods)
        perform.merged = (perform.arrlines && orders.normaStatus) ? 
             perform.arrlines.map((b, i) => (b === 0 ? (ods.normaStatus[i] > 1 ? ods.normaStatus[i] : 0) : b)) 
            : []; 
        stptools.extendPerformance(perform,5)
        return { data, perform, ods }
    }

    const isZeroLive = () => zeroblocks[0] && zeroblocks[zeroblocks.length - 1].timeblock[1] === performance.tmend/1000;
    
    const mainActions = async () => {
        const [performData, zeroblocksreported] = await Promise.all([
            getOrdersPerformData(activeLine, 2000),
            getZeroBlocksDB(activeLine)
        ])
    
        const { perform, ods } = performData;
        // console.log('ods :::',ods)
        // console.log('perform :::',perform)
        const { updatedperform, blocks } = adjustPerformance(perform, MICRO_STOPS_THR_MINS, FILTER_MSTOPS)
        
        setOrders(ods)
        setPerformance(updatedperform)
        getCategories(activeLine)
    
        const zblocks = blocks.map((block, i) => {
            const isReported = zeroblocksreported.some(zb => block[0] === zb.from);
            const auto_reported = zeroblocksreported.some(zb => (block[0] === zb.from && zb.subcat === "SAPREPORTED"))
            return {
                id: i + 1,
                duration: block[2] / 60,
                from: `${tools.xcd(block[0])}`,
                to: `${tools.xcd(block[1])}`,
                checked: isReported,
                reported: isReported,
                timeblock: block,
                auto_reported
            }
        })
    
        setZeroblocks(filterBlocksOnShift(zblocks))
        setZeroblocksFull(zblocks)
    }
    

    const getCategories = async (line) => {
        const config = { 
            method: 'post',
            url: `${HOST}/SAP_tipos_inc`,
            data: { line } 
        }
        const cats = await axios.request(config).then(res => res.data ).catch(err => err)
       
        if (!cats.error) {
            const groups = tools.vectorFromObjectsKey(cats,'grupo')
            const groupsCats = groups.map(group =>{
                return { [group]: cats.filter(ft => group === ft.grupo) }
            })
            // console.log('request',config)
            // console.log('groupsCats',groups)
            setGroups(groups)
            setGroupsCats(groupsCats)
        } else {
            console.log(cats.error)
            setError(cats.error)
        } 
    } 

    function adjustPerformance(performdata, THR, filtermicrostops) { 
        let blocks = filtermicrostops ? stptools.filterMicroStops(performdata.arrlines, THR) : performdata.arrlines;
        const updatedperform = {...performdata, arrlines: blocks }

        blocks = stptools.splitArrayByZeros(stptools.addTimearr(blocks,performdata.tmstart/1000))
        return { updatedperform, blocks } 
    }

    function resetSubcat(){
        setActiveCat(null)
        setMessage('')
    }
    
    const parseOrders = async (line, b, a = Date.now()) => {
            let ods = null;
            await tools.getAPIorder(line,b,a,'all', data => { 
                const dt = {...data}
                // console.log('data',data)
                dt.normaStatus = tools.arrayToVector(dt.normaStatus,1)
                ods = dt
            })
            return ods
    }

    const CreateLines = React.memo(({performdata={}}) => {
        // console.log('performdata',performdata)
        const {startLine} = stptools.startEndTimes(tools.hourFromEpoch())
        return <div className="arrlines">    
            { tools.arrBarLines(performdata.arrlines,10) } 
            {/* <div className="timebar"></div> */}
            <div className="horizontal-row">
                {Array.from({ length: 11 }, (_, index) => (
                    <span key={index}>
                        {(startLine + index - 1) % 24}
                    </span>
                ))}
            </div>
        </div>  
    })

     const getZeroBlocksDB = async (activeline, limit=16) =>{
        const obj = {
            collection: 'linestops_010',
            query: { line: activeline },  
            projection: {_id:0},
            sort: {_id : -1},
            limit
        }
        const records = await axios.post(`${Config.serverURL}/getrecordsMap`, obj).then(res => res.data).catch(err => console.log(err));
        return records || []
     }

    const actionsReported = async (subcat) => {
         setProcessing(true);
         const actionPromises = [];
        // 0 ----------
        // for (const block of activeBlocks) {
        //   await actionReported(subcat, block)
        //   await tools.delayPromised(1000)
        // }

        // 1 ------------------------------------
        // for (const block of activeBlocks) {
        //  // actionPromises.push(actionReported(subcat, block))
        //  actionPromises.push(actionReported(subcat, block, FULL_POSTING, (err, result) => {
        //         err ? console.error("Error:", err) : console.log("Result:", result);
        //     })
        //  )
        //   await tools.delayPromised(1000)
        // }
        // await Promise.all(actionPromises)
        
        // 2 ------------------------------------
        for (const block of activeBlocks) {
            // Push the actionReported promise
            actionPromises.push(new Promise((resolve, reject) => {
                actionReported(subcat, block, FULL_POSTING, (err, result) => {
                    if (err) {
                        console.error("Error:", err)
                        reject(err)
                    } else {
                        console.log("Result:", result)
                        resolve(result)
                    }
                })
            }))
            actionPromises.push(tools.delayPromised(1000))
        }
        Promise.all(actionPromises)
            .then(() => {
                console.log("All actions completed")
            })
            .catch(error => {
                console.error("An error occurred:", error)
            })
        // end -----------

        setAllreported(zeroblocks.every(bk => bk.reported))
        // socket.emit('stopsaction', {subcat})
    }

    const postIncidence = async (motive = '', tmstart = 0, tmend = 0) => {
        try {
          const config = {
            method: 'post',
            url: `${HOST}/SAP_crea_ticket`,
            data: {
              ref: orders && orders.orders[0] ? parseInt(orders.orders[0].ref) : 0,
              line: activeLine,
              comment: message,
              motive,
              tmstart,
              tmend,
            },
          }
      
          const response = await axios.request(config);
      
          if (response.data.error || response.data.ok !== 'X') {
            console.log(response.data.error);
            setError(response.data.error);
            return false;
          } else {
            return response.data.createdObject;
          }
        } catch (error) { 
          console.error('An error occurred:', error)
          return false
        }
      }
     
      const actionReported = async (subcat, block, fullPosting = FULL_POSTING) => {
        const data = { line: activeLine,
                            time: parseInt(Date.now()),
                            date: tools.timeConverterOpts(Date.now(),false),
                            from: parseInt(block.timeblock[0]),
                            to: parseInt(block.timeblock[1]),    
                            category: activeCat ? tools.getObjectKey(activeCat) : 0, 
                            subcat: subcat || 'SAP',             
                            unit: activeUnit,
                            user: user.user,
                            role: user.role,
                            msg: message,
                            stopblock: block,
                            kisdd:'0',
                            pernr:'0',
                            posnr: 0
                        }

            if (fullPosting){             
                if ((data.stopblock.id === zeroblocks.length-1) && isZeroLive() && liveStop) {
                    data.to = 0;
                } else {
                    console.log(':::: fullPosting')
                    const postedIncRecord = await postIncidence(subcat, block.timeblock[0], block.timeblock[1]) 
                    if (postedIncRecord) {
                        data.kisdd = postedIncRecord.kisdd;
                        data.pernr = postedIncRecord.pernr;
                        data.posnr = postedIncRecord.posnr;
                    }else{
                        toast.error(<div><span className="titletoast"> </span>Error en el reporte: <b>línea {activeLine}</b></div>) 
                    }
                }
            }

            data.stopblock.reported = true;
            const obj = { collection:'linestops_010', data }
            tools.postData(`${HOST}/insertRecord/`, obj, res => { 
                console.log('res ins::::::::::: ',res);
                toast.info(<div><span className="titletoast"> </span>Incidencia reportada: <b>línea {activeLine}</b></div>)
                setTimeout(() => {
                    setActiveBlocks([])
                    resetSubcat()
                    setProcessing(false)
                    socket.emit('stopsaction', {subcat: 'SAP'})
                }, 800)
            })  
    }
    
    const toggleChecked = (index, reported) => {
        if (reported) return   
        let actives = [...activeBlocks];
        let somechecked = false;
        const updatedbuttons = [...zeroblocks];
        updatedbuttons.forEach(btn=>{
            if (btn.id===index) {
                btn.checked = !btn.checked;
                if (btn.checked) {
                    actives = [...actives, btn]
                    somechecked = true
                } else {
                    actives = actives.filter(active => active.id !== btn.id)
                }
            }
            setActiveBlocks(actives)
        })
        setZeroblocks(updatedbuttons)
        if (somechecked===false) {
            setActiveSubCat([]) 
            setActiveCat(null)
        }
    }

    const moveLeft = () => {
        setZeroblocks(prevButtons => [prevButtons[prevButtons.length - 1], ...prevButtons.slice(0, -1)])
    }

    const moveRight = () => {
        setZeroblocks(prevButtons => [...prevButtons.slice(1), prevButtons[0]])
    }   

    function handleCat(cat){
        if (activeCat && tools.getObjectKey(cat)===tools.getObjectKey(activeCat)) {
            setActiveCat(null)
            setActiveSubCat([])
        } else {
            setActiveCat(cat)
            const subcats = tools.vectorFromObjectsKey(groupsCats,cat)
            setActiveSubCat(subcats[0])
        }
    }


    function filterBlocksOnShift(blocks) {
        return blocks.filter(block => block.timeblock[1] > reftime())
    }
    
    function toggleReported() {
        setShowReported(p => !p)
    }

    const zerosShiftOrFull = () => {
       setZeroblocks(showShiftZeros ? zeroblocksFull : filterBlocksOnShift(zeroblocksFull))  
       setShowShiftZeros(prev => !prev)
    }

    function handleChangeLine(e){
        setActiveLine(e.target.value)
    }

    const memoizedCreateLines = useMemo(() => <CreateLines performdata={performance} />,[performance])
   
   // orders && orders.orders && console.log('orders:::',orders)
     console.log('activeBlocks[0]',activeBlocks[0])
 

    return (        
           <div id='stops'>
               {/* <div id="logDiv"></div> */}
           
               <div id="popup" onClick={()=>setZeroLive(false)} className={(RED_ALERT && zeroLive && !allreported) ? '' : 'hidden'}>
                <div className='texts'>
                    <h2>{tools.xcd()}</h2>
                    <h1>Communicar parada.</h1>
                </div>
               </div> 
                 <ToastContainer closeButton={false} hideProgressBar={true} />
                 <CardHeader className="strech containerflex" style={{paddingBottom:'10px'}}>
                       <div> 
                            <span className='lines active' onClick={()=>window.location.reload()}>{activeLine}</span>
                       </div> 
                       { orders.orders &&
                       <div className='orderTitle'>
                             { orders.orders[0].aliasref }  
                       </div>
                       }
                       <div style={{color: liveStop ? 'red' : 'white'}}>
                            <h4 title='unidades/min'><span style={{fontSize:'.5em'}}>abs </span>{performance.avgSpeedAbsOffset}</h4>
                       </div> 
                       <div style={{color: liveStop ? 'red' : 'white'}}>
                            <h4 title='unidades/min'><span style={{fontSize:'.5em'}}>marcha </span>{performance.avgSpeed}</h4>
                       </div> 
                       <div style={{color: liveStop ? 'red' : 'white'}}>
                            <h4 title='unidades/min'><span style={{fontSize:'.5em'}}>instant </span>{performance.avgSpeedAbsLastMin
}</h4>
                       </div> 
                       <div style={{marginTop:'10px',animationDuration: `${(80 / performance.avgSpeedAbs)}s`}} className={`continuous-${liveStop ? 'stop' : 'working'}`}></div>
                       <div className={`glower ${allreported ? 'off': ''}`} style={{fontWeight:'bold'}}>
                           { allreported ? <span style={{color:'#61e5ff'}}>todo reportado</span> : `parada${zeroblocks.length > 1 ? 's' : ''}`}
                       </div>
                 </CardHeader> 
      
                 <CardHeader className="strech hzleft" style={{marginTop:'12px', padding:'100px'}}>
                 { orders.orders &&
                   <>
                    <div>Inicio orden: <b>{orders.orders && orders.orders[0] && tools.xcd(orders.orders[0].time_start,true,orders.DST + 1)}</b></div>
                    <div>ref: <b>{orders.orders[0].ref}</b></div>
                    <div>Estado orden: <b>{orders.status_es}</b></div>
                    <div>Num. elementos: <b>{orders.orders[0].num_items}</b>({orders.orders[0].items_box})</div>
                    <div>Prevista: <b>{orders.orders[0].tops_2!==0 ? orders.orders[0].tops_2 : '--'}</b>u/min</div>
                     { orders.orders[0].tops_2!==0 && <div>Ratio: <b>{Math.round(1000 *performance.avgSpeedAbs/orders.orders[0].tops_2)/10}</b>%</div>}
                   </>
                }
                </CardHeader>
                
                <div className='stoplines' style={{margin:'36px 0 44px 0'}}>
                     { memoizedCreateLines }
                </div>
                <div className='toleft linkstops'>
                    <div style={{margin:'0 30px 4px 0'}}>
                    <span style={{fontSize:'.8em', cursor:'pointer'}} onClick={zerosShiftOrFull}>todas las paradas</span>
                    <AppSwitch className='mx-2 switch-label' size='lg' variant='pill' color='warning' id="zerosShiftOrFull" name='zerosShiftOrFull' 
                            onChange={zerosShiftOrFull} checked={!showShiftZeros} disabled={(showShiftZeros && zeroblocks[0] && zeroblocks[0].id < 2) ? true : false} />
                    </div> 
                    <div style={{margin:'0 30px 4px 0'}}>
                        <span style={{fontSize:'.8em',cursor:'pointer'}} onClick={toggleReported}>ver reportados</span>
                        <AppSwitch className='mx-2 switch-label' size='lg' variant='pill' color='info' id="zerosShiftOrFull" name='zerosShiftOrFull' 
                            onChange={toggleReported} checked={showReported} />
                    </div> 
                    { user.role === 0 &&
                     <div style={{width:'100px'}}>
                        <Input type="select" name="lines" id="lines" onChange={e => handleChangeLine(e)} value={activeLine}>
                            { Object.keys(tools.unitsLines).map((key,i) => 
                                 <option key={i} value={key}>{key}</option>
                            )}
                        </Input>
                    </div> }
                </div>
                <div className='stopcontainer'> 
                   
                    <div className="arrow" onClick={moveLeft}>
                            <i className="adjicon icon-arrow-left-circle"></i>
                        </div>    
                    <div className='container'>
                  
                        {zeroblocks.map((zeroblock, index) => (
                            <div
                            className={`square-button ${zeroblock.checked ? 'checked' : ''} 
                            ${zeroblock.reported ? 'reported' : ''}
                            ${zeroblock.auto_reported ? 'autoreported' : ''}
                            ${zeroblock.reported && !showReported ? 'hide' : '' } `}
                            onClick={() => toggleChecked(zeroblock.id, zeroblock.reported)}
                            key={index}
                            title={`${zeroblock.auto_reported ? 'parada ya reportada en SAP' : ''}`}
                            >
                            <div style={{lineHeight:1.3}}>
                                {zeroblock.id}: <b>{zeroblock.duration}</b> min<br />
                                {zeroblock.from}<br />
                                {zeroblock.to}
                                </div>
                            </div>
                        ))}
        
                    </div>
                    <div className="arrow" onClick={moveRight}>
                            <i className="adjicon icon-arrow-right-circle"></i>
                        </div>
                </div>
      
           { 
           
            console.log('activeSubCat[0]',activeSubCat[0]) }
           {
            console.log('cond [0]',!activeSubCat[0] || !activeBlocks[0]) 
           }                

            {(!error && !processing) ? 
                <Card className={`stopscard ${activeBlocks[0] ? '' : 'stopscard-blocked'}`}>                   
                   
                   { (!activeSubCat[0] || !activeBlocks[0]) ?
                   <><div style={{textAlign:'center'}}>Tipos de incidencias</div>
                    <div className='stopscontainer fade-in-image '>
        
                       { groups.map((gp,i) =>
                             <button key={i} onClick={()=>handleCat(gp)} 
                                 className={`plasticbutton ${(activeCat === gp) ? 'blocked' : ''} ${catcolors[gp] ? catcolors[gp] : 'gray'}`}>
                                <span>{gp}</span>
                               
                             </button>
                            ) 
                        }
                    </div>
                    </>
                   : null  }
                    {  activeCat && <>    
                        <div style={{textAlign:'center',marginTop:'16px'}}>Motivo de la parada</div>
                        <div className='stopscontainer subcats fade-in-image'>
                     
                         { activeSubCat.map((scat,i) => 
                                 <button key={i} onClick={()=>actionsReported(scat.grund)} className={`plasticbutton ${catcolors[activeCat]}`}>
                                    <span>{scat.grdtx && scat.grdtx.split('-')[1]}</span>
                                 </button>
                                ) 
                            } 
                        </div>
                        <div className='stopscomment'>
                            <textarea id="message" name="message" rows="2" placeholder='observaciones'  
                                    value={message}
                                    onChange={handleMessageChange}
                                    onDoubleClick={()=>handleMessageChange('')}
                            >
                            </textarea>
                        </div>
                    </> } 
                </Card>     
              :
              <Card className='stopscard'>  
                   {error && <div style={{textAlign:'center',color: 'red'}}>Un error se ha producido en la conexión con SAP</div> }
                   { processing && <Loader/> }
              </Card>
              }
        </div> 
        ) 
    }  

export default Stops;