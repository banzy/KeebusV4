import React, { Component } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import Config from '../../components/config';
import { Button, Card, CardBody, CardGroup, Col, Container, Form, Input, InputGroup, InputGroupAddon, InputGroupText, Row } from 'reactstrap';
//sessionStorage.clear();
sessionStorage.removeItem('dctk');


// function gup( name, url ) {
//   if (!url) url = window.document.URL.toString();
//   name = name.replace(/[\[]/,"\\\[").replace(/[\]]/,"\\\]");
//   var regexS = "[\\?&]"+name+"=([^&#]*)";
//   var regex = new RegExp( regexS );
//   var results = regex.exec( url );
//   return results == null ? null : results[1];
// }
// console.log('gup',gup('action'))


class Login extends Component {

  login(){
      const name = document.getElementById('name').value;  
      const password = document.getElementById('password').value;     
      const obj = {name,password};
      axios.post(`${Config.API_URL}/login`, obj)
        .then(res => {
            //console.log(res.data)
            if (res.data!==false) {
                sessionStorage.setItem('dctk',JSON.stringify(res.data));

                switch(parseInt(res.data.role)) {
                  case 2:
                    window.location.replace("/ord_materials")
                    break;
                  case 3:
                    window.location.replace("/ord_premix")
                    break;
                  case 4:
                      window.location.replace("/ord_products")
                      break;
                  default:
                    window.location.replace("/")
                }
            } else {
                document.getElementById('name').value = '';
                document.getElementById('password').value = '';
            }
            console.log(JSON.parse(sessionStorage.getItem('dctk')))
        }) 
        .catch(error=> {
          console.log(error)
      })
  }

  extension(){
    const dctk = JSON.parse(sessionStorage.getItem('dctk'));
    const axiosConfig = {
      headers: {
          'Content-Type': 'application/json',
          "Access-Control-Allow-Origin": "*",
          "Authorization": dctk.token
      }
    }
    axios.post(`${Config.API_URL}/authextender`,null, axiosConfig)
    .then((res) => {
      sessionStorage.setItem('dctk',JSON.stringify(res.data));
      console.log("RESPONSE RECEIVED: ", res.data);
    })
    .catch((err) => {
      console.log("AXIOS ERROR: ", err);
    })
}

  testAuth(){
      const dctk = JSON.parse(sessionStorage.getItem('dctk'));
      const axiosConfig = {
        headers: {
            'Content-Type': 'application/json',
            "Access-Control-Allow-Origin": "*",
            "Authorization": dctk.token
        }
      }
      axios.post(`${Config.API_URL}/auth`,null, axiosConfig)
      .then((res) => {
        console.log("RESPONSE RECEIVED: ", res.data);
        //window.location.href = "/";
      })
      .catch((err) => {
        console.log("AXIOS ERROR: ", err);
      })
  }

  render() {
    return (
      <div className="app flex-row align-items-center login">
        <Container onDoubleClick={()=>this.login()}>
          
          <Row className="justify-content-center">
            <Col md="8">
              <CardGroup >
                <Card className="p-4" style={{borderRadius:'6px'}}>
                  <CardBody>
                    <Form>
                      <div className="center"><img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGMAAAAhCAIAAAE1zrIzAAAAGXRFWHRTb2Z0d2FyZQBBZG9iZSBJbWFnZVJlYWR5ccllPAAAAyRpVFh0WE1MOmNvbS5hZG9iZS54bXAAAAAAADw/eHBhY2tldCBiZWdpbj0i77u/IiBpZD0iVzVNME1wQ2VoaUh6cmVTek5UY3prYzlkIj8+IDx4OnhtcG1ldGEgeG1sbnM6eD0iYWRvYmU6bnM6bWV0YS8iIHg6eG1wdGs9IkFkb2JlIFhNUCBDb3JlIDUuMy1jMDExIDY2LjE0NTY2MSwgMjAxMi8wMi8wNi0xNDo1NjoyNyAgICAgICAgIj4gPHJkZjpSREYgeG1sbnM6cmRmPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5LzAyLzIyLXJkZi1zeW50YXgtbnMjIj4gPHJkZjpEZXNjcmlwdGlvbiByZGY6YWJvdXQ9IiIgeG1sbnM6eG1wPSJodHRwOi8vbnMuYWRvYmUuY29tL3hhcC8xLjAvIiB4bWxuczp4bXBNTT0iaHR0cDovL25zLmFkb2JlLmNvbS94YXAvMS4wL21tLyIgeG1sbnM6c3RSZWY9Imh0dHA6Ly9ucy5hZG9iZS5jb20veGFwLzEuMC9zVHlwZS9SZXNvdXJjZVJlZiMiIHhtcDpDcmVhdG9yVG9vbD0iQWRvYmUgUGhvdG9zaG9wIENTNiAoTWFjaW50b3NoKSIgeG1wTU06SW5zdGFuY2VJRD0ieG1wLmlpZDpGMjgwNEI5Njk5QzYxMUU5ODk0N0U1MUI5RjdBQzVFMSIgeG1wTU06RG9jdW1lbnRJRD0ieG1wLmRpZDpGMjgwNEI5Nzk5QzYxMUU5ODk0N0U1MUI5RjdBQzVFMSI+IDx4bXBNTTpEZXJpdmVkRnJvbSBzdFJlZjppbnN0YW5jZUlEPSJ4bXAuaWlkOjMzNTAwNEQ3OTlDNTExRTk4OTQ3RTUxQjlGN0FDNUUxIiBzdFJlZjpkb2N1bWVudElEPSJ4bXAuZGlkOjMzNTAwNEQ4OTlDNTExRTk4OTQ3RTUxQjlGN0FDNUUxIi8+IDwvcmRmOkRlc2NyaXB0aW9uPiA8L3JkZjpSREY+IDwveDp4bXBtZXRhPiA8P3hwYWNrZXQgZW5kPSJyIj8+vWLpdwAAD9VJREFUeNpi/P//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" 
                        width="99" height="33" alt="Ductal" className="navbar-brand-full"/></div>
                      <h3>Login</h3>
                      {/* <p className="text-muted">Sign In to your account</p> */}
                      <InputGroup className="mb-3">
                        <InputGroupAddon addonType="prepend">
                          <InputGroupText>
                            <i className="icon-user"></i>
                          </InputGroupText>
                        </InputGroupAddon>
                        <Input type="text" id="name" placeholder="Username" onKeyPress={event => { if (event.key === 'Enter') { this.login() }}} autoComplete="username" />
                      </InputGroup>
                      <InputGroup className="mb-4">
                        <InputGroupAddon addonType="prepend">
                          <InputGroupText>
                            <i className="icon-lock"></i>
                          </InputGroupText>
                        </InputGroupAddon>
                        <Input type="password" placeholder="Password" id="password" onKeyPress={event => { if (event.key === 'Enter') { this.login() }}} autoComplete="current-password" />
                      </InputGroup>
                      <Row>
                        <Col xs="6">
                          <Button color="danger" active id="log" onKeyDown={this._handleKeyDown} onClick={()=>this.login()} className="px-4">Login</Button>
                        </Col>
                        {/* <Col xs="6" className="text-right">
                          <Button color="link" className="px-0">Forgot password?</Button>
                        </Col> */}
                      </Row>
                    </Form>
                  </CardBody>
                </Card>
                <Card className="text-white py-5 d-md-down-none signup" style={{ width: '44%', borderRadius:'6px' }}>
                  <CardBody className="text-center">
                    <div>
                      <h3>Sign up / S'inscrire</h3>
                      {/* <p>Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod tempor incididunt ut
                        labore et dolore magna aliqua.</p> */}
                      {/* <Button color="primary" onClick={()=>this.extension()} className="mt-3">extension</Button>
                      <Button color="primary" onClick={()=>this.testAuth()} className="mt-3">test auth</Button> */}
                      <Link to="/register">
                        <Button color="danger" className="mt-3" active tabIndex={-1}>Register</Button>
                      </Link>
                    </div>
                  </CardBody>
                </Card> 
              </CardGroup>
            </Col>
          </Row>
        </Container>
      </div>
    )
  }
}

export default Login