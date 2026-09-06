import React, { Component } from 'react';
import AnimatedNumber from 'react-animated-number';
import { Col,Row } from 'reactstrap';

// const numberWithCommas = (x) => {
//     return x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
// }

class Analogs extends Component{
  state = { temp: null, analog: null, setTemp: null }
   
  //   UNSAFE_componentWillReceiveProps(){
  // //    if (this.props.temps!==null && this.props.activeKey=='IL0') this.setState({graphBars: tools.barGraph(this.props.dataset,24)})
  //     if (this.props.temps!==null) console.log('temps ---- ',this.props.temps[0]); //console.log('temps ---- ',this.isEmpty(this.props.analogs));
  //   }

    componentDidUpdate(previousProps, previousState) {
      const settings = this.props.settings[0];
      if (previousProps.analogs !== this.props.analogs) {
          console.log('+++111111++++++++++--- ',this.props.temps[0])
          var temp = null;
          var setTemp = null;
          if (this.props.temps[0]!==undefined) { 
              temp = this.props.temps[0];
              setTemp = settings[this.props.temps[0].k]
          }
          console.log('+++ temp ++++++++++--- ',temp);   
        //  console.log('+++222222+++++--- ',this.props.analogs[0])
         this.setState({temp, setTemp })
      }
    }
    handleClick(filter) {
        this.props.onSelectFilter(filter);
    }
    render () {
    //  console.log('+++ settings +++++--- ',sets)
      const {temp, setTemp} = this.state;
     
      return (
       
        <Row>   
          <Col xs="12" sm="6" className="alert-info center">
                {JSON.stringify(this.props.analogs)} <br/>
                {this.state.analog}
            </Col>
          
        {temp!==null ?
            <Col xs="12" sm="6" className="alert-info center">  
                <AnimatedNumber onClick={() => this.handleClick(temp.k)}
                                style={{
                                //  fontSize: 48,
                                    color: '#2b4f58',
                                    fontWeight: 'bold'
                                }}
                                duration={1000}
                                frameStyle={perc => (perc === 100 ? {} : {opacity: 0.6})}
                                stepPrecision={0}
                                value={temp.v}
                                formatValue={n => `${n/parseInt(setTemp.scale)}`}
                                />
                        <span className="small" style={{color: '#2b4f58'}}> {setTemp.units}</span>
                    {JSON.stringify(this.state.setTemp['TP1']) } <br/>
                    {/* {JSON.stringify(this.state.setTemp) } */}
                    {/* {JSON.stringify(this.props.settings) } */}
            </Col> :  <Col xs="12" sm="6" className="alert-info center">--</Col> }
        </Row> 
      )
    } 
}

export default Analogs;