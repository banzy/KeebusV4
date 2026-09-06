import React, { Component } from 'react';
import tools from '../modules/tools';
import Maths from '../modules/maths';
import { Col, Row } from 'reactstrap';
// import datas from './constants'
// import datas from './counts'

import SummaryDay from './Summary';
import axios from 'axios';
import YearMonthSelector from 'react-year-month-selector';
import 'react-year-month-selector/src/styles/index.css';

// import { Sparklines, SparklinesLine } from 'react-sparklines';

import { CircularProgressbar, buildStyles } from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';
import Config from '../components/config';
import { connect } from 'react-redux';

const Loading = () => <div><img alt="gif" src={`/assets/gif/${Config.minigif}`}/></div>;

const daysWeek = ['mon','tue','wed','thu','fri','sat','sun'];
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

const thresholdProd = 0;
let isCounter = true;
const HOST = Config.serverURL;

class Calendar extends Component {

   state = { day: 1, month: new Date().getMonth() + 1, year: new Date().getFullYear(), openCalendar: false, settings: {},
          display: 'none', loaded: false, daysData: null, weeksData: null, monthData: null, integral_units: '--', units: '--', 
          widthWindow: 1024, activePerformance: null, blocks:[], minTimeMicroStop: 10, fullblocks: {}, toggleDay: 0,
          activeDay: new Date().setHours(0, 0, 0, 0), isWeek: false, loadingSummary: false, computeSummary: false, forceUpsert: true
   }
   
   componentWillMount(){

        tools.getStorageCB('activeUnit', activeUnit => {
          const lns = this.getLines(activeUnit);
          // console.log('activeLine',activeLine);
          console.log('activeUnit :::',activeUnit[0]);
          tools.setStorage('line',lns.lines);
          this.setState({unit: activeUnit[0], lines: lns.lines, activeLine:lns.activeLine, unitName: activeUnit[1], company: activeUnit[0].substring(2,5)})
       })
    }

    componentWillUnmount() {
      window.removeEventListener('resize', () => this.updateDimensions());
    }

    getLines(activeUnit){
      const lines = [];
      Object.entries(tools.unitsLines).forEach(([k,v])=> {
        if (activeUnit[0]===v.unit) lines.push(k);
      });
      const url = window.location.pathname.split('/');      
      return {activeLine: url.length===3 ? url[2] : lines[0], lines: lines[0]};
    }

    async componentDidUpdate(previousProps, previousState) {
      //console.log('from redux previousState.unit', previousState.unit);

     // console.log(this.props.activeUnit, previousState.unit)

      if (this.props.activeUnit!==null && previousState.unit!==this.props.activeUnit[0]) {    
        
          const lns = this.getLines(this.props.activeUnit); 
          console.log('lns :::::::::: ',lns.activeLine)  
          this.setState({unit: this.props.activeUnit[0], unitName: this.props.activeUnit[1], lines: lns.lines, activeLine:lns.activeLine }, this.mainMechanism())
      }
    }

    mainMechanism(){
      window.addEventListener('resize', () => this.updateDimensions());
      this.computeBlocks(this.state.year, this.state.month,true, (obj) => {
         obj.widthWindow = window.innerWidth || document.documentElement.clientWidth || document.body.clientWidth;  
       //  console.log('this.state :::: ',this.state)
         obj.freqSensor = this.state.defkey.substring(0,2).toUpperCase() === 'FS';
         this.setState(obj)
       })
    } 

    componentDidMount(){
        this.mainMechanism()
        //console.log('this.state',this.state)
    }

    updateDimensions() {
      console.log(window.innerWidth)  
      this.setState({ widthWindow: window.innerWidth || document.documentElement.clientWidth || document.body.clientWidth });
    //  this.setState({ widthWindow: this.state.widthScreen })
    }

    changeDate(...args){
        console.log(args);
        this.computeBlocks(args[0],args[1]+1, false, obj => this.setState(obj))
    }

    async toggle(d, isWeek=false){
  
      console.log('d',d)

      const { display } = this.state; 
      const data = this.state.daysData[d];
      console.log('data',data)
      let arrlines_full;
      let stateBox = null;
      
      this.setState({loadingSummary: true, toggleDay: d})

      if (data!==undefined && this.state.APIorders) { // second cond temp
        
        let gte = 0;
        let lte = 0;
        let activeWeek = null;

        if (isWeek) {
          console.log('this.state.weeksData[d]',this.state.weeksData)
          const weekdata = this.state.weeksData[d]
          console.log('d ', d)
          console.log('data ', data);
          console.log('this.state.weeksData', weekdata);
          console.log('this.state', this.state);
          console.log('start w  ', tools.timeConverter(weekdata.weekRange[0]));
          console.log('end w', tools.timeConverter(weekdata.weekRange[1]));
          arrlines_full = [];
          this.state.daysData.forEach((d,i) => { if (i<7) arrlines_full.push(d.arrlines) });
          arrlines_full = tools.decompressStr(arrlines_full.join('')).split('').map(Number)
         // console.log('weekLines',arrlines_full);
          // stateBox.weekdata = weekdata;
          gte = weekdata.weekRange[0]/1000;
          lte = gte + 86400 * 7;
          activeWeek = d;

        }else{
          
          const starthourArr = tools.timeStrToArray(this.state.starthour);
          const offsetMins = 60*starthourArr[0] + starthourArr[1]; 
          //console.log('data tog', data)
          const ArrayArrlines = (typeof(data.arrlines)==='string') ? tools.decompressStr(data.arrlines).split('').map(Number).slice(offsetMins) : tools.cloneObject(data.arrlines);
          arrlines_full = ArrayArrlines;
          if (this.state.daysData[d+1]!==undefined) {
            const arrNextDay = tools.decompressStr(this.state.daysData[d+1].arrlines).split('').map(Number).slice(0,offsetMins);
            arrlines_full = ArrayArrlines.concat(arrNextDay)
          }  
          
          gte = tools.epochAthisHMtimeAny(this.state.starthour,data.start)/1000;
          lte = gte + 86400;
      } 

        //const lte = gte + 86400 + 60*offsetMins;
        //console.log('line:',this.state.activeLine);

        console.log('gte',gte,tools.timeConverter(gte));
        console.log('lte',lte,tools.timeConverter(lte));

        if (this.state.APIorders) {
            let dataExist = true;
            await tools.getAPIorder(this.state.activeLine,gte,lte,'all', e => { // lte was data.end
                const daydata = tools.cloneObject(data); //important
                //console.log('getAPIorder --------- ',e);
                //console.log('arrlines_full --------- ',arrlines_full);

                if (e.normaStatus) {
                    const apiorder = tools.cloneObject(e); //clone for deleting normaStatus later
                    delete apiorder.normaStatus;
                    const apir = tools.arrayToVector(e.normaStatus,1); 
                    console.log('apir',apir)

                    const merged = arrlines_full.map((b, i) => (b === 0 ? (apir[i] > 1 ? apir[i] : 0) : b))

                    // const merged = [];
                    // arrlines_full.forEach((b,i) => {
                    //   if (b===0) { 
                    //           if (apir[i]>1) merged.push(apir[i]); else merged.push(0) 
                    //   } else if (b===1) merged.push(1); else if (b===2) merged.push(2); 
                    // })
                    

                    //compressed first to get to repetitions and after decompress as array
                    const all = tools.decompressStr(tools.compressStr(merged.join('')), false, gte*1000);
                    const blocks = all.filter(f => (f[1]!==1 && f[1]!==2 && f[2] > this.state.minTimeMicroStop));
                    const fullblocks = {};
                    all.forEach(b => (fullblocks[b[1]]===undefined) ? fullblocks[b[1]] = b[2] : fullblocks[b[1]] += b[2] )
                    daydata.merged = merged;
                    daydata.apiorder = apiorder;
                    daydata.blocks = blocks;
                    daydata.fullblocks = fullblocks;
                    daydata.weeksData = this.state.weeksData;
                    daydata.activeWeek = activeWeek;
                    stateBox = {display: display === 'none' ? 'block' : 'none', activePerformance: daydata, isWeek }
                } else {
                  dataExist = false;
                }
            })
            //TODO  check here 
            if (dataExist) {
              //to get perform of the 6 to 6 or the week
              const obj = {idDevice: this.state.unit, param: this.state.defkey, limit: Config.datasetLimit, b: tools.objectIdFromEpoch(gte), a: tools.objectIdFromEpoch(lte) }
              const data = await axios.post(`${HOST}/apigraph`,obj).then(e => {return e.data.dataset}, err => {return err}); 
              //console.log('data ::::::', data)  
              // console.log('db 0',data[0][1])
              // console.log('db end',data[data.length - 1][1])
              const db = this.state.isCounter ? tools.counterToSpeed(data) : tools.normalizeData(data);
              console.log("::::::::; is counter", this.state.isCounter)
              const perform = tools.performanceValues(db,true);
              const integArea = tools.integratedAread(db, null, this.state.hoursDayProd, false);
              //console.log('perform range -----',this.state);
              //console.log('integArea range',integArea);
              const oeeCounter = tools.itemsthisValue(perform.arrlines,1); // 1 -> working
              oeeCounter.perc *= integArea.coefProd;
              const addingprops = { avgSpeed: perform.avgSpeed, avgSpeedAbs: perform.avgSpeedAbs, tm_microStops: perform.tm_microStops, oee: oeeCounter.perc };
              for(let p in addingprops) stateBox.activePerformance[p] = addingprops[p]; //adding properties to the object 
              stateBox.activePerformance.counters = [data[0][1], data[data.length - 1][1]]
              stateBox.activePerformance.startf = integArea.startf;
              // stateBox.integArea = integArea; //maybe useful later
              stateBox.loadingSummary = false;
              console.log('stateBox ::::::', stateBox)  
              this.setState(stateBox)
            } else {
              this.setState(()=>({display: display === 'none' ? 'block' : 'none', computeSummary: true, activePerformance: data, isWeek, loadingSummary: false }))
            }  

        }else{
            this.setState(()=>({display: display === 'none' ? 'block' : 'none', computeSummary: true, activePerformance: data, isWeek, loadingSummary: false }))
        }
        
      } else {
        this.setState({loadingSummary: false})
      }

      window.scrollTo({ top: 0, behavior: 'smooth' }) //bottom document.body.scrollHeight

    }
    getlenMonths(year){
      const isleap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
      return [31, isleap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    }  
    formatInfo(...args){
        return <div><span className='f1'>{Math.round((args[0] || 0) * 1000)/10}</span><span className="small">%</span>
            <br/><span className='f2'>{((args[1] || 0)/1000).toFixed(2)}</span><span className="small"> k{this.state.integral_units || (this.state.usage ==='energy' ? this.state.units : '') }</span>
            {/* <br/><span className='f3'><span className="small">max:</span>{args[2] || 0}<span className="small"> {this.state.units}</span></span> */}
            </div>
    }
    formatInfow(...args){
     
      return <div><span className='f1'>{Math.round((args[0] || 0) * 1000)/10}</span><span className="small">%</span>
          <br/><span className='f2'>{this.state.usage ==='energy' ? <span className='tiny'>max </span> : ''}{((args[1] || 0)/1000).toFixed(2)}</span><span className="small"> k{this.state.integral_units || (this.state.usage ==='energy' ? this.state.units : '')}</span>
        {args.length>2 ? <span><br/><span className='f3'><span className="small">avg:</span> {((args[2] || 0)/1000).toFixed(1) }<span className="small"> k{this.state.integral_units || (this.state.usage ==='energy' ? this.state.units : '')}</span></span></span> : null }
          </div>
   } 
   reCompute(){
      this.setState({loaded: false, forceUpsert: true}, () => this.computeBlocks(this.state.year, this.state.month, true, (obj) => this.setState(obj)))

   }
   pagination(a){
        let month = this.state.month + a;
        let year = this.state.year;
        if (parseInt(month)===0) {month=12; year--} else if (month>12) {month=1; year++}
        console.log(month);
        this.setState({loaded: false, month, year, activePerformance: null}, () => this.computeBlocks(this.state.year, this.state.month,false, (obj) => this.setState(obj)) )
    }

    async computeBlocks(year,month,forceCompute=false, cb){
 
      setTimeout(()=> this.reCompute(), 1e7);
      let hoursDayProd = 8;
      let notProdDays = [0,6];
      let starthour = "6:00";
      let starthourArr = [6,0];
      let activePerformance = null;
      const lenMonths = this.getlenMonths(year);
      const startMonth = tools.epochAthisTimeFullDate("00:00",`${this.state.day}/${month}/${year}`);
      const endMonth = startMonth + (86400000 * lenMonths[month - 1]);
     
       console.log('A: ',tools.timeConverterOpts(startMonth,false))
       console.log('B: ',tools.timeConverterOpts(endMonth,false))

      let dayweeksta = new Date(startMonth).getDay();
      let dayweekout = new Date(endMonth).getDay();
      if (dayweeksta===0) dayweeksta = 7;
      if (dayweekout===0) dayweekout = 7;
      let back = dayweeksta - 1;
      let forw = dayweekout > 1 ? 8 - dayweekout : 0; 
      //real start - end
      const monthahead = endMonth + (forw * 86400000);
      const monthback = startMonth - (86400000 * back);
      // const weeksPeriod = {monthback, startMonth, endMonth, monthahead, back, forw };
      // console.log('complete monthback: ',tools.timeConverterOpts(monthback,false))
      // console.log('complete monthahead: ',tools.timeConverterOpts(monthahead,false))

      //console.log(weeksPeriod)

      const daysBlock = [];
      const daysInfo = [];
      let settings = tools.getStorage('settings');

     // console.log('settings',settings)

      const sett = await axios.post(`${HOST}/unitsettings`,{idDevice: this.state.unit }).then(e => {return e.data[0] }, err => {return err}); 
 
      //console.log('sett',sett);

      settings = tools.filterObj(sett.settings[0].defkey,sett.settings[0]) 
      

      settings = settings[sett.settings[0].defkey];
      settings.defkey = sett.settings[0].defkey;
  
      tools.setStorage('settings',settings);
  
      const unit = await axios.post(`${HOST}/getrecords`,{ collection:'units', query: { idDevice: this.state.unit }}).then(e => {return e.data[0] }, err => {return err}); 
      //console.log('::::::: unit',unit);
      notProdDays = unit.notProdDays || notProdDays;
      hoursDayProd = unit.hoursDayProd || hoursDayProd;
      starthour = unit.starthour || starthour;
      starthourArr = tools.timeStrToArray(starthour);
      isCounter = (unit.usage === 'counters') ? true : false;

      this.setState({ integral_units: settings.integral_units, units: settings.units, defkey: settings.defkey, isCounter, starthour, notProdDays, hoursDayProd, 
          APIorders: unit.APIorders, usage: unit.usage, scale: parseInt(settings.scale) })

     // console.log('isCounter',isCounter)

      const existRec = await axios.post(`${HOST}/getrecords`, { collection:'monthsdata', query: { unit: this.state.unit, month, year }} ).then(e => {return e.data[0] }, err => {return err}); 
      if (existRec!==undefined) existRec.loaded = true;
     
     if (forceCompute || existRec===undefined || (existRec!==undefined && month===new Date().getMonth()+1 && year===new Date().getFullYear() && (Date.now() - existRec.idTime*1000)/6e4 > 60)) {   
 
          const obj = {idDevice: this.state.unit, param: settings.defkey, limit: Config.datasetLimit, b: tools.objectIdFromEpoch(monthback), a: tools.objectIdFromEpoch(monthahead) }
          await axios.post(`${HOST}/apigraph`,obj).then(res => {
            const datas = res.data.dataset;  //real 
            //console.log('!!!!!!!! dataset',datas)
            // var dataset = isCounter ? tools.normalizeData(datas) : null
            console.log('************ computed ')  
            const macc = {sumWork: 0, overThr: 0, w: 0, n: 0, max: 0, totaldays: 0, oeeCounter: 0}; //month accumulate
            const wacc = []; //weeks accumulate
            var obj = {sumWork: 0, overThr: 0, w: 0, n: 0, max: 0, oee: 0, oeeCounter: 0, unitspt:0 };
           
            if (datas.length > 6) { 

               var dataset = isCounter ? tools.counterToSpeed(datas) : tools.normalizeData(datas)
               var oeeCounter = {};
               //console.log('dataset',dataset);        
              
              //  console.log('start Dataset 1',tools.timeConverter(dataset[0][0]))
              //  console.log('end Dataset 1',tools.timeConverter(dataset[dataset.length-1][0]))

               if (dataset[0]===undefined) dataset = [[0,0],[1,1]];
       
               if (settings.coef!==undefined) dataset.map(item => item[1] = Maths.regrsLinear(item[1],settings.coef,2))
              //  console.log('start ds',tools.timeConverterOpts(dataset[0][0],false))
              //  console.log('end   ds',tools.timeConverterOpts(dataset[dataset.length-1][0],false))
    
                let dd = [];
                let currentDay = tools.toD(dataset[0][0]);
                //let currentTSday = tools.timetoZeroHours(dataset[0][0]);

               // [1587028689000, 24, 18179231] -> norm [1587028689000, 24] -> norm [1587028689000, 18179231] -> merging arrays 
               const speedOnly =   tools.normalizeData(dataset.map(d => [d[0],d[1]]));  
               const counterOnly = tools.normalizeData(dataset.map(d => [d[0],d[2]]));

               dataset = []; 
               for(let i=0;i<speedOnly.length;i++) dataset.push([speedOnly[i][0],speedOnly[i][1],counterOnly[i][1]])
               speedOnly.length = counterOnly.length = 0; 
              // FIXME
               dataset.forEach(t =>{
                
                  if (parseInt(tools.toD(t[0]))!==currentDay) {
                 // if (tools.timetoZeroHours(t[0]) - currentTSday > (86400000 - 6e4)) {
                      daysBlock.push(dd);
                      dd = [];
                      currentDay = tools.toD(t[0]);
                      //currentTSday = tools.timetoZeroHours(t[0]);
                  } 
                  dd.push(t)
                })
                daysBlock.push(dd); //last one

                let activeDays = 0;
                let lastWeekRange = [];

                daysBlock.forEach((db,i)=>{
                      const integArea = tools.integratedAread(db,thresholdProd,24, false);

                      // console.log('dataset A', tools.timeConverter(db[0][0]))
                      // console.log('dataset B', tools.timeConverter(db[db.length-1][0]))
                      //console.log('integArea 000',integArea)

                      const weekday = new Date(db[0][0]).getDay();

                     //  console.log('integArea',tools.timeConverter(integArea.start))
                      // console.log('integArea pars',tools.timeConverter(Date.parse(integArea.startf.split(' ')[0] + ' 0:00:00')))
                      // start unix rounded to 00:00 that day, startf no changed

                     // integArea.start = parseInt(Date.parse(integArea.startf.split(' ')[0] + ' 0:00:00'));  //fails on firefox
                      integArea.start = tools.timetoZeroHours(integArea.start);

                      daysInfo.push(integArea);
                     
                      //console.log('daysBlock',db[db.length-1][2] - db[0][2]);
                      const perform = tools.performanceValues(db,true);

                      //console.log('perform',perform)

                      integArea.coefProd = Math.round(integArea.coefProd*1000)/1000;
                      oeeCounter = tools.itemsthisValue(perform.arrlines,1); // 1 -> working
                      oeeCounter.microstops = perform.tm_microStops;
                      oeeCounter.stops = oeeCounter.total - oeeCounter.items - perform.tm_microStops;
                      oeeCounter.perc *= integArea.coefProd;
                      daysInfo[i].arrlines = tools.compressStr(perform.arrlines.join(''));
                      // console.log(perform.arrlines.join(''))
                      // console.log(tools.compressStr(perform.arrlines.join('')));
                      daysInfo[i].microstops = oeeCounter.microstops;
                      daysInfo[i].stops = oeeCounter.stops;
                      daysInfo[i].minutes = parseInt(daysInfo[i].minutes);

                      if (isCounter) {
                          daysInfo[i].oee = oeeCounter.perc;
                          daysInfo[i].sumWork = db[db.length-1][2] - db[0][2];
                          oeeCounter.cleanning = 0; oeeCounter.failure = 0; oeeCounter.setup = 0; 
                      }
                  //    console.log('-----------------')
                  //    console.log(tools.timeConverter(db[0][0]),tools.timeConverter(this.state.activeDay) )

                      if (tools.isSameDay(db[0][0],this.state.activeDay)) activePerformance = perform;
                  
                      // console.log('daysInfo ___________:::::::::::: ' + i,daysInfo[i]); 
                    // console.log('activePerformance ___________:::::::::::: ',activePerformance); 

                     if (this.state.apiorder && activePerformance!==null){
                        const gte = (db[0][0] + starthourArr[0]*3600000 + starthourArr[1]*60000)/1000;
                        tools.getAPIorder(this.state.unit,gte,(db[db.length-1][0])/1000,'all', e => {
                          // console.log(e.ref,e.aliasref)
                          // console.log('e.normaStatus A',tools.timeConverter(e.normaStatus[0][0]));
                          // console.log('e.normaStatus B',tools.timeConverter(e.normaStatus[e.normaStatus.length - 1][0]));
                          const sel = e.ref ? e.normaStatus.filter(n => n[1]===1) : [];
                          console.log(e.normaStatus.length,sel.length)
                        })
                     } 
                    
                     // avoid weeekends of ohter days
                     if (!notProdDays.includes(weekday)) {
                          if (i%7===0 && parseInt(i)!==0) {
                             // obj.startNext = tools.timeConverterOpts(integArea.start,false);
                              obj.weekRange = [parseInt(integArea.start - 7*86400000), parseInt(integArea.start)];
                              lastWeekRange = obj.weekRange;
                              obj.prodArea = obj.n / integArea.coefProd * obj.max;
                              obj.maxArea = obj.n * obj.max;
                              obj.oee = isCounter ? obj.oeeCounter/activeDays : Math.round(1000 * obj.sumWork / obj.prodArea )/1000;
                              obj.activeDays = activeDays;
                              wacc.push(obj);

                              // console.log('*******');
                              // console.log('******* str',tools.timeConverter(obj.weekRange[0]));
                              // console.log('******* end',tools.timeConverter(obj.weekRange[1]));
                              obj = {sumWork: 0,overThr:0, w: 0, n: 0, max: 0, oeeCounter: 0 };
                              activeDays = 0;
                              // console.log('-----------------------------')
                          }

                          activeDays++;
                          obj.sumWork += integArea.sumWork; // sumWork maybe useless
                          obj.overThr += integArea.overThr;
                          obj.oeeCounter += oeeCounter.perc;
                          obj.weekRange = [parseInt(lastWeekRange[0] + 7*86400000), parseInt(lastWeekRange[1] + 7*86400000)];

                          obj.w += integArea.items[0];
                          obj.n += integArea.items[1]; 
                          obj.max = integArea.max > obj.max ? integArea.max : obj.max; 
                          obj.coefProd = integArea.coefProd;
                          
                          //month acum
                          macc.oeeCounter += oeeCounter.perc;
  
                          //ok too
                          // if ((new Date(daysInfo[i].start).getMonth() + 1) == this.state.month) macc.totaldays++;

                          //compute values inside the month  
                          if(parseInt(tools.timeConverterOpts(integArea.start).nmonth+1) === parseInt(month)) {
                             // console.log('in:: ',tools.timeConverterOpts(integArea.start).nmonth);
                              macc.totaldays++;
                              macc.sumWork += integArea.sumWork;
                              macc.overThr += integArea.overThr;

                            //  console.log('--- macc.overThr ',macc.overThr )
                              macc.w += integArea.items[0];
                              macc.n += integArea.items[1];  
                              macc.max = integArea.max > macc.max ? integArea.max : macc.max; 
                              macc.coefProd = integArea.coefProd;
                          }
                      }
                })
                console.log('state',this.state)
                obj.prodArea =  obj.n / obj.coefProd * obj.max;
                obj.maxArea = obj.n * obj.max;
              
                //obj.oee = Math.round(1000 * obj.sumWork / obj.prodArea)/1000;
                obj.oeeCounter /= activeDays;
                // console.log('-> oeeCounter',obj.oeeCounter)
                // console.log('-> activeDays',activeDays)
                // console.log('-> macc',macc)
                // isCounter
                obj.oee = isCounter ? obj.oeeCounter : Math.round(1000 * obj.sumWork / obj.prodArea)/1000;
                obj.activeDays = activeDays;

                wacc.push(obj);  // last one 
          
                macc.prodArea =  macc.n / (macc.coefProd || 1) * macc.max;
                macc.maxArea = macc.n * macc.max;
                console.log('macc.oeeCounter ',macc.oeeCounter)
                if (parseInt(macc.prodArea)===0) macc.prodArea = 1; //avoid null values
          
                // isCounter
                macc.oee = isCounter ? (macc.totaldays>0 ? macc.oeeCounter/macc.totaldays : 0) : Math.round(1000 * macc.sumWork / macc.prodArea)/1000;

                // console.log('wacc',wacc)
                // console.log('-- daysInfo',daysInfo);
                // console.log('-- month accum',macc);

                const payload = { unit: this.state.unit, idTime: parseInt(Date.now()/1000), company: this.state.company, daysData: daysInfo, weeksData: wacc, monthData: macc, year, month }
                //upsert cache info  
                const qobj = { collection:'monthsdata', query: { unit: this.state.unit, month, year }};
                axios.post(`${HOST}/getrecords`,qobj).then(res => {
                   // console.log('getrecords',res.data[0]);
                   //  console.log(month,new Date().getMonth() + 1);
                    if (this.state.forceUpsert || res.data[0]===undefined || (new Date().getMonth()+1 === parseInt(month)) ) {  //  ||   // force old months 
                          const objUpsert = { collection:'monthsdata', query: { unit: this.state.unit, month, year }, data: payload };
                          console.log('payload',tools.memorySizeOf(payload));
                          // console.log('payload ::::: ',payload)
                          delete payload.activePerformance;
                          delete payload.widthWindow;
                          //tools.postData(`${HOST}/upsertRecord/`, objUpsert, e => console.log(e)) 
                          axios.post(`${HOST}/upsertRecord/`, objUpsert)
                          .then(res => {
                            console.log(res.data);
                          })
                          .catch(error=> {
                            console.log(error);
                          })
                    }
                }, res => {
                  throw new Error('error', res)
                })
                //end upsert
                payload.activePerformance = activePerformance;
                cb(payload)
              }
              cb({ unit: this.state.unit, company: this.state.company, daysData: daysInfo, weeksData: wacc, monthData: macc, year, month, loaded: true }) // empty months
           }).catch(error => console.log(error))

      }else{

        console.log('existRec :::::',existRec);
      

        //FIXME test 1
        // const obj = {collection: 'orders_010_copy', query: {unit: this.state.unit, idTime: {$gte: "2020-04-09T19:56:00Z" }}, data: {status: 'processing'} }
        // axios.post("https://keebus.pro/updateRecords", obj)
        // .then(res => {
        //   console.log('axios res',res.data);
        // })
        // .catch(error=> { 
        //   console.log(error)
        // })


        // FIXME test 2
        //const gte = tools.epochAthisHMtime('00:00');
     //    const gte = tools.epochAthisTimeFullDate('06:00','8/04/2020');
        // const objs = {idDevice: this.state.unit, param: settings.defkey, limit: 10240, b: tools.objectIdFromEpoch(gte)  }
        // axios.post(`${HOST}/apigraph`,objs).then(res => { 
            
        //     let dataset = tools.counterToSpeed(res.data.dataset);
        //     const perform = tools.performanceValues(dataset,'6:00',true);

        //     //console.log(dataset[0][0],tools.timeConverter(dataset[0][0]));
        //     console.log('from :00 ',perform);

     //     const lte = gte + 3600000 * 48;

        //     console.log('gte', tools.timeConverter(gte));
        //     console.log('lte', tools.timeConverter(lte));
            
            // tools.getAPIorder(this.state.unit,gte/1000,lte/1000,'all', e => {
            //    // console.log(e[0].ref,e[0].aliasref)
            //     console.log(e)
            //     console.log('e.normaStatus A',tools.timeConverter(e.normaStatus[0][0]));
            //     console.log('e.normaStatus B',tools.timeConverter(e.normaStatus[e.normaStatus.length - 1][0]));
            //     const sel = e.normaStatus.filter(n => n[1]==1);
            //     console.log(e.normaStatus.length,sel.length)
            // })

        // }).catch(error => console.log(error))
        //test
         cb(existRec)
     }

      // axios.get('https://keebus.pro/api/read/?unit=110100001&param=CN1').then(res => {
      //   console.log('------> ',res.data[0])
      //   cb(true);
      // }, res => {
      //   throw new Error('error', res)
      // })

    }

    checkMcstop = (e)=>{
       console.log('checkMcstop',e);
       this.setState({minTimeMicroStop: e},()=>this.toggle(this.state.toggleDay))
    }

    createCalendar = (daysData=this.state.daysData, weeksData=this.state.weeksData, monthData=this.state.monthData) => {
      
      //console.log('daysData c: ',daysData)
      //console.log('weeksData c: ',weeksData)
      //console.log('monthData c: ',monthData)
      const start = tools.epochAthisTimeFullDate("00:00",`${this.state.day}/${this.state.month}/${this.state.year}`);
      //console.log(tools.timeConverterOpts(start,false));
      const lenMonths = this.getlenMonths(this.state.year);

      const table = [];
      let dayweek = new Date(start).getDay();
      let outstyle = '';
      let days = 0;
      let nday = 0;
      var rows = [];
      let outd = false; 
      let outdays = 0;
      if (dayweek===0) dayweek = 7;

      var crDate = new Date();

      for (var k = 0; k < 7; k++) rows.push(<Col key={k+100} className='cellhead'>{daysWeek[k]}</Col>)
      rows.push(<Col xs="2" key={k+1} className="cellhead"></Col>)
      // table.push(<Row key={64}><Col onClick={()=>this.toggle(0)}></Col></Row>)
      table.push(<Row key={0}>{rows}</Row>)
      rows = [];
      //first row
      for (let k = 0; k < dayweek - 1; k++) {
           // console.log(Math.max(0, this.state.month - 2));
           let foutday = lenMonths[Math.max(0, this.state.month - 2)] - dayweek + 2 + k;
           const t1 = nday;
           const ddt1 = daysData[nday];
           daysData[nday] = daysData[nday] || {}; 
         
           const secondArg = this.state.freqSensor ? daysData[nday].overThr : this.state.usage==='energy' ? daysData[nday].max/this.state.scale : daysData[nday].sumWork;

           rows.push(<Col key={foutday} onClick={()=>this.toggle(t1)} className={`cellCal out ${ddt1!==undefined ? '' : 'nopointer'}`}><div className="calnb">{foutday}</div>
           <div className="infcal"><div className="dayinfo">{daysData[nday]!==undefined ? 
                //  this.formatInfo(daysData[nday].oee, this.state.freqSensor ? daysData[nday].overThr : daysData[nday].sumWork, daysData[nday].max)  
                  this.formatInfo(daysData[nday].oee, secondArg ) : '--'}
                </div>
           </div>
              </Col>) //parseInt(Math.random(100) * 100)
          nday++;
      }
      for (k = 0; k < 8 - dayweek; k++) {
        days++;
        // console.log('k',8 - dayweek - k)
        let weekends = ((8 - dayweek - k) <3) ? 'weekend' : '';
        const t2 = nday;
        const ddt2 = daysData[nday];
        let today = (`${crDate.getDate()}/${crDate.getMonth() + 1}/${crDate.getFullYear()}` === `${days}/${this.state.month}/${this.state.year}`) ? 'today' : '';
        daysData[nday] = daysData[nday] || {}; 
        const secondArg = this.state.freqSensor ? daysData[nday].overThr : this.state.usage==='energy' ? daysData[nday].max/this.state.scale : daysData[nday].sumWork;

        rows.push(<Col onClick={()=>this.toggle(t2)} key={k} className={`cellCal ${outstyle} ${today} ${weekends} ${ddt2!==undefined ? '' : 'nopointer'}`}><div className="calnb">{days}</div>
            <div className="infcal"><div className="dayinfo">{daysData[nday]!==undefined ? 
                  //this.formatInfo(daysData[nday].oee, this.state.freqSensor ? daysData[nday].overThr : daysData[nday].max/this.state.scale) : '--'}
                  this.formatInfo(daysData[nday].oee, secondArg ) : '--'}
                </div>
            </div></Col>)
          nday++;
        }
        const wk = weeksData[0]!==undefined ? weeksData[0] : {sumWork: 0, overThr: 0, oee: 0, max: 0} 
        // PIN weekinfo
       // console.log('week wk',this.state.weeksData)

        rows.push(<Col xs="2" key={k+1} onClick={this.state.monthData.sumWork > 0 ? ()=>this.toggle(0, true) : null } className="sumCal"><div className="infcal">
          <div className={`weekinfo ${parseInt(this.state.monthData.sumWork) === 0 ? 'nopointer' : ''}`}>
            {this.state.freqSensor ? this.formatInfow(wk.oee,wk.overThr,wk.overThr/wk.activeDays) :
                  this.state.usage==='energy' ? this.formatInfow(wk.oee,wk.max/this.state.scale) : this.formatInfow(wk.oee,wk.sumWork, wk.sumWork/wk.activeDays) }
            </div>
         { wk.oee>0.01 ? <div className="minicircle"><CircularProgressbar value={ wk.oee * 100} strokeWidth={28} styles={buildStyles({strokeLinecap: "butt", pathColor: "#3cfd93", trailColor: "#BBB" })} /></div> 
          : null }
        </div></Col>)
        table.push(<Row key={10}>{rows}</Row>)
       //end

      for (let i=1;i<6;i++) {
         rows = [];
         let currentMonth = this.state.month;
         let currentYear = this.state.year;
         for (var j = 0; j < 7; j++) {
              let weekends = (j>4) ? 'weekend' : '';
              if (days > lenMonths[this.state.month - 1] - 1) { 
                days = 1; outstyle = 'out'; outd = true; 
                currentMonth++;
                if (currentMonth>12) { currentMonth = 1; currentYear++ }
              } else { days += 1 };
              if (outd) outdays++;
              const t3 = nday;
              const ddt3 = daysData[nday];
              //console.log(Boolean(daysData[nday]!==undefined))
              let today = (`${crDate.getDate()}/${crDate.getMonth()+1}/${crDate.getFullYear()}` === `${days}/${currentMonth}/${currentYear}`) ? 'today' : '';
    
             rows.push(<Col onClick={()=>this.toggle(t3)} key={j} className={`cellCal ${outstyle} ${weekends} ${today} ${ddt3!==undefined ? '' : 'nopointer'}`}>
                  <div className="calnb">{days}</div>
                  <div className="infcal">
                       <div className="dayinfo ">{daysData[nday]!==undefined ? 
                       //   this.formatInfo(daysData[nday].oee,this.state.freqSensor ? daysData[nday].overThr : daysData[nday].max/this.state.scale) : '--'}  
                       this.formatInfo(daysData[nday].oee,this.state.freqSensor ? daysData[nday].overThr : this.state.usage==='energy' ? daysData[nday].max/this.state.scale : daysData[nday].sumWork) : '--'}</div>
                      
                  </div>
                  </Col>)
              nday++;
            }
        // week summary   
        const wk = weeksData[i]!==undefined ? weeksData[i] : {sumWork: 0, oee: 0, max: 0} 
        rows.push(<Col xs="2" onClick={()=>this.toggle(i, true)} key={i+10} className="sumCal"><div className="infcal">
            
            <div className="weekinfo">
              
              {this.state.freqSensor ? this.formatInfow(wk.oee,wk.overThr,wk.overThr/wk.activeDays) :
                  this.state.usage==='energy' ? this.formatInfow(wk.oee,wk.max/this.state.scale) : this.formatInfow(wk.oee,wk.sumWork, wk.sumWork/wk.activeDays) }

              </div> 

           { wk.oee>0.01 ? <div className="minicircle"><CircularProgressbar value={ wk.oee * 100} strokeWidth={28} styles={buildStyles({strokeLinecap: "butt", pathColor: "#3cfd93", trailColor: "#BBB" })} /></div> : null }
        </div></Col>)
        if (outdays<7) table.push(<Row key={i}>{rows}</Row>)
      }
 //    console.log(monthData.oee)

    table.push(<Row key={20} className="month">
              <Col>{this.state.usage==='rpm' || this.state.usage==='counters' ? 'OEE:' : 'AVG usage month:' }<span> {  ((monthData.oee || 0) * 100).toFixed(1) } %</span></Col>
              {this.state.usage==='rpm' || this.state.usage==='counters' ? <Col>month prod: <span className="monthly">{ monthData.sumWork!==null && monthData.sumWork>0 ? tools.fmtComa(monthData.sumWork) : 
                    tools.fmtComa(Math.round(monthData.overThr)) } </span>{this.state.integral_units || 'units'}</Col> : 
                      <Col style={{paddingTop:'10px'}}><span style={{fontSize:'15px', fontWeight: 'normal'}}>Daily usage in % and maximum power W</span> </Col>
                  }
                <Col>month max: <span>{monthData.max/this.state.scale}</span> {this.state.units}</Col>
          </Row>)
      return table
    }

  render() {
    
      //console.log('this.state.activePerformance?.weeksData',this.state.activePerformance?.weeksData);

      const arrlen = (this.state.activePerformance!==null && this.state.activePerformance.merged!==undefined) ? this.state.activePerformance.merged.length : 0;
      
      return (
        <div className="AppCalendar">
         <div className="AppCalendar-header">
         {this.state.activePerformance?.weeksData && this.state.APIorders ?   
            
            <div className="wrapperCal normal">

              <SummaryDay activePerformance={this.state.activePerformance} isWeek={this.state.isWeek} widthWindow={this.state.widthWindow} arrlen={arrlen || 0} 
                  integral_units={this.state.integral_units} starthour={this.state.starthour} units={this.state.units} activeLine={this.state.activeLine}
                  minTimeMicroStop={this.state.minTimeMicroStop} unitName={this.state.unitName} checkMcStops={(e)=>this.checkMcstop(e)} /> 
             </div>
          :  this.state.loadingSummary ? <Loading/> : null
          
          } 
          <YearMonthSelector 
              year={this.state.year} 
              month={this.state.month-1} 
              onChange={(year, month) => this.setState({year,month: month+1}, ()=> this.changeDate(year, month))   }
              open={this.state.openCalendar} 
              onClose={()=>this.setState({openCalendar:false,loaded: false})}
          />
          </div>
          <div className="header"> 
          <Row>
              <Col xs="3" className="iconcal refresh" title="re-compute" onClick={()=>this.reCompute()}><i className="fa fa-refresh"></i></Col>
              <Col xs="6" className="mainc">
              <Row>
                <Col xs="2" onClick={()=>this.pagination(-1)} className="iconcal" style={{float:"right"}}><i className="fa fa-arrow-circle-left"></i></Col>
                <Col xs="8" className="title" onClick={()=>this.setState({openCalendar: true})}><h3>{MONTHS[(this.state.month - 1) || 0]} {this.state.year}</h3></Col>
                <Col xs="2" onClick={()=>this.pagination(1)} className="iconcal" style={{float:"left"}}><i className="fa fa-arrow-circle-right"></i></Col>
              </Row> 
              </Col>
              <Col xs="3"></Col>
          </Row>
          </div>
          <header className="AppCalendar-header">
          <div className="wrapperCal">
              { this.state.loaded && this.state.daysData!==null ? this.createCalendar() : <Loading/>  }             
          </div>
           </header> 
        </div>
      )
  }
}

// const mapStateToProps = state => {
//     return {...state}
// }

const mapStateToProps = (state) => ({
  activeUnit: state.simple.result!==undefined ? state.simple.result.payload : null
})


export default connect(mapStateToProps, null)(Calendar); 
// export default Calendar

// axios.get('https://keebus.pro/api/read/?unit=110100001&param=CN1').then(res => {
// https://www.w3schools.com/icons/fontawesome_icons_webapp.asp