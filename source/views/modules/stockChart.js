import React, { Component } from 'react';
import Chart from './Highcharts.react';
import { Col, Row } from 'reactstrap';
// import Maths from '../modules/maths';
// import Simplify from './simplify'; //ok
import tools from './tools';
let lineOffset = 86400000; //day
// lineOffset = 3600000;  //hour

let extt = 0;
function getext(cb) {
  extt = cb;
  // console.log('getext stock',extt)
  document.getElementById('extremesbutton').click();
  return true;
}

const opts = {
  scale: 100,
  units: '',
  time: {
    timezoneOffset: new Date().getTimezoneOffset(), //client UTC offset
  },
  title: {
    text: '',
    style: {
      color: '#DDD',
      font: 'bold 16px ,sans-serif, Verdana',
    },
  },
  colors: ['#0d233a', '#FF0000', '#8bbc21', '#910000', '#1aadce'],
  chart: {
    backgroundColor: 'transparent', //'rgba(40, 44, 52, 1)',
    type: 'area',
    zoomType: 'x',
    borderColor: '#FFF',
    //borderWidth: 2,
    //borderRadius: 8,
    plotBorderColor: '#606063',
    resetZoomButton: {
      position: {
        x: 220,
        y: 200,
      },
      theme: {
        zIndex: 16,
      },
      relativeTo: 'graph',
    },
    animation: {
      duration: 500,
      easing: 'easeOutBounce',
    },
    events: {
      //load: function(e) {},
      //redraw: getext(this.xAxis[0].getExtremes())
      redraw: function (e) {
        const res = this.xAxis[0].getExtremes();
        getext(res);
        return res;
      },
    },
  },
  rangeSelector: {
    inputBoxBorderColor: '#888',
    inputBoxWidth: 120,
    inputBoxHeight: 18,
    inputStyle: {
      color: '#777',
      fontWeight: 'bold',
    },
    labelStyle: {
      color: '#777',
      fontWeight: 'bold',
    },
    enabled: true,
    selected: 5,
    buttonTheme: {
      width: 40,
      fill: 'none',
      stroke: 'none',
      'stroke-width': 0,
      r: 8,
      style: {
        color: '#039',
        fontWeight: 'bold',
      },
      states: {
        hover: {},
        select: {
          fill: '#222',
          style: {
            color: 'orange',
          },
        },
      },
    },
    buttons: [
      {
        type: 'day',
        count: 1,
        text: '1d',
      },
      {
        type: 'day',
        count: 2,
        text: '2d',
      },
      {
        type: 'day',
        count: 3,
        text: '3d',
      },
      {
        type: 'day',
        count: 5,
        text: '5d',
      },
      {
        type: 'week',
        count: 1,
        text: '1w',
      },
      // {
      //     type: 'month',
      //     count: 1,
      //     text: '1m'
      // },
      // { type: 'ytd', text: 'YTD'},
      //{  type: 'year', count: 1, text: '1 YEAR'}
      {
        type: 'all',
        text: 'ALL',
      },
    ],
  },
  tooltip: {
    style: {
      width: '200px',
    },
    valueDecimals: 2,
    shared: true,
    formatter: function () {
      const t = new Date(this.x + 3600000 * (2 - (!tools.isDST() ? 1 : 0))); //DST offset!
      const date = new Date(t).getDate();
      const month = new Date(t).getMonth() + 1;
      const year = new Date(t).getFullYear();
      const iso = t.toISOString().match(/(\d{2}:\d{2}:\d{2})/);
      const fdate = date + '/' + month + '/' + year;
      return (
        fdate +
        ' ' +
        iso[1] +
        ' <b>' +
        Math.round((this.y / opts.scale) * 100) / 100 +
        opts.units +
        '</b>'
      );
      //return isDST();
    },
  },
  plotOptions: {
    series: {
      lineWidth: 1,
      fillOpacity: 0.58, //0.75
    },
  },
  xAxis: [
    {
      ordinal: false, // very important to keep the x distance not automatically joined
      plotLines: [],
      gridLineColor: '#444',
      labels: {
        style: {
          color: '#E0E0E3',
        },
      },
      gridLineDashStyle: 'DashDot',
      lineColor: '#707073',
      minorGridLineColor: '#505053',
      tickColor: '#707073',
      gridLineWidth: 1,
      title: {
        style: {
          color: '#A0A0A3',
        },
      },
    },
  ],
  yAxis: [
    {
      labels: {
        formatter: function () {
          return this.value / opts.scale;
        },
        style: {
          color: '#E0E0E3',
        },
      },
      plotLines: [],
      //minorTickInterval: 'auto',
      title: { text: '' },
      gridLineColor: '#444', //'#707073',
      // labels: {
      //     style: {
      //       color: '#555' //color: '#E0E0E3'
      //     }
      // },
      lineColor: '#707073',
      gridLineDashStyle: 'DashDot',
      minorGridLineColor: '#505053',
      tickColor: '#707073',
      gridLineWidth: 1,
      tickWidth: 1,
      //tickInterval: 200
      // title: {
      //     style: {
      //         color: '#A0A0A3'
      //     }
      // }
    },
  ],
  navigator: {
    handles: {
      backgroundColor: '#666',
      borderColor: '#AAA',
    },
    outlineColor: '#CCC',
    maskFill: 'rgba(140,140,140,0.2)',
    series: {
      color: '#7798BF',
      lineColor: '#A6C7ED',
      fillOpacity: 0.2,
      dataGrouping: {
        smoothed: true,
      },
      lineWidth: 1,
    },
    xAxis: {
      gridLineColor: '#505053',
    },
    enabled: true,
  },
  scrollbar: {
    enabled: false,
  },
  legendBackgroundColor: 'rgba(0, 0, 0, 0.5)',
  background2: '#505053',
  dataLabelsColor: '#B0B0B3',
  textColor: '#C0C0C0',
  contrastTextColor: '#F0F0F3',
};

class StockChart extends Component {
  state = { extremes: null };

  onClick = () => {
    this.props.onSelectFilter(extt);
  };

  shouldComponentUpdate(nextProps) {
    const datasetChanged = this.props.dataset !== nextProps.dataset;
    const filterChanged = this.props.filter !== nextProps.filter;
    return datasetChanged || filterChanged;
  }

  //  color: '#9497a3' // a5a8b7 //7581c2  // 303030 //ok
  render() {
    // console.log("-------->",this.props)
    // const {opts} = this.state;

    //  console.log(" dataset --------> ",this.props.dataset[0])

    // console.log(" counterToSpeed --> ",counterToSpeed)
    //  const counterToSpeed = tools.counterToSpeed(this.props.dataset);
    //  console.log(" counterToSpeed --> ",counterToSpeed)
    //  console.log(" work --> ",counterToSpeed.work.length)

    if (this.props.dataset !== null && this.props.dataset[0] !== undefined) {
      let data = this.props.normalize
        ? tools.normalizeData(this.props.dataset)
        : this.props.dataset;

      const sets = this.props.settings;
      const regdata = [];
      if (this.props.DI_filter != null) {
        let bit = this.props.DI_filter.substr(2, 1) - 1;
        // console.log(bit)
        data.forEach((item) => {
          let bin = 15 - item[1];
          bin = bin.toString(2);
          bin = '0'.repeat(4).substr(bin.length) + bin;
          bin = bin.split('').reverse().join('').substr(bit, 1); //reverse bin string
          regdata.push([item[0], parseInt(bin)]);
        });
        data = regdata;
      }

      opts.colors = [sets.color];
      opts.chart.type =
        sets.idKey === 'EG' || sets.idKey === 'VL' ? 'line' : 'area';
      opts.rangeSelector.buttonTheme.style.color = sets.color;
      opts.title.text =
        sets.units !== '' ? `${sets.name} (${sets.units})` : `${sets.name}`;
      //  opts.title.text = '';
      // console.log('sets.units',sets.units)
      if (parseInt(this.props.dayselected) > -1)
        opts.rangeSelector.selected = this.props.dayselected;
      opts.scale = sets.scale;
      opts.units = sets.units;
      //   opts.name = sets.name;
      // opts.yAxis[0].labels = {   formatter: function () {  return this.value / this.props.settings.scale }} ;

      opts.series = [{ name: sets.name, data, id: 'dataseries' }];
      // opts.series = [{name: this.props.settings.name, data: Statica, id: 'dataseries'}];

      // if ((sets.name.toUpperCase()).indexOf('CN')!==-1) opts.yAxis[0].min = parseInt(data[0][1]); //else opts.yAxis[0].min = 0;
      if (sets && sets.idKey && sets.idKey.toUpperCase() === 'CN')
        opts.yAxis[0].min = parseInt(data[0][1]);
      else opts.yAxis[0].min = 0;
      // console.log('getTimezoneOffset',new Date().getTimezoneOffset());

      // reset plotLines each render to avoid accumulation
      opts.xAxis[0].plotLines = [];
      for (
        let k =
          data[0][0] -
          (data[0][0] % lineOffset) +
          new Date().getTimezoneOffset() * 60000;
        k < data[data.length - 1][0];
        k += lineOffset
      ) {
        opts.xAxis[0].plotLines.push({
          color: 'orange',
          width: 1,
          value: k,
          // dashStyle:'longdashdot'
        });
      }

      // console.log('this.props.liveStarts',this.props.liveStarts)
      //liveStarts line
      opts.xAxis[0].plotLines.push({
        color: 'lime', //'#f7144e',
        width: 1,
        value: this.props.liveStarts,
        dashStyle: 'solid',
      });
      //thr
      opts.yAxis[0].plotLines = [];
      opts.yAxis[0].plotLines.push({
        color: 'black',
        width: 1,
        value: sets.thr,
        dashStyle: 'solid',
      });
      data = null;
    }

    return (
      <>
        <Row className="stockchart">
          <Col sm="5">
            {/* <CardTitle className="mb-2"><h5>{`${opts.name} (${opts.units})`}</h5></CardTitle> */}
            {/* <div className="small text-muted">A</div> */}
          </Col>
          <Col sm="7" className="d-none d-sm-inline-block">
            {/* <Button color="primary" className="float-right"><i className="icon-cloud-download"></i></Button>
                      <ButtonToolbar className="float-right" aria-label="Toolbar with button groups">
                        <ButtonGroup className="mr-3" aria-label="First group">
                          <Button color="outline-secondary" onClick={() => this.onRadioBtnClick(1)} active={this.state.radioSelected === 1}>Day</Button>
                          <Button color="outline-secondary" onClick={() => this.onRadioBtnClick(2)} active={this.state.radioSelected === 2}>Month</Button>
                          <Button color="outline-secondary" onClick={() => this.onRadioBtnClick(3)} active={this.state.radioSelected === 3}>Year</Button>
                        </ButtonGroup>
                      </ButtonToolbar> */}
          </Col>
        </Row>
        {/* <Chart dataset={dataset}/> */}
        <button
          className="hidden"
          id="extremesbutton"
          onClick={() => this.onClick()}
        >
          forced callback
        </button>
        {/* <button onClick={(e) => this.onClick2()}>ds 1</button> */}
        <Chart
          type={this.props.type}
          container={this.props.container}
          options={opts}
        />
      </>
    );
  }
}
export default StockChart;
