import React, { Component } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from 'recharts';

class reChart extends Component{
    state = { data: null }
    
    componentDidUpdate(previousProps, previousState) {
        if (previousProps.data !== this.props.data) {
           if (this.props.data!==null && this.props.data[0]!==undefined) { 
               //console.log('props',this.props)
               const data = [];
           //    this.props.data.map(item => data.push({name: item[0].split(':')[0],uv: item[1]}));
               this.props.data.map(item => data.push({name: (item[0] > 10) ? item[0] : '0' +item[0], uv: item[1]}));
               this.setState({data})
            }
        }
    }

    render () {

        return (
        <div width="100%">
         {this.state.data!==null ? <LineChart data={this.state.data} width={900} height={150} margin={{top: 5, right: 30, left: 20, bottom: 5}}>
                <XAxis dataKey="name"/>
                {/* <YAxis/> */}
                <CartesianGrid strokeDasharray="3 3"/>
                {/* <Tooltip/> */}
                {/* <Legend /> */}
                {/* <Line type="monotone" dataKey="pv" stroke="#82ca9d" activeDot={{r: 8}}/> */}
                <Line type="monotone" dataKey="uv" stroke="#8884d8" strokeWidth={2} dot={false} animationBegin={this.props.delay}/>  
            </LineChart> : null }
        </div>
      )
    }
}

export default reChart; 

// const redata = [
//   {name: 'A', uv: 4000, pv: 2400, amt: 2400},
//   {name: 'B', uv: 3000, pv: 1398, amt: 2210},
//   {name: 'C', uv: 7000, pv: 9800, amt: 2290},
//   {name: 'D', uv: 2780, pv: 3908, amt: 2000},
//   {name: 'E', uv: 1890, pv: 4800, amt: 2181},
// ];

// <LineChart width={300} height={150}
// type="step" OK
// container http://jsfiddle.net/4zja5eo0/17/