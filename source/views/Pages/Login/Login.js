import React, { Component } from 'react';
import {
  Card,
  CardBody,
  CardGroup,
  Col,
  Container,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupText,
  Row,
} from 'reactstrap';
import axios from 'axios';
import Config from '../../../views/components/config';
import RedLinesOverlay from './RedLinesOverlay';
['listUnits', 'settings', 'electronsExist', 'cacheUnits'].forEach((r) =>
  sessionStorage.removeItem(r)
);

// sessionStorage.setItem('user','')
// sessionStorage.setItem('unit', '');
// sessionStorage.setItem('activeUnit', '');

function browserSize() {
  const w = window,
    d = document,
    e = d.documentElement,
    g = d.getElementsByTagName('body')[0],
    x = w.innerWidth || e.clientWidth || g.clientWidth,
    y = w.innerHeight || e.clientHeight || g.clientHeight;
  return { x: x, y: y };
}

//console.log(browserSize().x)

class Login extends Component {
  state = {
    session: false,
    username: '',
    password: '',
    clicked: false,
    status: '',
    validData: null,
  };

  handleCloseSession = () => {
    try {
      // Clear all storage
      localStorage.clear();
      sessionStorage.clear();

      // Clear any auth headers
      if (axios.defaults.headers.common['Authorization']) {
        delete axios.defaults.headers.common['Authorization'];
      }

      // Redirect to login
      window.location.href = '/login';
    } catch (error) {
      console.error('Error closing session:', error);
    }
  };

  componentDidMount() {
    const user = JSON.parse(sessionStorage.getItem('user'));
    const token = user ? user.token : null;

    const config = {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    };

    axios
      .get(`${Config.serverURL}/valid`, config)
      .then((response) => {
        console.log('Valid endpoint response:', response.data);
        this.setState({ validData: response.data });
      })
      .catch((error) => {
        console.error('Error fetching valid data:', error);
      });
  }

  async handleClick() {
    this.setState({ clicked: true });

    //console.log('Config',Config)

    const obj = { name: this.state.username, password: this.state.password };
    const log = await axios
      .post(`${Config.serverURL}/log/`, obj)
      .then((res) => res.data)
      .catch((err) => {
        return err;
      });

    if (log.token) {
      log.filter = 'PW0';

      const obj = {
        collection: 'units',
        query: { company: log.company, model: 'electron', enabled: true },
        //projection: {_id:0, ICCID: 1, country: 1, idDevice: 1, idUnit: 1, IMEI: 1 },
        projection: { _id: 0, comm: 0 },
        sort: { idDevice: 1 },
        cacheID: log._id,
      };
      const axiosConfig = {
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
          Authorization: log.token,
        },
      };
      let redirect_to = '/dashboard';
      if (log.company === '010' && log.role.toString() === '3') {
        // redirect_to = '/stops';
        log.production_line = true;
        log.line = this.state.username.split('_')[1];
      }
      if (log.company === '010' && log.role.toString() === '0') {
        log.line = 'B21';
      }
      sessionStorage.setItem(
        'user',
        JSON.stringify({ ...log, user: this.state.username })
      );
      const electrons = await axios
        .post(`${Config.serverURL}/recordsAuth`, obj, axiosConfig)
        .then((res) => {
          sessionStorage.setItem('user', JSON.stringify(log));
          sessionStorage.setItem('unit', '');
          sessionStorage.setItem('activeUnit', '');
          return res.data;
        })
        .catch((err) => {
          return err;
        }); //redis set on server

      if (electrons[0]) sessionStorage.setItem('electronsExist', true);
      const defUnit = await this.getDefaultUnit(log.company);
      this.setStorage(defUnit, log.companyName, () => {
        this.props.history.push({
          pathname: redirect_to,
          state: [{ user: log }],
        });
        window.location.href = redirect_to;
      });
    } else {
      this.setState({ username: '', password: '', clicked: false });
    }
  }

  setStorage(unit, companyName, cb) {
    sessionStorage.setItem('unit', JSON.stringify(unit));
    sessionStorage.setItem(
      'activeUnit',
      JSON.stringify([unit.idDevice, unit.idUnit, companyName])
    );
    cb();
  }

  async getDefaultUnit(company) {
    const obj = {
      collection: 'units',
      query: { company, enabled: true },
      projection: { _id: 0 },
      limit: 1,
      sort: { idDevice: 1 },
    };
    return await axios
      .post(`${Config.serverURL}/getrecords`, obj)
      .then((res) => res.data[0])
      .catch((error) => {
        console.log(error);
        return [];
      });
  }

  extension(testonly = false) {
    const sess = JSON.parse(sessionStorage.getItem('user'));
    const axiosConfig = {
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        Authorization: sess.token,
      },
    };
    axios
      .post(`${Config.serverURL}/authextender`, null, axiosConfig)
      .then((res) => {
        if (!testonly) sessionStorage.setItem('user', JSON.stringify(res.data));
        console.log('RESPONSE RECEIVED: ', res.data);
      })
      .catch((err) => {
        console.log('AXIOS ERROR: ', err);
      });
  }

  handleChange = (e) => {
    const { name, value } = e.target;
    this.setState({ [name]: value });
  };
  render() {
    return (
      <div
        className="app flex-row align-items-center"
        id={browserSize().x > 720 ? 'login' : ''}
        style={{ position: 'relative' }}
      >
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            zIndex: 0,
            pointerEvents: 'none',
          }}
        >
          <RedLinesOverlay />
        </div>
        <Container style={{ position: 'relative', zIndex: 5 }}>
          <Row className="justify-content-center">
            <Col md="8">
              <CardGroup>
                <Card className="p-4 logo" style={{ position: 'relative' }}>
                  <CardBody>
                    <div
                      style={{
                        position: 'absolute',
                        top: '20px',
                        right: '20px',
                        fontSize: '0.75rem',
                        color: '#666',
                        fontWeight: '500',
                      }}
                    >
                      v4.0
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                      }}
                    >
                      <br />
                      <br />
                      {/* <h4>Login </h4> */}

                      <div style={{ color: 'black' }}> </div>
                      {/* <p className="text-muted">Sign In to your account</p> */}
                      <InputGroup className="mb-3">
                        <InputGroupAddon addonType="prepend">
                          <InputGroupText>
                            <i className="icon-user"></i>
                          </InputGroupText>
                        </InputGroupAddon>
                        <Input
                          type="text"
                          id="username"
                          name="username"
                          placeholder="Username"
                          autoComplete="username"
                          onKeyPress={(event) => {
                            if (event.key === 'Enter') {
                              this.handleClick(0);
                            }
                          }}
                          onChange={this.handleChange}
                          value={this.state.username}
                        />
                      </InputGroup>
                      <InputGroup className="mb-4">
                        <InputGroupAddon addonType="prepend">
                          <InputGroupText>
                            <i className="icon-lock"></i>
                          </InputGroupText>
                        </InputGroupAddon>
                        <Input
                          type="password"
                          id="password"
                          name="password"
                          placeholder="Password"
                          onKeyPress={(event) => {
                            if (event.key === 'Enter') {
                              this.handleClick(0);
                            }
                          }}
                          onChange={this.handleChange}
                          value={this.state.password}
                        />
                      </InputGroup>
                      <Row>
                        <Col xs="6">
                          {/* {!this.state.clicked ? */}
                          {/* // <Button onClick={() => this.handleClick(0)} color="primary" className="px-4">Login</Button>  */}

                          <button
                            onClick={() => this.handleClick(0)}
                            className="pushable"
                          >
                            <span className="shadow"></span>
                            <span className="edge"></span>
                            <span className="front">Login</span>
                          </button>

                          {/* :  */}
                          {/* // <Button style={{minWidth: '90px'}} color="primary" disabled className="px-4">
                            //   <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                            // </Button>  */}

                          {/* } */}
                        </Col>
                        <Col xs="6" className="text-right"></Col>
                      </Row>

                      <Row>
                        <Col
                          xs="12"
                          style={{
                            textAlign: 'center',
                            paddingTop: '52px',
                            marginBottom: '0',
                          }}
                        >
                          <span
                            style={{ cursor: 'pointer', color: 'red' }}
                            onClick={this.handleCloseSession}
                          >
                            Close session
                          </span>
                        </Col>
                      </Row>
                    </form>
                  </CardBody>
                </Card>
                <Card
                  className="text-white py-5 d-md-down-none signup"
                  style={{ width: '44%' }}
                >
                  <CardBody className="text-center">
                    <div>
                      <h2>IoT ready</h2>
                      <p>
                        Dashboard, alerts, historical data, APIs and device's
                        location.
                      </p>

                      <br />
                      {/* <a
                        href="https://www.keebus.com"
                        rel="noopener noreferrer"
                        target="_blank"
                        title="keebus.com"
                        style={{ color: '#ffd909' }}
                      >
                        more info
                      </a> */}
                      {!this.state.validData?.expired &&
                        this.state.validData?.timeToExpire > 0 &&
                        this.state.validData?.company === '010' && (
                          <button
                            onClick={() => this.props.history.push('/stops')}
                            className="pushablestops"
                          >
                            <span className="shadow"></span>
                            <span className="edge"></span>
                            <span className="front">STOPS</span>
                          </button>
                        )}
                    </div>
                  </CardBody>
                </Card>
              </CardGroup>
            </Col>
          </Row>
        </Container>
      </div>
    );
  }
}

export default Login;
