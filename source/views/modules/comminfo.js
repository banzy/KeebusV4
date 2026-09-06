import React, { Component } from "react";
import { connect } from 'react-redux';
import tools from './tools'; 
import { simpleAction, complexAction, setObject, getObject } from '../../actions/'
// import PostList from '../../containers/PostList';

const mapDispatchToProps = dispatch => ({
    simpleAction: () => dispatch(simpleAction()),
    complexAction: (p) => dispatch(complexAction(p)),
    setObject: (p) => dispatch(setObject(p)),
    getObject: () => dispatch(getObject())
  })
  
const mapStateToProps = state => ({
   ...state
})

class CommInfo extends Component {
    state = { comm1: '', comm2: '' } 

    toggleTheme = ()=> {
      console.log('toggle theme')
      const theme = this.state.theme === "dark" ? "light" : "dark";
      document.documentElement.classList.add("color-theme-in-transition");
      this.setState({ theme });
      document.documentElement.setAttribute("data-theme", theme);
      window.setTimeout(() => {
        document.documentElement.classList.remove("color-theme-in-transition");
      }, 1000);
    }
    dispAction = (e,obj) => {
      switch (e) {
        case 0:
          this.props.setObject(obj);
          break;
         case 1:
           this.props.simpleAction();
           break;
          case 2:
           this.props.complexAction(0);
          break;
          case 3:
            this.props.getObject();
          break;
          default:
          this.props.complexAction(0);
       } 
    }
   // complexAction = (event) => this.props.complexAction();

    componentDidMount() {
          this.update();
    }
    update(){
      tools.getDataFromQuery(`https://api.keebus.com/read/?unit=110100001&param=CN1`,
          data => {
            this.setState({comm1: data})
            console.log(data.reads[0]);
          })
      tools.postData(`https://keebus.com/delay`,{t:200},
          data => {
            this.setState({comm2: data.delay})
            console.log(data);
          })
    }
    render () {
      return (
         <div>
          <pre>{ JSON.stringify(this.props.reducer.result) } </pre>
          <button onClick={this.toggleTheme}>Toggle Theme</button>
          <button onClick={() => this.dispAction(0,{id: 'unit', payload: {a:85,b:5}})}>set redux object 0</button>
          <button onClick={() => this.dispAction(3)}>get redux object 3</button>
          <button onClick={() => this.dispAction(1)}>Test redux action 1</button>
          <button onClick={() => this.dispAction(2)}>Test redux action 2</button> 
         
            <p>comm1: {JSON.stringify(this.state.comm1)}</p>
            <p>comm2: {JSON.stringify(this.state.comm2)}</p>
        </div>
      )
    }
  }

export default connect(mapStateToProps, mapDispatchToProps)(CommInfo);