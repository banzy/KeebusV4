import React, { Component, Suspense } from 'react';
import { Redirect, Route, Switch } from 'react-router-dom';
import { Container } from 'reactstrap';
import AppContext from '../../views/components/AppContext';
//import { bake_cookie, read_cookie } from 'sfcookies'; 
//import axios from 'axios';
//import { connect } from 'react-redux';
// import { connect } from 'react-redux';
// import { setObject, getPayloadfromId } from '../../actions/'

import {
  //AppAside,
  //AppBreadcrumb,
  AppFooter,
  AppHeader,
  AppSidebar,
  AppSidebarFooter,
  AppSidebarForm,
  AppSidebarHeader,
  AppSidebarMinimizer,
  AppSidebarNav,
} from '@coreui/react';
// sidebar nav config
import navigation from '../../_nav';
// routes config
import routes from '../../routes';

// const mapDispatchToProps = dispatch => ({
//   setObject: (p) => dispatch(setObject(p))
// })
// const mapStateToProps = state => ({...state})
const DEBUG = true;
if (!DEBUG) console.log = function() {};   //hide the console messages
//const DefaultAside = React.lazy(() => import('./DefaultAside'));
const DefaultFooter = React.lazy(() => import('./DefaultFooter'));
const DefaultHeader = React.lazy(() => import('./DefaultHeader'));

const sess = JSON.parse(sessionStorage.getItem('user'));

const globalSettings = {
  user: sess || {}
}

class DefaultLayout extends Component {

  // constructor(props) {
  //   super(props);
  // }  
  // componentWillMount(){
  //   console.log('getStorage',JSON.parse(sessionStorage.getItem('user')))
  //   if (JSON.parse(sessionStorage.getItem('user')).token === undefined) window.location.href = `${Config.serverURL}/login`; 
  // }

  // dispActionSet = (obj) => this.props.setObject(obj);
  // dispActionGet = (id) => this.props.getObject(id);
  
 // componentWillMount(){
    //console.log(this.state)
 // }

  loading = () => <div className="animated fadeIn pt-1 text-center"></div> // Loading...

  signOut(e) {
    e.preventDefault()
    this.props.history.push('/login')
  }
  refresh(){
    if (window.location.href.indexOf('/dashboard/0')!==-1)  window.open('/dashboard',"_self");
  }

  render() {

    return (
      <AppContext.Provider value={globalSettings}>
          <div className="app">
            <AppHeader fixed>
              <Suspense  fallback={this.loading()}>
                <DefaultHeader onLogout={e=>this.signOut(e)}/>
              </Suspense>
            </AppHeader>
            <div className="app-body">
            { sess!==null && sess.token !== undefined ?
              <AppSidebar fixed display="lg" onClick={() => this.refresh()}>
                <AppSidebarHeader />
                <AppSidebarForm />
                <Suspense>
                    <AppSidebarNav navConfig={navigation} {...this.props} />
                </Suspense>
                <AppSidebarFooter />
                <AppSidebarMinimizer/>
              </AppSidebar> : null }
              <main className="main">
                {/* <AppBreadcrumb appRoutes={routes}/> */}
                <Container fluid>
                  <Suspense fallback={this.loading()}>
                    <Switch>
                      {routes.map((route, idx) => {
                        return route.component ? (
                        
                          <Route
                            key={idx}
                            path={route.path}
                            exact={route.exact}
                            name={route.name}
                            render={props => (
                              <route.component {...props} />
                            )} />
                      
                        ) : (null)
                      })}
                      <Redirect from="/" to="/dashboard" />
                    </Switch>
                  </Suspense>
                </Container>
              </main>
              {/* <AppAside fixed>
                <Suspense fallback={this.loading()}>
                  <DefaultAside />
                </Suspense>
              </AppAside> */}
            </div>
            <AppFooter>
                <DefaultFooter />
            </AppFooter> 
          </div>
      </AppContext.Provider>
    )
  }
}

//export default connect(mapStateToProps, mapDispatchToProps)(DefaultLayout);
export default DefaultLayout