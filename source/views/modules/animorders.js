import React, { Component } from 'react';
// import AnimatedNumber from 'react-animated-number';

class AnimOrders extends Component {
    state = {
            smallValue: 0,
            bigValue: 1024,
            updates: 0,
            visibleButton: true,
            live:[]  
    } 
    
    componentDidMount() {
       // console.log(this.props)
        this.interval = setInterval(() => this.update(), 3000);
        this.interval = setInterval(() => this.mountUnmount(), 11000); //warning
        this.update();
    }
    componentDidUpdate(){
       // console.log('props',this.props);
    }
    update() {
        const {updates,visibleButton} = this.state;
        this.setState({
            updates: updates + 1,
            visibleButton: !visibleButton,
            live: this.props.live
        })
    }
    handleClick(filter) {
        this.props.onSelectFilter(filter);
    }
    mountUnmount() {
        const {updates} = this.state;
        this.setState({
            updates: updates + 1
        })
    }
    render() {
        return (
            <div className="row">
             <p>JSON: {JSON.stringify(live)}</p><br/>
                {this.state.live!=[] ?
                    live.map(obj => {
                    return (
                     <div className="alert-info col-md-6 col-4 blocks bgGrid">
                        {/* <span className="small">{obj.k}</span> */}
                        {/* <AnimatedNumber 
                        // onClick={() => this.handleClick(obj.k)}
                            style={{
                                //fontSize: 48,
                                fontWeight: 'bold'
                            }}
                            duration={1000}
                            frameStyle={perc => (perc === 100 ? {} : {opacity: 0.6})}
                            stepPrecision={0}
                            value={0}
                            /> */}
                            {/* <span className="small">{sets[obj.k].units}</span> */}
                    </div>
                    )
                 }) : null
              }
                {/* <FadeExample visibleButton={this.state.visibleButton} /> */}
            </div>
        )
    }
}

export default AnimOrders;