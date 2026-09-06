import React, { useState } from 'react';
import AnimatedNumber from 'react-animated-number';
import Loading from '../modules/Loading';

const numberWithCommas = (x) => x.toFixed(1).replace(/\B(?=(\d{3})+(?!\d))/g, ",")

export default (props) => {

    const [counters] = useState(props.counters || null)
    const [freqs] = useState(props.freqs)
    const [sets] = useState(props.settings[0])

    function handleClick(filter){
        props.onSelectFilter(filter);
    }

    return (
        <div className="chart-wrapper">
            
         {counters!==null ?
             counters.map((obj,i) => {
             if (sets[obj.k]!==undefined) {
                 return (
                     <div key={i} className="row">
                         <div className='alert-info counter col-md-6 col-lg-6 col-6 '>
                             <div className="title">{sets[obj.k].name} today</div>
                             <AnimatedNumber 
                                 onClick={ () => handleClick(freqs[i].k)}
                                 style={{ fontWeight: 'bold'}}
                                 duration={1000}
                                 frameStyle={perc => (perc === 100 ? {} : {opacity: 0.6})}
                                 stepPrecision={0}
                                 value={obj.v}
                                 formatValue={n => `${numberWithCommas(n)}`}
                             />
                              <span className="small"> {sets[obj.k].units}</span>
                         </div>

                    { sets['FS1'] && 
                        <div className={`alert-info counter col-md-6 col-lg-6 col-6 ${(i!==1 || i!==3) ? 'noborder' : null}`}>
                             <div>{sets['FS1'].name || freqs[0].k} LIVE</div>
                             <AnimatedNumber 
                                 onClick={ () => handleClick(freqs[i].k) }
                                 style={{ fontWeight: 'bold'}}
                                 duration={1000}
                                 frameStyle={perc => (perc === 100 ? {} : {opacity: 0.6})}
                                 stepPrecision={0}
                                 value={freqs[0].v}
                                 formatValue={n => `${numberWithCommas(n)}`}
                                 />
                             <span className="small"> {sets['FS1'].prounits}</span>   
                         </div> }
                     </div>
                    
                 ) 
                 }else{ return null  }
             }) 
             : <Loading/> } 
         </div>
     ) 
}