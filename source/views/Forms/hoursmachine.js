import React, { Component } from 'react';
import { Input, Button, Row, Col, Card, CardHeader } from 'reactstrap';
import AnimatedNumber from 'react-animated-number';
import axios from 'axios';
import tools from '../modules/tools';
import { toast } from 'react-toastify';
import Config from '../components/config'; 
import Loading from '../modules/Loading';
const HOST = Config.serverURL;

const numberWithCommas = (x) => x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")

class HoursMachine extends Component {

    state = { reseAt: null, isAsking: false, editPartial: false, total: 0, partial: 0, sending: false, CP1alert: 5000, originalCT1: 5000 }

    componentDidMount(){
        if (this.props.idUnit) {
            this.mainMechanism();
        }
    }

    componentDidUpdate(prevProps) {
        if (this.props.idUnit && this.props.idUnit !== prevProps.idUnit) {
            this.mainMechanism();
        }
    }

    componentWillUnmount() {
        // fix Warning: Can't perform a React state update on an unmounted component
        this.setState = (state,callback) => { return }
    }

    async mainMechanism(){
       // console.log('mainMechanism',this.props);
        if (!this.props.idUnit) return;
        const countersAlerts = (await this.getCountersAlerts(this.props.idUnit))[0] || {alerts:[], reads:[]};
      //  console.log('countersAlerts',countersAlerts);
        const CP1alert = countersAlerts.alerts.find(a => a.key==='CP1') || {};
        const counters = [];    
        countersAlerts.reads.forEach(c => { if (c.k==='CT1' || c.k==='CP1') return counters[c.k] = c.v } );
        this.setState({CP1alert: CP1alert.limit, partial: counters.CP1, total: counters.CT1, originalCT1: CP1alert.limit })
    }


    async getCountersAlerts(id=this.props.idUnit){ 
        if (!id) return [];
        let collection = 'kvalues_' + id.substring(2,5);
        const obj = {
            collection,
            query: { idDevice: id, reads:{ $elemMatch: {'k': 'CP1'}} }, 
            projection: {_id:0},
            sort: -1
        }
        return await axios.post(`${Config.IS_LOCAL_HOST ? HOST : ''}/aggMainAlerts`, obj).then(res => {return res.data}).catch(err=> {return err})
    }

    async resetPartial(){
        //console.log(0)
        this.setState({sending: true})

        const particleResp = await tools.interactWithParticle(this.props.id,'config','CP1_0');
           
        if (particleResp) { 
           toast.success(<div><span className="titletoast"> </span> Reset succesful.</div>); 
         }else{ 
           toast.error(<div><span className="titletoast"> Error </span> the rest has failed!</div>);
         }
         this.setState({ isAsking: false, partial: particleResp ? 0 : this.state.partial, sending: false });
         this.mainMechanism()
    }

    handleClick() {
        this.setState({ isAsking: true });
        setTimeout(() => {
            this.setState({ isAsking: false })
        }, 3e4)
    }

    changePartial(){
        this.setState({editPartial:true}, ()=>{
            document.getElementById('CP1alert').onkeydown = e => {
                if(e.keyCode === 13)  this.setPartial(1)
            }
        })
    }

    async setPartial(e){
        if (e===0) {
            this.setState({CP1alert: this.state.originalCT1, editPartial:false }) 
        }else{ 
            this.setState({sending: true})
            const data = { 
                idDevice : this.props.idUnit,
                key : "CP1",
                comment : "Hours machine alarm",
                enabled : 1,
                time : [{
                        from : 0,
                        to : 1440,
                        daysWeek : "1111111"
                    }],
                ways : "101",
                company : this.props.idUnit.substr(2, 3),
                limit: this.state.CP1alert
            }

            const particleResp = await tools.interactWithParticle(this.props.id,'config',`CL1_${this.state.CP1alert}`);
            const newValue = this.state.CP1alert < Config.minMachineHours ? Config.minMachineHours : this.state.CP1alert;

            if (particleResp) { 
                const objUpsert = { collection: 'alerts', query:{ 'idDevice': this.props.idUnit, 'key': 'CP1'}, data };
                await axios.post(`${HOST}/upsertRecord`, objUpsert).then(res => { return res.data }).catch(error => { return error.response }) 
                this.setState({originalCT1: this.state.CP1alert, editPartial:false, CP1alert: newValue, sending: false });
                await tools.interactWithParticle(this.props.id,'config','SCT_');

            }else{ 
                toast.error(<div><span className="titletoast"> Error </span> sending the command!</div>);
                this.setState({editPartial:false, CP1alert: this.state.originalCT1, sending: false })
            } 
            this.mainMechanism();
        }
    }

    handleChange(e) {
        const newState = {};
        const value = isNaN(e.target.value) || e.target.value==='' ? 0 : e.target.value;
        newState[e.target.name] = parseInt(value);
        //console.log(newState)
        this.setState(newState)
    }

    render() {
       // const live = this.props.live || {};
        const {total, partial} = this.state;

        return (
           <div className="chart-wrapper">
            {this.props.idUnit ?
               
                <Card>
                    <CardHeader className="strech">
                        <strong>Machine </strong> <small>working hours</small>

                    </CardHeader>
                      <Row>
                    
                        <Col className='alert-info counter nocursor' style={{paddingRight:'20px', color: '#d0ff00'}}>
                            <div style={{textAlign:'left', paddingLeft: '1.6em', fontWeight: 'normal'}}>Total</div>
                          
                            <AnimatedNumber 
                                style={{ fontWeight: 'normal', fontFamily: 'lcd', fontSize: '1.7em'}}
                                duration={1000}
                              //  frameStyle={perc => (perc === 100 ? {} : {opacity: 0.6})}
                                stepPrecision={0}
                                value={total}
                                formatValue={n => `${numberWithCommas(n)}`}
                             />
                              <span className="small"> hr</span> 
                        </Col>
                        <Col className='alert-info counter noborder nocursor' style={{paddingRight:'36px', color: '#d0ff00'}}>
                            
                        {this.state.isAsking ?
                             <div> 
                              <p style={{color: 'white'}}>RESET partial counter?</p>    
                              <Button onClick={()=>this.resetPartial()} style={{margin: '0 8px'}} color="primary" className="btn"><i className={`${this.state.sending ? 'spinner-border spinner-border-sm' : 'fa fa-check'}`} aria-hidden="true"></i></Button> 
                              <Button onClick={()=>this.setState({isAsking:false})} style={{margin: '0'}} color="info" className="btn"><i className="fa fa-times" aria-hidden="true"></i></Button>  
                            </div>
                         :  
                          <Row>  
                                <Col>
                                    <div style={{textAlign:'left',paddingLeft: '.5em',fontWeight: 'normal', float: 'left'}}>Partial</div>
                                    <br/>
                                  {!this.state.editPartial ?
                                    <p onClick={()=>this.changePartial()} className='changeLimit' style={{textAlign:'left',color:'#848e53'}}><span className='micro'><i className="fa fa-bell" aria-hidden="true"></i>
                                        </span> {numberWithCommas(this.state.CP1alert || 0)}<span style={{fontSize:'9px'}}>hr</span></p> 
                                    :
                                   <div>
                                     <Input type="number" id="CP1alert" name="CP1alert" value={String(this.state.CP1alert)} onChange={(e)=>this.handleChange(e)} required />
                                     <Button onClick={(e)=>this.setPartial(1)} style={{margin: '0 8px'}} color="primary" className="btn" >
                                            <i className={`${this.state.sending ? 'spinner-border spinner-border-sm' : 'fa fa-check'}`} aria-hidden="true"></i></Button> 
                                     <Button onClick={(e)=>this.setPartial(0)} style={{margin: '0'}} color="info" className="btn"><i className="fa fa-times" aria-hidden="true"></i></Button> 
                                   </div> 
                                }       

                                </Col>
                                <Col>
                                { partial > 0 ? <div onClick={()=>this.handleClick()} className="resethours" style={{textAlign:'right'}}>reset</div> : <div className="reseth disabled" style={{textAlign:'right'}}>reset</div>}
                                    <AnimatedNumber 
                                        style={{ fontWeight: 'bold'}}
                                        duration={1000}
                                    // frameStyle={perc => (perc === 0 ? {} : {opacity: 0.6})}
                                        stepPrecision={0}
                                        value={partial}
                                        formatValue={n => `${numberWithCommas(n)}`}
                                        /> 
                                    <span className="small"> hr</span> 
                                </Col>
                            </Row>
                        }  
                        </Col>
                    </Row>
                </Card> : <Loading/> } 
            </div>
        ) 
    }  
}

export default HoursMachine;