import React, { Component } from 'react';
// import { Redirect } from 'react-router-dom'
import { BrowserRouter, Route, Switch } from 'react-router-dom';
// import { renderRoutes } from 'react-router-config';
// import Loadable from 'react-loadable';
//import { connect } from 'react-redux';
//import { setObject } from './actions/'
//import configureStore from './store.js';

import './App.scss';

// const mapDispatchToProps = dispatch => ({
//   setObject: (p) => dispatch(setObject(p))
// })
//const mapStateToProps = state => ({...state})

//const store = configureStore();

const loading = () => <div className="animated fadeIn pt-3 text-center">...</div>;

const Login = React.lazy(() => import('./views/Pages/Login'));
const DefaultLayout = React.lazy(() => import('./containers/DefaultLayout'));
// const Register = React.lazy(() => import('./views/Pages/Register'));
// const Page404 = React.lazy(() => import('./views/Pages/Page404'));
// const Page500 = React.lazy(() => import('./views/Pages/Page500'));

// important  window.location.href.indexOf('setup')

// const store = configureStore();
// const state = store.getState();

class App extends Component {
//  componentWillMount(){
     //this.dispActionSet({id:'users', payload: 'joe'});
    // store.dispatch(setObject({a:2}));
    //console.log('from redux',this.props.reducer.result)
 // }
   //dispActionSet = (obj) => this.props.setObject(obj);

  render() { 
    return (
      <BrowserRouter>
          <React.Suspense fallback={loading()}>
         <Switch>
              <Route exact path="/login" name="Login Page" render={props => <Login {...props}/>} />
              {/* <Route exact path="/register" name="Register Page" render={props => <Register {...props}/>} />
              <Route exact path="/404" name="Page 404" render={props => <Page404 {...props}/>} />
              <Route exact path="/500" name="Page 500" render={props => <Page500 {...props}/>} /> */}
              { (sessionStorage.getItem('user')!==null && sessionStorage.getItem('user')) || window.location.href.indexOf('setup')!==-1 ?  
                <Route path="/" name="Home" render={props => <DefaultLayout {...props}/>} />
                :
                <Route path="/" name="Home" render={props => <Login {...props}/>} />   
              }

            </Switch>
            </React.Suspense>
      </BrowserRouter>
    )
  }
}

// export default connect(mapStateToProps, null)(App);
export default App