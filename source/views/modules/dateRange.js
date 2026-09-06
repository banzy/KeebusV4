// https://github.com/Adphorus/react-date-range
import React, { Component } from 'react';
// import { format } from 'date-fns';
import 'react-date-range/dist/styles.css'; // main style file
import 'react-date-range/dist/theme/default.css'; // theme css file
import { DateRangePicker } from 'react-date-range';
//import es from 'react-date-range/dist/locale/es';
//import enGb from 'react-date-range/dist/locale/en-GB';
import Timekeeper from 'react-timekeeper';
//import tools from '../modules/tools';
import { Col, Row } from 'reactstrap';
import { enGB } from 'react-date-range/dist/locale';
//https://github.com/Adphorus/react-date-range/issues/265

class DateRange extends Component {
    state = {...this.props, 
        dateRangePicker: {
          selection: {
            // endDate: new Date(),
            // startDate: subDays(new Date(), 7), // addDays
             startDate: new Date(), // addDays
             endDate: new Date(),
             startTime: '00:00',
             endTime: '00:00',
             key: 'selection'
          }
        }
    }
     
    componentDidMount() {
      this.updateDimensions();
      //console.log(defaultStaticRanges)
      window.addEventListener("resize", this.updateDimensions.bind(this))
    }
    updateDimensions() {
      this.setState({ width: window.innerWidth })
    }

    // formatDateDisplay(date, defaultText='X') { 
    //     return format(date, defaultText)
    // }

    handleRangeChange(which, payload) {
      payload.startTime = this.state.startTime || '00:00';
      payload.endTime = this.state.endTime || '00:00'; 
      this.props.callback(payload); 
      this.setState({
        [which]: { ...this.state[which], ...payload }
      })
    }

    render(){
          return (
          <Row>
           <Col>
           { this.props.hourselector &&
            <Row>
                <Col>
                  <Timekeeper time="00:00" switchToMinuteOnHourSelect={true} hour24Mode={true} onChange={(newTime)=>this.setState({startTime: newTime.formatted24})} />
                  <br/><span className='minitext'>start: {this.state.startTime}</span>
                </Col>
                <Col>
                  <Timekeeper time="00:00" switchToMinuteOnHourSelect={true} hour24Mode={true} onChange={(newTime)=>this.setState({endTime: newTime.formatted24})} />
                  <br/><span className='minitext'>end: {this.state.endTime}</span>
                </Col>
              </Row> 
           }
            </Col>
            <Col>
            {this.props.visible &&
                <DateRangePicker
                  onChange={this.handleRangeChange.bind(this,'dateRangePicker')}
                  showSelectionPreview={true}
                  moveRangeOnFirstSelection={false}
                  className={'PreviewArea'}
                  months={this.state.width>1370 ? 3 : this.state.width>1040 ? 2 : 1} 
                  color="#3d91f"
                  rangeColors={['orange','white','red']}
                  ranges={[this.state.dateRangePicker.selection]}
                  direction="horizontal"
                  locale={enGB}
                /> 
            }
           </Col>
           <br/><br/>
          </Row>
         )
      }
  }

export default DateRange