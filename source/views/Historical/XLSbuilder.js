import axios from 'axios';
import tools from '../modules/tools';
import Config from '../components/config';
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export default (yt, unitName, year) => {
    let table = [];
    const A = 3;
    const now = new Date();
    let data = [
          {n: 'unit ', c:[A-2,1]},{n: unitName, c:[A-2,2],style: { font:{bold:true,color:'#0800FF'} }},{n: now.toISOString() , c:[A-2,6], font:{color:'#0800FF'}},
          {n: year + '', c:[A,1],style: { font:{bold:true} }},{n:'A avg',c:[A,2],style: {font:{bold:true}}},{n:'A max',c:[A,3],style: {font:{bold:true}}},{n:'A max time',c:[A,4],style: {font:{bold:true}}},
          {n:'kW avg',c:[A,5],style: {font:{bold:true}}},{n:'kW max',c:[A,6],style: {font:{bold:true}}},{n:'kW min',c:[A,7],style: {font:{bold:true}}},
          {n:'φ avg',c:[A,8],style: {font:{bold:true}}},
          {n:'kW/h',c:[A,9],style: {font:{bold:true}}},
          {n:'kVAr/h',c:[A,10],style: {font:{bold:true}}}
    ];
    let [yElapsedA,yElapsedR,CN1elapsed,CN2elapsed] = [0,0,0,0];

    for(let m=0;m<12;m++){
       yElapsedA += yt['KW0'][m].elapsed;
       yElapsedR += yt['KR0'][m].elapsed;
       CN1elapsed += yt['CN1'][m].elapsed;
       CN2elapsed += yt['CN2'][m].elapsed;

       table.push( 
             { n: MONTHS[m], c:[m+A+1,1] },
             { n: yt['IL0'][m].avg!==null ? parseFloat(yt['IL0'][m].avg.toFixed(3)) : 0, c:[m+A+1,2] },
             { n: yt['IL0'][m].max!==null ? parseFloat(yt['IL0'][m].max.toFixed(3)) : 0, c:[m+A+1,3] },
             { n: yt['IL0'][m].tmMax!==null && yt['IL0'][m].tmMax!==undefined ? tools.timeConverter(yt['IL0'][m].tmMax) : '', c:[m+A+1,4],style: { font:{color:'#0800FF'} } },
             { n: yt['PW0'][m].avg!==null ? parseFloat((0.001*yt['PW0'][m].avg).toFixed(3)) : 0, c:[m+A+1,5] },
             { n: yt['PW0'][m].max!==null ? parseFloat((0.001*yt['PW0'][m].max).toFixed(3)) : 0, c:[m+A+1,6] },
             { n: yt['PW0'][m].max!==null ? parseFloat((0.001*yt['PW0'][m].min).toFixed(3)) : 0, c:[m+A+1,7] },
             { n: yt['PF0'][m].avg!==null ? yt['PF0'][m].avg : 1, c:[m+A+1,8] },
             { n: yt['KW0'][m].elapsed!==0 ? parseFloat(yt['KW0'][m].elapsed.toFixed(3)) : 0, c:[m+A+1,9] },
             { n: yt['KR0'][m].elapsed!==0 ? parseFloat(yt['KR0'][m].elapsed.toFixed(3)) : 0, c:[m+A+1,10] }
             
       )
     } 
     table.push({ n: 'Total', c:[A+14,8], style: { font:{bold:true,color:'#FF0000'}}},{ n: yElapsedA, c:[A+14,9] }, { n: yElapsedR, c:[A+14,10] })
  
     table.push(
        {n: year + '', c:[A+17,1],style: { font:{bold:true} }},{n:'V avg',c:[A+17,3],style: {font:{bold:true}}},{n:'V max',c:[A+17,4],style: {font:{bold:true}}},
        {n:'kVA avg',c:[A+17,5],style: {font:{bold:true}}},{n:'kVA max',c:[A+17,6],style: {font:{bold:true}}},{n:'kVA min',c:[A+17,7],style: {font:{bold:true}}},
        {n:'kVAr avg',c:[A+17,8],style: {font:{bold:true}}},{n:'kVAr max',c:[A+17,9],style: {font:{bold:true}}},{n:'kVAr min',c:[A+17,10],style: {font:{bold:true}}}
     )
  
     for(let m=0;m<12;m++){
      table.push( 
            { n: MONTHS[m], c:[m+A+18,1] },
            { n: yt['VL0'][m].avg!==null ? parseFloat(yt['VL0'][m].avg.toFixed(3)) : 0, c:[m+A+18,3] },
            { n: yt['VL0'][m].max!==null ? parseFloat(yt['VL0'][m].max.toFixed(3)) : 0, c:[m+A+18,4] },
            { n: yt['PA0'][m].avg!==null ? parseFloat((0.001*yt['PA0'][m].avg).toFixed(3)) : 0, c:[m+A+18,5] },
            { n: yt['PA0'][m].max!==null ? parseFloat((0.001*yt['PA0'][m].max).toFixed(3)) : 0, c:[m+A+18,6] },
            { n: yt['PA0'][m].min!==null ? parseFloat((0.001*yt['PA0'][m].min).toFixed(3)) : 0, c:[m+A+18,7] },
            { n: yt['PR0'][m].avg!==null ? parseFloat((0.001*yt['PR0'][m].avg).toFixed(3)) : 0, c:[m+A+18,8] },
            { n: yt['PR0'][m].max!==null ? parseFloat((0.001*yt['PR0'][m].max).toFixed(3)) : 0, c:[m+A+18,9] },
            { n: yt['PR0'][m].min!==null ? parseFloat((0.001*yt['PR0'][m].max).toFixed(3)) : 0, c:[m+A+18,10] }
      )
    } 
  
    table.push(
      {n: year + '', c:[A+32,1],style: { font:{bold:true} }},
      {n:'CN1 units',c:[A+32,7],style: {font:{bold:true}}},
      {n:'CN2 units',c:[A+32,8],style: {font:{bold:true}}},
      {n:'Temp avg',c:[A+32,9],style: {font:{bold:true}}},
      {n:'Temp max',c:[A+32,10],style: {font:{bold:true}}}
     )
  
     for(let m=0;m<12;m++){
      table.push( 
            { n: MONTHS[m], c:[m+A+33,1] },
            { n: yt['CN1'][m].elapsed ? parseFloat(yt['CN1'][m].elapsed.toFixed(3)) : 0, c:[m+A+33,7] },
            { n: yt['CN2'][m].elapsed ? parseFloat(yt['CN2'][m].elapsed.toFixed(3)) : 0, c:[m+A+33,8] },
            { n: yt['TP1'][m].avg!==null ? parseFloat(yt['TP1'][m].avg.toFixed(2)) : 0, c:[m+A+33,9] },
            { n: yt['TP1'][m].max!==null ? parseFloat(yt['TP1'][m].max.toFixed(2)) : 0, c:[m+A+33,10] }
      )
    } 
  
    table.push(
          { n: 'Total', c:[A+46,6], style: { font:{bold:true,color:'#FF0000'}}},
          { n: CN1elapsed, c:[A+46,7] }, 
          { n: CN2elapsed, c:[A+46,8] }
     )

    data = data.concat(table);
    table = [];
      
    const filename = `${unitName}_${year}`.replace(/ /gi,'');
    axios({
        url: `${Config.serverURL}/xls`,
        data,
        method: 'POST',
        responseType: 'blob', // important
      }).then(res => {
        const url = window.URL.createObjectURL(new Blob([res.data]));
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `${filename}.xlsx`); //or any other extension
        document.body.appendChild(link);
        link.click()
      })
  }