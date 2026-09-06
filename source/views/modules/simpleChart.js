import React, { Component } from "react";
import Chart from './Highcharts.react'; 
// import Statica from '../data/static'; 

const getRandomInt = (min, max) => (Math.floor(Math.random() * (max - min + 1)) + min);

class SimpleChart extends Component{
    state = {isLoading:true, dataserie: 1, ds: 0};
    
    componentWillMount(){
       this.setOptions(); 
    }
     componentDidMount() {
       //this.interval = setInterval(() => this.update(), 2000);
      // console.log('this.props.dataset',this.props.dataset);
     //  this.update(Statica.reverse());
       this.update(this.props.dataset);
      // console.log('mount',this.state.options); 
    }
    // shouldComponentUpdate(nextProps) {
    //     const differentProp = this.props.datasource !== nextProps.datasource;
    //     //console.log('props :::',this.props.datasource);
    //     //console.log('nextProps :::',nextProps.datasource);
    //     if (differentProp) this.update(this.props.dataset);
    //     return differentProp || this.state.isLoading;
    // } 

    UNSAFE_componentWillReceiveProps(){
       this.update(this.props.dataset);
    }

    update(ds=0){ 
      //console.log('this.props.dataset',this.props.dataset);
        this.setOptions(); 
        let opt = this.state.options;
        // console.log('opt.series',opt.series);
        // opt.series[0].data = Static[ds]; //fails for stockChart!!!
        opt.series = [{
             name: 'graph',
          //   data: Static[ds],
             data: ds,
             id: 'dataseries'
        }]

        opt.title.text = 'Dataset ';

        this.setState({isLoading: false});
        this.setState({options: opt});
      //  console.log(this.state.options);
        
    }
    setOptions(){
      const options = {
        scale: 100,
        units: '',
        time: { 
          timezoneOffset: new Date().getTimezoneOffset() //client UTC offset
        },
        rangeSelector: {
          selected: 0
        }, 
        title: {
          text: 'Graph '
        },
        colors: [this.props.color || 'blue'],
        tooltip: {
          style: {
            width: '200px'
          },
          valueDecimals: 2,
          shared: true,
            formatter: function () {
                var t = new Date(this.x + 3600000 * (2 - 0)); //DST offset!
                var date=new Date(t).getDate();
                var month=new Date(t).getMonth()+1;
                var year=new Date(t).getFullYear();
                var iso = t.toISOString().match(/(\d{2}:\d{2}:\d{2})/);
                var fdate=date+'/'+month+'/'+year;
                return fdate + ' '+iso[1]+' <b>' + this.y + '</b>';
                //return isDST();
           },
        },
        plotOptions: {
          series: {
              lineWidth: 1,
              fillOpacity: 0.5
          }
        },
        xAxis: [{
          type: 'datetime',
          ordinal: false, // very important to keep the x distance not automatically joined
          plotLines: [],
          gridLineColor: '#444',
          labels: {
              style: {
                  color: 'black'
              }
          },
          gridLineDashStyle: 'DashDot',
          lineColor: '#707073',
          minorGridLineColor: '#505053',
          tickColor: '#707073',
          gridLineWidth: 1,
          title: {
              style: {
                  color: '#A0A0A3'
              }
          }
        }],
        yAxis: {
          title: {
            text: 'Test'
          } 
        },
        chart:{
          type : 'area',
          zoomType: 'x',
        },
        series: [{
          name: 'graph',
          data: [],
          id: 'dataseries',
         // lineWidth: 1
        }]
      }
      this.setState({options: options});
    }

    render() {
      return (
        this.state.isLoading
          ? <div className="loading"><p><i>Loading...</i></p></div>
          : <div>
                <Chart type={this.props.type} container={this.props.container} options={this.state.options} />
            </div>
          )
    }
  }
  export default SimpleChart;