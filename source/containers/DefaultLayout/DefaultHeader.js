import React, { Component } from 'react';
import { Dropdown, Nav, Input, InputGroupText } from 'reactstrap';
import { AppNavbarBrand, AppSidebarToggler } from '@coreui/react'; //AppAsideToggler
import logo from '../../assets/img/logo120.png';
import sygnet from '../../assets/img/sygnet.svg';
import Config from '../../views/components/config';
import axios from 'axios';
import { connect } from 'react-redux';
import { setObject } from '../../actions/';

const defaultProps = {};

let activeUnit = JSON.parse(sessionStorage.getItem('activeUnit'));
let listUnits = JSON.parse(sessionStorage.getItem('listUnits'));
const notShow = ['api', 'sim', 'settings', 'dashboard', 'units'];

var timerID = null;

class DefaultHeader extends Component {
  state = { time: '', date: '' };

  componentDidMount() {
    this.updateTime();
    timerID = setInterval(this.updateTime, 2e4);

    //   console.log('activeUnit',activeUnit)
    //   this.props.setObject({id:'activeUnit', payload: [activeUnit[0],activeUnit[1]]});
  }

  componentWillUnmount() {
    clearInterval(timerID);
  }

  setStorage(keyName, obj) {
    sessionStorage.setItem(keyName, JSON.stringify(obj));
  }

  async getUnit(unit) {
    const obj = {
      collection: 'units',
      query: { idDevice: unit },
      projection: { _id: 0, firmware: 0 },
      limit: 1,
    };
    return axios
      .post(`${Config.serverURL}/getrecordsMap`, obj)
      .then((res) => {
        console.log('getUnit connection :::: ', res.data);
        this.setStorage('unit', res.data[0]);
        return res.data[0];
      })
      .catch((error) => console.log(error));
  }

  updateTime = () => {
    const week = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const d = new Date();
    //const time = <span className='lcdfont'>{zeroPadding(d.getHours(), 2)}<span className="tick">:</span>{zeroPadding(d.getMinutes(), 2)}</span>
    const time = (
      <span className="lcdfont" style={{ fontSize: '.8em', opacity: '0.6' }}>
        {zeroPadding(d.getHours(), 2)}
        <span className="tick">:</span>
        {zeroPadding(d.getMinutes(), 2)}
      </span>
    );
    const date = `${week[d.getDay()]} ${zeroPadding(
      d.getDate(),
      2
    )}/${zeroPadding(d.getMonth() + 1, 2)}/${zeroPadding(d.getFullYear(), 4)}`;
    this.setState({ time, date });
    function zeroPadding(num, digit) {
      let zero = '';
      for (let i = 0; i < digit; i++) zero += '0';
      return (zero + num).slice(-digit);
    }
  };

  async changeValue(e) {
    const newUnitId = e.target.value;
    const newUnitName = e.target.options[e.target.selectedIndex].text;

    // Update activeUnit in state and storage
    this.setState({ activeUnit: [newUnitId, newUnitName] });
    this.setStorage('activeUnit', [newUnitId, newUnitName]);

    // Dispatch Redux action
    this.props.setObject({
      id: 'activeUnit',
      payload: [newUnitId, newUnitName],
    });

    // CRITICAL: Fetch full unit data before redirect
    await this.getUnit(newUnitId);

    // Redirect to refresh the page with new unit data
    const redirect = ['forms', 'setup', 'events'];
    redirect.forEach((r) => {
      if (window.location.href.indexOf(r) !== -1)
        window.location.href = window.location.pathname;
    });
  }

  checkURLdrop(arr) {
    let any = true;
    arr.forEach((e) => {
      if (window.location.href.indexOf(e) !== -1) any = false;
    });
    return any;
  }

  render() {
    // console.log('redux state',this.props)
    // console.log('::: listUnits',listUnits)
    // eslint-disable-next-line
    const { children, ...attributes } = this.props;
    activeUnit = JSON.parse(sessionStorage.getItem('activeUnit'));
    listUnits = JSON.parse(sessionStorage.getItem('listUnits'));
    const user = JSON.parse(sessionStorage.getItem('user'));

    return (
      <React.Fragment>
        {/* <Store/> */}
        <AppSidebarToggler className="d-lg-none" display="md" mobile />
        <AppNavbarBrand
          full={{ src: logo, width: 120, height: 27, alt: 'Keebus Logo' }}
          minimized={{ src: sygnet, width: 30, height: 30, alt: 'Keebus Logo' }}
        />
        <AppSidebarToggler className="d-md-down-none" display="lg" />

        {activeUnit && listUnits && (
          <Nav className="ml-auto compName" navbar>
            <h5 className="clock">
              <span style={{ color: '#BBC', fontSize: '.72em' }}>
                {this.state.date}
              </span>{' '}
              {this.state.time}
            </h5>
            {!user.production_line && (
              <a
                href="/forms"
                title={
                  this.checkURLdrop(['forms'])
                    ? 'current unit live'
                    : 'force reload'
                }
              >
                <InputGroupText style={{ marginRight: '4px' }}>
                  <i className="fa fa-microchip"></i>
                </InputGroupText>
              </a>
            )}
            {this.checkURLdrop(notShow) &&
              !window.location.href.includes('/stops') && (
                <Dropdown size="sm">
                  <Input
                    type="select"
                    name="units"
                    className="selUnitsHead"
                    disabled={user.role > 2 ? true : false}
                    onChange={(e) => this.changeValue(e)}
                    value={activeUnit[0] || 0}
                  >
                    {listUnits.map((unit, i) => (
                      <option key={i} value={unit[0]}>
                        {unit[1]}
                      </option>
                    ))}
                  </Input>
                </Dropdown>
              )}
            {/* <h5 id="unitHeader" className="titleUnit">
                    { unitStorage.idUnit!==undefined && window.location.href.indexOf('dashboard')==-1 ? unitStorage.idUnit : ''}</h5> */}
            {/* <h4 className="titleUnit">{ window.location.href.indexOf('forms')!==-1 ? unit.idUnit : '' }</h4> */}
            {/* <h4 className="titleUnit"> </h4>  */}
            <h6 className="titleCompany">
              <b>{user?.companyName}</b>
            </h6>
          </Nav>
        )}

        {/* <AppAsideToggler className="d-md-down-none" />  */}
        {/* <AppAsideToggler className="d-lg-none" mobile />  */}
      </React.Fragment>
    );
  }
}

// DefaultHeader.propTypes = propTypes;
DefaultHeader.defaultProps = defaultProps;

const mapDispatchToProps = (dispatch) => ({
  setObject: (p) => dispatch(setObject(p)),
});
//const mapStateToProps = state => ({...state});

export default connect(null, mapDispatchToProps)(DefaultHeader);
//export default DefaultHeader;
