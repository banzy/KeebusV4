import React, { Component } from 'react';
import AnimatedNumber from 'react-animated-number';

const numberWithCommas = (x) => x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");

class Test extends Component {

    render() {

        return (
          
            <div className="row">
         
                     <div key={0} className={`alert-info counter`}>
                      
                            <AnimatedNumber 
                                style={{
                                    // fontSize: '2.0em',
                                    fontWeight: 'bold'
                                }}
                                duration={1000}
                                frameStyle={perc => (perc === 100 ? {} : {opacity: 0.6})}
                                stepPrecision={0}
                                value={3456}
                                formatValue={n => `${numberWithCommas(n)}`}
                                />
                               
                    </div> 
              
            </div>

        
        )
    } 
}

export default Test;