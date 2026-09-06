import React, { Component } from 'react';
import { Card, CardHeader } from 'reactstrap';
import AnimatedNumber from 'react-animated-number';
import axios from 'axios';
import Config from '../components/config';

//import { connect } from 'react-redux';
//import { getPayloadfromId } from '../../actions/';
//import { setObject, getPayloadfromId } from '../../actions/';
// const mapDispatchToProps = dispatch => ({
//   setObject: (p) => dispatch(setObject(p))
// })
//const mapStateToProps = state => ({...state})

const HOST = Config.serverURL;
const unitStorage = JSON.parse(sessionStorage.getItem('unit'));
//console.log('unitStorage',unitStorage.usage)
const numberWithCommas = (x) => x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");

class Inputs extends Component {
       state = { analog: [undefined,undefined,undefined,undefined,undefined], num_inputs: 2, digAlerts: [] }
       
       // dispActionSet = (obj) => this.props.setObject(obj);
        componentDidMount(){
            this.load();
            console.log('componentDidMount inputs')
        }
        
        // componentDidUpdate(prevProps, prevState,){
        //     console.log('componentDidUpdate inputs')
        // }

        load(){
            const digAlerts = [];
            this.props.digAlerts.forEach(item=>{
                //console.log(item.key)
                digAlerts[item.key] = item;
            })
            this.setState({analog: this.props.analog, digAlerts,
                // num_inputs: this.props.reducer.result[0].payload.usage === 'digital' ? 4 : 2 
                num_inputs: unitStorage.usage !== 'digital' ? 2 : 4 
            })
        }
        handleClick(filter) { 
            //console.log('filter',filter)
            this.props.onSelectFilter(filter)
        }
        handleState(key) { 
            //console.log(key,status)
            const digAlerts = this.state.digAlerts;
            digAlerts[key].enabled = !digAlerts[key].enabled;
            const data = {enabled: (String(digAlerts[key].enabled).toLowerCase()==='true' || parseInt(digAlerts[key].enabled)) ? 1 : 0};
            const obj = { collection:'alerts', select:{ idDevice: this.props.settings[0].idDevice, key }, data }; 
            axios.post(`${HOST}/updateRecord`, obj)
                .then(res => {
                   this.setState(digAlerts)
                   console.log('res.data',res.data);
                   this.props.handleStatus(true) 
                }).catch(error => console.log(error))
        }
            // dispActionGet = (id) => this.props.getObject(id);
            // dispActionSet = (obj) => this.props.setObject(obj);
        
        renderAngDigBocks() {
            const blocks = [];
            const sets = {};
            const {digAlerts} = this.state;
            //console.log('digAlerts',digAlerts)

            const analogParams = ['AI0','AI1','AI2','AI3','AI4','TP1','TP2','FS1','FS2']; 
            let settings = this.props.settings;
            if (settings) {
                settings = this.props.settings[0];
                for (let [key, value] of Object.entries(settings)) {
                    if (analogParams.indexOf(key)!==-1) sets[key] = value;
                }
            }
            let bin = this.props.digital.toString(2);
            bin = ('0'.repeat(this.state.num_inputs)).substr(bin.length) + bin;
            bin = bin.split('').reverse().join(''); //reverse bin string
            
            //console.log('this.props.digital',this.props.digital)
            
            for(let i=0;i<this.state.num_inputs;i++) {
                // console.log('AD analog ====== ',this.state.analog[i]);
                let enabled = 0;
             //   console.log('digAlerts',digAlerts[`DI${i+1}`])

                if (digAlerts[`DI${i+1}`] && digAlerts[`DI${i+1}`].enabled) enabled = 1;
                blocks[i] = (this.state.analog[i]!==undefined) ?
                    <div className="row justify-content-end">
                        <div className="col-1"></div>  
                        <div className='col-xs-6 col-8 alert-info analog'>
                            {/* {this.state.analog[i].k} */}
                            <AnimatedNumber onClick={() => this.handleClick(this.state.analog[i].k)}
                                duration={1200}
                                frameStyle={perc => (perc === 100 ? {} : {opacity: 0.6})}
                                stepPrecision={0}
                                value={this.state.analog[i].v / sets[this.state.analog[i].k].scale}
                                formatValue={n => `${numberWithCommas(n)}`}
                            />
                            <span className="micro">{ this.state.analog[i] ? sets[this.state.analog[i].k].units : ''}</span>   
                            <div className="subtitle">{ this.state.analog[i]&& 
                                sets[this.state.analog[i].k].title!==undefined ? sets[this.state.analog[i].k].title : `analog input ${i+1}`}</div>
                        </div> 
                        <div className="hidden-xs-down col-2"></div>
                    </div>
                    :
                    <div>      
                    <div className="row justify-content-end paddingtop10">
                        <div className="col-xs-6 col-4">
                        {/* {JSON.stringify(digAlerts['DI1'].comment)} */}
                            <div className={`digitaled ${bin.substr(i,1)==='1' ? 'on' : ''}`}></div>
                        </div>
                        <div className={`col-xs-6 col-5 text ${bin.substr(i,1)==='1' ? 'on' : ''} clickable`} onClick={() => this.handleClick(`DI${i+1}`)}>
                            <h4>{bin.substr(i,1)==='1' ? <div><span className='full-text'>ACTIVE</span>
                                <span className="short-text">ACT.</span></div> : 'off'}</h4>
                        </div> 
                      
                        {digAlerts[`DI${i+1}`] !== undefined ? 
                                <div className="col-3 clickable" onClick={() => this.handleState(`DI${i+1}`)}>
                                    
                                    <div style={{position: 'relative'}} 
                                title="Enabling alert" className={`led ${(parseInt(enabled)===1 || String(enabled).toLowerCase()==='true') ? 'connected' : ''}`}></div></div> 
                        :  <div className="col-3"></div> }
                     
                        </div>
                        <div style={{textAlign:'center'}}>
                              <span className="small">
                              { digAlerts[`DI${i+1}`] !== undefined ? digAlerts[`DI${i+1}`].comment : `Digital alert ${i+1}`} 
                            </span>
                        </div>
                    </div>
            }
            return blocks
        }

        render() {

                const renBlocks = this.renderAngDigBocks();

                return (
                <Card>
                    <CardHeader className="strech">
                        <strong>Inputs</strong> <small> analog/digital</small>
                    </CardHeader>
                    <div className="angdigital">
                    {/* <pre>{ JSON.stringify(this.props.reducer.result) } </pre> */}
                        <div className="row">
                                <div key='0' className="col-xs-12 col-6"> 
                                    { renBlocks[0] }
                                   
                                </div>
                                <div key='1' className="col-xs-12 col-6">
                                    { renBlocks[1] }
                                </div>  
                        </div>
                        {this.state.num_inputs > 2 ? 
                        <div className="row paddingtop20">
                                <div key='2' className="col-xs-12 col-6 topline">
                                    { renBlocks[2] }
                                </div> 
                                <div key='3' className="col-xs-12 col-6 topline">
                                    { renBlocks[3] }
                                </div>  
                        </div>
                        : null }
                        {/* {this.state.num_inputs == 6 ? 
                        <div className="row paddingtop20">
                                <div key='4' className="col-xs-12 col-6 topline">
                                    { this.renderAngDigBocks()[4] }
                                </div> 
                                <div key='5' className="col-xs-12 col-6 topline">
                                    { this.renderAngDigBocks()[5] }
                                </div>  
                        </div>
                        : null } */}
                    </div>
                </Card>  
                )
        } 
}

//export default connect(mapStateToProps, mapDispatchToProps)(Inputs);
//export default connect(mapStateToProps, null)(Inputs); //only reading from reducer
export default Inputs;