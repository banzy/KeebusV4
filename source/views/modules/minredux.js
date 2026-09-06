import React, { Component } from "react";
// import { connect } from 'react-redux';
import { simpleAction, complexAction  } from '../../actions/'

const mapDispatchToProps = dispatch => ({
    simpleAction: () => dispatch(simpleAction()),
    complexAction: (p) => dispatch(complexAction(p))
  })
  
const mapStateToProps = state => ({
   ...state
})

class Minredux extends Component {
    dispAction = (e) => {
      switch (e) {
         case 1:
           this.props.simpleAction();
           break;
          case 2:
           this.props.complexAction(0);
           break;
          default:
          this.props.complexAction(0);
       } 
    }
    render () {
      return (
         <div>
          <pre>{ JSON.stringify(this.props.reducer.result) } </pre>
          <button onClick={() => this.dispAction(1)}>Test redux action 1</button>
           <button onClick={() => this.dispAction(2)}>Test redux action 2</button> 
        </div>
      )
    }
  }

export default Minredux;
//export default connect(mapStateToProps, mapDispatchToProps)(Minredux);