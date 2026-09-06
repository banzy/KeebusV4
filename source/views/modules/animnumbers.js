import React, { Component } from 'react';
import AnimatedNumber from 'react-animated-number';

let colorSel = '#aff7f4';

class AnimNumbers extends Component {
   state = {
            smallValue: 0,
            bigValue: 1024, 
            updates: 0,
            visibleButton: true,
            live:null
    }   
   componentDidMount() {
       // console.log(this.props)
      //  this.timer = setInterval(() => this.update(), 3000);
     //   this.interval = setInterval(() => this.mountUnmount(), 11000); //warning 
       this.update();
    }
    componentDidUpdate(prevProps){
        //console.log(prevProps.live,this.props.live )
       if (prevProps.live!==this.props.live) this.update();
    }
    update() {
        const {updates,visibleButton} = this.state;
        //let {live} = this.props;
    // console.log('settings',settings);
        this.setState({
        //   smallValue: getRandomInt(parseInt(this.props.initial), 100),
        //    bigValue: getRandomInt(0, 100),
            updates: updates + 1,
            visibleButton: !visibleButton,
            live: this.props.live
        })
    }
    handleClick(filter) {
        if (this.props.forcedStyle===undefined) this.props.onSelectFilter(filter);
    }
    // mountUnmount() {
    //    const {updates} = this.state;
    //    this.setState({ updates: updates + 1 })
    // }
    // componentWillUnmount() {
    //     clearInterval(this.timer)
    // }
    render() {
        const sets = this.props.settings[0];
       // console.log(this.props)
        return (
            <div className="row paddingRight20">
                { this.state.live && this.state.live.map((obj,i) => {
                    let color;
                    const scale = parseInt(sets[obj.k].scale);  
                    //console.log(this.state.live)
                    if (this.props.forcedStyle===undefined) {
                        if (obj.k.toUpperCase()===this.props.activeKey) color = colorSel;
                        if (obj.k.toUpperCase()==="PW0" && obj.v < 0)  color = 'rgb(200, 0, 0)';
                    }else{
                        if (obj.k.toUpperCase()==="VL0" && obj.v/scale > 210) color = 'rgb(122, 253, 0)'; 
                        if (obj.k.toUpperCase()==="IL0" && obj.v/scale > 0.1) color = 'rgb(122, 253, 0)';
                        if (obj.k.toUpperCase()==="PW0" && obj.v/scale > 0.1) color = 'rgb(122, 253, 0)';
                        if (obj.k.toUpperCase()==="PA0" && obj.v/scale > 0.1) color = 'rgb(122, 253, 0)';
                        if (obj.k.toUpperCase()==="PR0" && obj.v !== 0) color = 'rgb(122, 253, 0)';
                        if (obj.k.toUpperCase()==="PF0" && obj.v/scale > 0.5 && obj.v/scale !== 1) color = 'rgb(122, 253, 0)';
                    }  
                    
                    return (
                        <div title={sets[obj.k].units} className={`${!this.props.forcedStyle ? 'alert-info electrical col-4 col-sm-4 blocks' 
                        : this.props.forcedStyle} ${this.props.wrong && (obj.k.toUpperCase()==="PW0" || obj.k.toUpperCase()==="PF0") ? 'wrong' : ''}`} key={i}>
                            <AnimatedNumber onClick={() => this.handleClick(obj.k)}
                                style={{ color }}
                                duration={1000}
                                frameStyle={perc => (perc === 100 ? {} : {opacity: 0.7})}
                                stepPrecision={0}
                                value={obj.v}
                                formatValue={n => n/scale}
                            />
                            <span className={`small ${(this.props.showUnits) ? '': 'smallunits'}`} style={{color}}>{sets[obj.k].units}</span> 
                            </div>
                    )
                 })
              }
                {/* <FadeExample visibleButton={this.state.visibleButton} /> */}
            </div>
        )
    }
}

export default AnimNumbers;