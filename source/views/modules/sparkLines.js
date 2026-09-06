import React, { Component } from 'react';
import { Sparklines } from 'react-sparklines';

class sparkLines extends Component{

    render () {
        return (
            <div className="sparkline">
                <Sparklines data={[4,4,6,5,9,8,10]} width={32} height={16} margin={5}> 
                    <SparklinesLine color="orange" style={{ strokeWidth: .3, fill: "none" }}/>
                </Sparklines>
            </div>
      )
    }
}

export default sparkLines