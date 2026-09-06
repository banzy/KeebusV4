import React, { Component } from "react";
// import { connect } from 'react-redux';
import { setObject, getObject } from '../../actions/'

const mapDispatchToProps = dispatch => ({
    setObject: (p) => dispatch(setObject(p)),
    getObject: (p) => dispatch(getObject(p))
  })
  
const mapStateToProps = state => ({
   ...state
})

class Connredux extends Component {

    componentDidMount(){
        this.dispActionGet();
    }

    dispActionSet = (obj) => {
        this.props.setObject(obj)
    }
    dispActionGet = (ref) => {
        this.props.getObject(ref)
    }
    render () {
      return (
         <div>
            <pre>{ JSON.stringify(this.props.reducer.result) } </pre>
            <button onClick={() => this.dispActionSet({id: 'user', payload: {a:55,b:5}})}>dispActionSet</button>
            <button onClick={() => this.dispActionGet()}>dispActionGet</button>
         </div>
      )
    }
  }

export default Connredux;
//export default connect(mapStateToProps, mapDispatchToProps)(Connredux);