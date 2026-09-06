import React, { Component } from 'react';
//import tools from './tools';
import { Row } from 'reactstrap';
import { BarChart, Bar, Tooltip, Line,LineChart, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from 'recharts';

//const keys = {PW0: 'W', VL0: 'V', IL0:'A', PR0:'VAr', PA0:'VA', PF0: 'φ'}

const CustomLabel = props => {
  return  props.datalen<10 ? <text dy={-4} fill={props.stroke} fontSize={10} textAnchor="middle">{props.value}</text> : null
}

function formatXAxis(tickItem) {
    tickItem += '';
    return tickItem.split('-')[0]
}

class Grapher extends Component { 
    constructor() {
      super();
      this.state = { linesType: true, redata: null, ...this.props }
    }
   
    componentDidMount(){
        this.setState({redata: this.props.dataset, linesType: this.props.bar ? false : true })
        //console.log('dataset',this.props.dataset)
    }

   componentDidUpdate(previousProps, previousState) {
      if (previousProps.dataset !== this.props.dataset) {
        //console.log('dataset 3',this.props.dataset);
        this.setState({redata: this.props.dataset, linesType: this.props.bar ? false : true })
      }
   }

    // https://recharts.org/en-US/examples/SimpleLineChart

    toggle(){
        this.setState({linesType: !this.state.linesType})  
    }
    
    render() {

        return (
          <Row onClick={()=>this.toggle()}>
             <div className="rechart">
             {/* {JSON.stringify(this.state.redata)} */}
              {this.state.redata!==null && this.state.redata!==undefined ?
               <div> 
                {/* <h4> <b>{this.props.month}</b> {this.props.year} <span style={{fontSize:'.6em'}}>{this.props.units}</span></h4> */}
                {!this.state.linesType ? <h6>{this.props.unitsA || this.props.units }</h6> : <h6>{this.props.unitsB || this.props.units}</h6> }
                <ResponsiveContainer width='98%' aspect={7/3}> 
                {this.state.linesType ?
                  <LineChart data={this.state.redata} margin={{ top: 5, right: 20, left: 0, bottom: 0 }}>
                      <XAxis dataKey="d" tickFormatter={formatXAxis} tick={{ fill:'#CCCCCC',fontSize: 10 }}/>
                      <YAxis tick={{ fill:'#CCCCCC', fontSize: 10 }} /> 
                      <CartesianGrid stroke="#323546" strokeDasharray="2 2"/>
                      <Tooltip contentStyle={{backgroundColor:'black', border: 'none', borderRadius:'4px'}} />
                     <Line isAnimationActive={this.props.isAnimationActive} style={{opacity: 1}} type="monotone" dataKey={this.props.show[0]} stroke={this.props.color} dot={{ r: 0 }} 
                      label={<CustomLabel datalen={this.state.redata.length} stroke={this.props.color} />} /> 
                     {/* {this.props.show[1] === 'max' || this.props.show[1] === 'min' ?  */}
                    { this.props.show[1] !== undefined ?
                     <Line isAnimationActive={this.props.isAnimationActive} type="monotone" dataKey={this.props.show[1]} stroke="red" style={{opacity: 1}} dot={{ r: 0 }}/> 
                     : null }
                    </LineChart>
                  : 
                   <BarChart
                      data={this.state.redata}
                      barSize={48}
                      margin={{ top: 5, right: 20, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#323546" />
                      <XAxis dataKey="d" tick={{ fill: '#CCCCCC',fontSize: 11 }} tickFormatter={formatXAxis}/>
                      <YAxis tick={{ fill: '#CCCCCC',fontSize: 10 }} />
                      { this.state.redata.length > 13 ? <Tooltip contentStyle={{backgroundColor:'black', border: 'none', borderRadius:'4px'}} /> : null }
                      {/* <Tooltip /> */}
                      {/* <Legend />  */}
                    { this.state.redata.length < 13 ? 
                    <Bar dataKey={this.props.show[0]} label={{ fill: this.props.colorText || 'white', fontSize: this.props.barText!==false ? 10 : 0 }} style={{opacity: .8}} fill={this.props.color} /> 
                      : <Bar style={{opacity: .7}} dataKey={this.props.show[0]} fill={this.props.color} /> } 
                  </BarChart> }

              </ResponsiveContainer></div> 
             : <div style={{textAlign:'center', marginTop:'52px'}}>There's not enough data to show</div> }
            </div>
          </Row>
        )}
  }

export default Grapher;