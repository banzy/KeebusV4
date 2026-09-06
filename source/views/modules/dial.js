import React, { Component } from "react";
import pt from "prop-types";

class Dial extends Component {
  constructor(...args) {
    super();
    this.state = { textValue: 10 }
    let _temp;
    
    return (
      (_temp = super(...args)),
      (this.handleChange = e => {
        let value = unUnits(e.target.value); // strip any formatting from the value and convert it to a number
        console.log(value)
      }),
      (this.handleKeyDown = e => {
        let key = e.key; 
        let newValue = unUnits(this.props.value);

        if (key === "ArrowUp") this.triggerUpdate(newValue + 1);
        else if (key === "ArrowDown") this.triggerUpdate(newValue - 1);
      }),
      _temp
    )
  }

  componentDidMount() {
    // this.updateCanvas();
     this.last = 0;
     //console.log('this.props DIAL ',this.props.enabled);
  }
  
  componentDidUpdate() {
     //console.log('upd last ',this.last);
     this.updateCanvas()
  }

  triggerUpdate(newValue) {
    //common hook for all sources of change to send new values to
    if (newValue >= this.props.min && newValue <= this.props.settings.max) this.props.onChange(newValue);
  }

  updateCanvas() {
    //var last = this.props.last;
    // get a reference to the canvas context
    let canvas = this.refs.canvas.getContext("2d");
    // calculate values we'll need later
    const lineWidth = this.props.width * this.props.thickness / 10;
    const centerxy = this.props.width / 2;
    const radius = this.props.width / 2 - lineWidth / 2;
    const anticlockwise = this.props.rotation !== "clockwise";

    // calculate arc angles
    const offset = this.props.angleOffset;
    const arc = this.props.angleArc;
 
    //var scale = this.props.max - this.props.min; //max value normalized to be starting-value agnostic
    const startAngle = radians(offset);
    const endAngle = radians(offset + arc); 

    // canvas settings
    canvas.lineWidth = lineWidth;
    canvas.lineCap = this.props.lineCap;

    // clear the canvas
    canvas.clearRect(0, 0, this.props.width, this.props.width);

    const w = this.props.width;
    const bgColor = (this.props.bgColor !== "none") ? this.props.bgColor : 'gray';
    const fgColor = this.props.fgColor;
    const value = unUnits(this.props.value) - this.props.min; // normalized current value
    //var percentg = Math.round(100 * (this.props.value-this.props.min) / this.props.settings.max);
    
    //var valueArc = (this.props.value-this.props.min) / this.props.max;
    //console.log('percentg----> ',percentg);
 
    const readingAngle = radians(offset + arc * (Math.abs(this.props.value) - this.props.min) / this.props.settings.max);
    //console.log(this.props.value);
    let active = (this.last===0 || this.last===undefined) ? radians(offset) : this.last;

    //var activeInput = (this.lastInput==0 || this.last===undefined) ? 0 : this.lastInput;
    //console.log(this.props.id + ' - last: ' + this.last + ' first: ' + value);  
    //console.log(this.props.id + ' - last: ' + this.last + ' next: ' + value);  
  
    //var adjRad = radians(121); 

   const animateToValue = (kvalue) => {
      canvas.clearRect(0, 0, w, w);
      canvas.beginPath();
      canvas.strokeStyle = bgColor;
      canvas.arc(
        centerxy,
        centerxy,
        radius,
        startAngle,
        endAngle,
        anticlockwise
      );
      canvas.stroke();
      
      canvas.beginPath();
      canvas.strokeStyle = fgColor;
      canvas.arc(
        centerxy,
        centerxy,
        radius,
        startAngle,
        active,
        anticlockwise
      );
      canvas.stroke();
      // console.log(document.getElementById(this.props.id))
      if (document.getElementById(this.props.id)!==null) {
        document.getElementById(this.props.id).value = Math.round((degrees(active) - this.props.angleOffset) / 1.2); 
        if (this.last<kvalue){ 
          active += 0.05;
          if (active>kvalue) { 
              this.last = kvalue;  
              if (window.orientation !== undefined) document.getElementById(this.props.id).value = Math.round(10 *value / this.props.settings.scale)/10; else document.getElementById(this.props.id).value = value / this.props.settings.scale;
              return;
          }
        } else {
          active -= 0.05;
          if (active<kvalue) { 
              this.last = kvalue;
              if (window.orientation !== undefined) document.getElementById(this.props.id).value = Math.round(10 *value / this.props.settings.scale)/10; else document.getElementById(this.props.id).value = value / this.props.settings.scale;
              return;
          }
        }
      }
     setTimeout(() => { animateToValue(kvalue) }, 10);
  }
  animateToValue(readingAngle); 
  //console.log('active',degrees(active));
  //console.log('readingAngle',degrees(readingAngle));
}
  // return the dom structure
  render() {
    //var fontSize = this.props.fontSize || this.props.width * 0.18;
    
    const fontSize = this.props.width * 0.17;
    const textColor = this.props.textColor || this.props.fgColor || "#0fb6ff";

    const divStyles = {
      position: "relative", // relative positioning to support absolutely positioned children
      width: this.props.width,
      height: this.props.width, // always square
      display: "flex", // allow for textbox to be easily centered
      paddingTop: 20, 
      margin: "0 auto"
    };

    const canvasStyles = {
      position: "absolute" // remove canvas from "flow" so input can be centered
    };

    const inputStyles = {
      margin: "auto",
      textAlign: "center",
      cursor: this.props.cursor || "pointer",
      zIndex: "1", // allow textbox to get focus
      fontFamily: this.props.font, // pass through font settings
      fontWeight: this.props.fontWeight,
      borderStyle: "none", // "invisible text box"
      fontSize: fontSize,
      width: `${String(this.props.value).length}.8ch`,
      color: textColor,
      backgroundColor: "transparent"
    };

    //console.log('props dial v ------ ', this.props.value)

    return (
      <div style={divStyles} className="gauge clickable" onKeyDown={this.handleKeyDown}>
          <canvas style={canvasStyles} width={this.props.width} height={this.props.height} ref="canvas"></canvas>
          <input id={this.props.id} style={inputStyles} value="--.--" onChange={this.handleChange} readOnly={this.props.readOnly} />
          <div className={`txtGadget ${this.props.settings.units.length > 3 ? 'long' : ''}`}>{this.props.settings.units || ''}</div>
         {/* {(this.props.enabled<2) ? <div className={`led ${(this.props.enabled=='1') ? 'connected' : ''}`}></div> : null } */}
      </div>
    )
  }

} 

Dial.propTypes = {
  id: pt.string,
  min: pt.number,
  max: pt.number,
  value: pt.oneOfType([pt.string, pt.number]), // value may be a string containing units
  angleOffset: pt.number,
  angleArc: pt.number,
  rotation: pt.string,
  thickness: pt.number,
  lineCap: pt.string,
  width: pt.number,
  fgColor: pt.string,
  bgColor: pt.string,
  inputColor: pt.string,
  fontFamily: pt.string,
  fontWeight: pt.oneOfType([pt.string, pt.number]),
  fontSize: pt.oneOfType([pt.string, pt.number]),
  readOnly: pt.bool,
  textColor: pt.string,
  onChange: pt.func
};
Dial.defaultProps = {
  id:"A",
  last: 0,
  min: 0,  // _warning: this value must be changed by the min from settings props
  max: 100,
  value: 0,
  angleOffset: 164, 
  angleArc: 212,  
  rotation: "clockwise",
  thickness: 1.84,
  lineCap: "butt",
  width: 128, //browserSizeSet(),
  fgColor: "orange",
 // bgColor: "#e3ebee",
  bgColor: "#3e404d",
  inputColor: "#0fb6ff",
  font: "Sans-Serif",
  //font: 'Titillium Web', 
  fontWeight: "400",
  fontSize: null, //we catch this in the render function
  readOnly: true,
  textColor: null, // save for render function
  onChange: function(v) {}
};

export default Dial;

function radians(degrees) {
  return degrees * Math.PI / 180;
}

function degrees(radians) {
  return radians * 180 / Math.PI;
}

function unUnits(s) {
  // possible inputs: 0, 1, "0", "1", undefined, NaN
  if (s)
    return parseFloat(s); // handle first four cases
  else return 0; // return 0 for falsey inputs
}