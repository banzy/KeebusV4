import React, { Component } from 'react';
// import { Progress, TabContent, TabPane } from 'reactstrap';
import PropTypes from 'prop-types';
// import classNames from 'classnames';
// import { connect } from 'react-redux';
// import { AppSwitch } from '@coreui/react'
// import Comminfo from '../../views/modules/comminfo';
// import { simpleAction, complexAction, createPost } from '../../actions/'

// const mapDispatchToProps = dispatch => ({
//   simpleAction: () => dispatch(simpleAction()),
//   complexAction: (p) => dispatch(complexAction(p)),
//   createPost: () => dispatch(createPost()),
// })

// const mapStateToProps = state => ({
//  ...state
// })

const propTypes = {
  children: PropTypes.node,
}

const defaultProps = {}

class DefaultAside extends Component {

  constructor(props) {
    super(props);
    this.toggle = this.toggle.bind(this);
    this.state = {
      activeTab: '3'
    }
  }
  // dispAction = (e) => {
  //   switch (e) {
  //      case 1:
  //        this.props.simpleAction();
  //        break;
  //       case 2:
  //        this.props.complexAction(0);
  //        break;
  //       default:
  //       this.props.complexAction(0);
  //    } 
  // }
  // createPost = (e)=>{
  //   this.props.createPost(e);
  // }

  toggle(tab) {
    if (this.state.activeTab !== tab) {
      this.setState({
        activeTab: tab
      })
    } 
  }

  render() {

    // eslint-disable-next-line
    const { children, ...attributes } = this.props;
    return (
      <React.Fragment>
        {/* <Nav tabs>
          <NavItem>
            <NavLink className={classNames({ active: this.state.activeTab === '3' })}
                     onClick={() => {
                       this.toggle('3');
                     }}>
              <i className="icon-settings"></i>
            </NavLink>
          </NavItem>
        </Nav> */}
        {/* <TabContent activeTab={this.state.activeTab}> */}
          {/* <TabPane tabId="3" className="p-3"> */}
            {/* <h6>Settings</h6> */}
            {/* <Comminfo /> */}
            {/* <div>
               <pre>{ JSON.stringify(this.props.reducer.result) } </pre>
             
               <button onClick={() => this.dispAction(1)}>Test redux action 1</button>
               <button onClick={() => this.dispAction(2)}>Test redux action 2</button> 
               <button onClick={() => this.createPost('IL0')}>redux POST</button> 
      
            </div> */}

            {/* <div className="aside-options">
              <div className="clearfix mt-4">
                <small><b>Option 1</b></small>
                <AppSwitch className={'float-right'} variant={'pill'} label color={'success'} defaultChecked size={'sm'}/>
              </div>
              <div>
                <small className="text-muted">Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod
                  tempor incididunt ut labore et dolore magna aliqua.
                </small>
              </div>
            </div>

            <div className="aside-options">
              <div className="clearfix mt-3">
                <small><b>Option 2</b></small>
                <AppSwitch className={'float-right'} variant={'pill'} label color={'success'} size={'sm'}/>
              </div>
              <div>
                <small className="text-muted">Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod
                  tempor incididunt ut labore et dolore magna aliqua.
                </small>
              </div>
            </div>

            <div className="aside-options">
              <div className="clearfix mt-3">
                <small><b>Option 3</b></small>
                <AppSwitch className={'float-right'} variant={'pill'} label color={'success'} defaultChecked size={'sm'} disabled/>
                <div>
                  <small className="text-muted">Option disabled.</small>
                </div>
              </div>
            </div>

            <div className="aside-options">
              <div className="clearfix mt-3">
                <small><b>Option 4</b></small>
                <AppSwitch className={'float-right'} variant={'pill'} label color={'success'} defaultChecked size={'sm'} />
              </div>
            </div>

            <hr />
            <h6>System Utilization</h6>

            <div className="text-uppercase mb-1 mt-4">
              <small><b>CPU Usage</b></small>
            </div>
            <Progress className="progress-xs" color="info" value="25" />
            <small className="text-muted">348 Processes. 1/4 Cores.</small>

            <div className="text-uppercase mb-1 mt-2">
              <small><b>Memory Usage</b></small>
            </div>
            <Progress className="progress-xs" color="warning" value="70" />
            <small className="text-muted">11444GB/16384MB</small>

            <div className="text-uppercase mb-1 mt-2">
              <small><b>SSD 1 Usage</b></small>
            </div>
            <Progress className="progress-xs" color="danger" value="95" />
            <small className="text-muted">243GB/256GB</small>

            <div className="text-uppercase mb-1 mt-2">
              <small><b>SSD 2 Usage</b></small>
            </div>
            <Progress className="progress-xs" color="success" value="10" />
            <small className="text-muted">25GB/256GB</small> */}
          {/* </TabPane>
        </TabContent> */}
      </React.Fragment>
    )
  }
}

DefaultAside.propTypes = propTypes;
DefaultAside.defaultProps = defaultProps;

export default DefaultAside;

//export default connect(mapStateToProps, mapDispatchToProps)(DefaultAside);
