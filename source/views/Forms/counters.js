import React, { useState } from 'react';
import AnimatedNumber from 'react-animated-number';
import Loading from '../modules/Loading';

const numberWithCommas = (x, dec=1) =>  {
    return x.toFixed(dec).replace(/\B(?=(\d{3})+(?!\d))/g, ",") 
}

export default (props) => {

    const [totals] = useState(props.totals || null);
    const [today] = useState(props.today || null);
    const [sets] = useState(props.settings[0]);

   // console.log('counters',props)

    function handleClick(filter) {
        props.onSelectFilter(filter);
    }

    return (
        <> 
         <div className="row chart-wrapper">
          
          
             {totals!==null ?
                 totals.map((obj,i) => {

                if (sets[obj.k]) {          

                 return (     
                props.idUnit==='110100003' && sets[obj.k].name==='CN2' ?
                 null :
                  <div key={i} className={`alert-info areacounter col-md-12 col-lg-6 col-6 blocks ${(i!==0 || totals.length<2) ? 'noborder' : null}`}>
                   
                    <div className="title">{sets[obj.k].name} TOTAL {props.comments || ''}</div>
                         <AnimatedNumber onClick={() => handleClick(obj.k)}
                             style={{
                                 // fontSize: '2.0em',
                                 fontWeight: 'bold'
                             }}
                             duration={1000}
                             frameStyle={perc => (perc === 100 ? {} : {opacity: 0.6})}
                             stepPrecision={0}
                             value={obj.v}
                             formatValue={n => `${numberWithCommas(n,0)}`}
                             />
                             <span className="small"> {sets[obj.k].units}</span>
                 </div> )
             } else {
                 return null
             }

              }) : <Loading/>
           }
         </div>
         <div className="row chart-wrapper">
             {today!==null ?
                 today.map((obj,i) => {

             if (sets[obj.k]!==undefined) {

                 return (
                 props.idUnit==='110100003' && sets[obj.k].name==='CN2' ?
                 null :
                 <div key={i} className={`alert-info areacounter col-md-12 col-lg-6 col-6 blocks ${(i!==0 || today.length<2) ? 'noborder' : null}`}>    
                     <div className="title">{sets[obj.k].name} today {props.comments || ''}</div>
                         <AnimatedNumber onClick={() => handleClick(obj.k)}
                             style={{
                                 // fontSize: '2.0em',
                                 fontWeight: 'bold'
                             }}
                             duration={1000}
                             frameStyle={perc => (perc === 100 ? {} : {opacity: 0.6})}
                             stepPrecision={0}
                             value={obj.v}
                             formatValue={n => `${numberWithCommas(n,0)}`}
                             />
                             <span className="small"> {sets[obj.k].units}</span>
                  </div> )
             } else {
                 return null
             }

              }) : <Loading/>
           }
         </div>
      </> 
     )
}