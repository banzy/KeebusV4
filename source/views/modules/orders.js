import React, { Component } from 'react';
import AnimatedNumber from 'react-animated-number';
// import { Sparklines, SparklinesLine } from 'react-sparklines';

const numberWithCommas = (x) => {
   // x = parseInt(x);
    x = x || 0;
    return x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}
// https://api.keebus.com/orders/?unit=110100001&time_start=1538472800&ref=282773G
class Orders extends Component {
    state = {
            orders: {} 
    }
    UNSAFE_componentWillReceiveProps(){
        this.setState({ orders: this.props.orders})
    }

    render() { 
        const wanted = ['TP1','TP2','RCN1','RCN2'];
        const title = {'TP1':'items/min','TP2':'items/min','RCN1':'','RCN2':''};
        const orders = this.state.orders;
       // console.log('trend',this.props.trend);
        return (
            <div className="row">
             {(orders && orders!==null) ?
                Object.keys(orders).map(key => 
                   (wanted.indexOf(key)!==-1) &&
                   <div className="alert-info counter order col-md-12 col-lg-6 col-6 blocks">
                         <div className="title">{key} {title[key]}</div>
                        {(key==='TP1' || key==='TP2') ? <div className={`iconArrow order ${this.props.trend}`}></div> : '' }
                     {/* <div className="sparkline">
                            <Sparklines data={[5,8,5,10,7,4,6,7,10,7,6,9,8,7,6]} width={16} height={8} margin={5}> 
                                <SparklinesLine color="orange" style={{ strokeWidth: .2, fill: "none" }}/>
                            </Sparklines>
                        </div> */}
                         <AnimatedNumber 
                         // onClick={() => this.handleClick(obj.k)}
                             style={{
                                 fontSize: 28,
                                 fontWeight: 'bold'
                             }}
                             duration={1000}
                             frameStyle={perc => (perc === 100 ? {} : {opacity: 0.6})}
                             stepPrecision={0}
                             value={orders[key]}
                             formatValue={n => `${numberWithCommas(n)}`}
                             />
                             {/* <div className="bottom">{title[key]}</div> */}
                   </div> 
                ) 
                 : null
              }
                {/* <FadeExample visibleButton={this.state.visibleButton} /> */}
            </div>
        )
    }
}

export default Orders;