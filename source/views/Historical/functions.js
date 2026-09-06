import axios from 'axios';
import tools from '../modules/tools';
import Config from '../components/config';

class Functions {
    constructor(){
        this.DEVTEST = !true;
    }
    paramsDay(data=null,param, wdg, stateMonth){
        const daysData = [];
        const incremental = (param==='KW0' || param==='KR0' || param==='CN1' || param==='CN2') ? true : false; 
        const totals = {};
        if (data && data[0][0]!==undefined && wdg[param]) {
            data = data[0];
            let ref = tools.timeConvSimple(data[0][0]);
            if(incremental){
              let last = 0;
              for(let t=0;t<data.length;t++){
                data[t][1] /= wdg[param].scale;
                if (ref!==tools.timeConvSimple(data[t][0]) && t!==0) {
                    daysData.push({d: ref, start: data[t-1][1] })
                    ref = tools.timeConvSimple(data[t][0]);
                } 
                last = data[t][1]
              }
              for(let f=0;f<daysData.length-1;f++) {
                  daysData[f].elapsed = daysData[f+1].start - daysData[f].start;
                  daysData[f].elapsed = Math.round(100*daysData[f].elapsed)/100;
              }
              [totals.start, totals.end, totals.elapsed] = [0,0,0]
              if(daysData[0]!==undefined) {
                daysData[daysData.length-1].elapsed = Math.round(100*(last - daysData[daysData.length-1].start))/100;
                totals.start = daysData[0].start;
                totals.end = daysData[daysData.length-1].start + daysData[daysData.length-1].elapsed;
                totals.elapsed = Math.round(1000 * (totals.end - daysData[0].start))/1000
              }
            }else{  
              let [sum, max, min, cnt, tmMax, tmMin] = [0,0,0,0,0,0];
              for(var t=0;t<data.length;t++){
                  data[t][1] /= wdg[param].scale;
                  sum += data[t][1];
                  if (data[t][1]>max) { max = data[t][1]; tmMax = data[t][0] } 
                  if (data[t][1]<min) { min = data[t][1]; tmMin = data[t][0] }
                  cnt++; 
                  if (ref!==tools.timeConvSimple(data[t][0])) {
                     daysData.push({d: ref, avg: Math.round(100*sum/cnt)/100, max, min, tmMax, tmMin });
                     ref = tools.timeConvSimple(data[t][0]);
                     [min,max,sum,cnt] = [0,0,0,0];
                     tmMax = data[t][0]; 
                     tmMin = data[t][0];
                  } 
              }
              //remaining data of today
              if (stateMonth-1 === tools.timeConverterOpts(data[t-1][0]).nmonth) daysData.push({d: tools.timeConvSimple(data[t-1][0]), avg: Math.round(100*sum/cnt)/100, max, min, tmMax, tmMin });
              [totals.max, totals.tmMax, totals.min, totals.tmMin] = [0,0,0,0]
              daysData.forEach(d => { 
                  if (d.max > totals.max) { totals.max = d.max; totals.tmMax = d.tmMax }
                  if (d.min < totals.min) { totals.min = d.min; totals.tmMin = d.tmMin } 
              })
              totals.avg = Math.round(100*tools.average(tools.arrFromArrOfObjs(daysData,'avg')))/100;
            }  
          return { daysData, totals } 
        } else {
          return null
        }
     }

     async dataGetter(unit, params, month, year, currentMonth, currentYear){
        //console.log('dataGetter month',month)
        const dateGTE = `01/${month || currentMonth}/${year || currentYear}`;
        const dateLTE = !this.DEVTEST ? month<12 ? `01/${month+1}/${year}` : `1/01/${year+1}` :  month<12 ? `05/${month}/${year}` : `5/${month}/${year}`;
        const gte = tools.epochAthisTimeFullDate('00:00',dateGTE);        
        const lte = tools.epochAthisTimeFullDate('00:00',dateLTE) + 86400000;
        const obj = { idDevice: unit, params, limit: 520000, b: tools.objectIdFromEpoch(gte), a: tools.objectIdFromEpoch(lte) }
        const dataGraph = await axios.post(`${Config.serverURL}/getparamsrecs`,obj).then(res => {
          //return tools.normalizeData(res.data.dataset);
          return res.data
      }, res => {throw new Error('error', res)})
        return dataGraph!==false ? dataGraph : null
    }

}

export default Functions