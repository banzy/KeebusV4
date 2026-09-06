import React, { Component } from 'react';
import { Row } from 'reactstrap';

import tools from '../modules/tools';

class GraphBars extends Component {
  
    state = { graphBars: '' }
    
    componentDidUpdate(previousProps, previousState) {
        if (previousProps.dataset !== this.props.dataset) {
          if (this.props.dataset!==null && this.props.dataset[0]!==undefined && this.props.activeKey==='PW0') this.setState({graphBars: tools.barGraph(this.props.dataset)})
        }
    }
    render () {
      return (
         <Row> 
           <div className="vu" dangerouslySetInnerHTML={{__html: this.state.graphBars}} />
         </Row> 
      )
    } 
  } 

  export default GraphBars