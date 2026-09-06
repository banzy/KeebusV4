import React, { Component } from 'react';
import tools from '../modules/tools';
import { Row } from 'reactstrap';
import {
  BarChart,
  Bar,
  Tooltip,
  Line,
  LineChart,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
} from 'recharts';

const keys = { PW0: 'W', VL0: 'V', IL0: 'A', PR0: 'VAr', PA0: 'VA', PF0: 'φ' };

const CustomLabel = (props) => {
  return props.datalen < 10 ? (
    <text dy={-4} fill={props.stroke} fontSize={10} textAnchor="middle">
      {props.value}
    </text>
  ) : null;
};

class AvgValues extends Component {
  state = { linesType: true, redata: null };

  componentDidMount() {
    this.recompute(this.props);
  }

  componentDidUpdate(prevProps) {
    if (
      prevProps.dataset !== this.props.dataset ||
      prevProps.activeKey !== this.props.activeKey
    ) {
      this.recompute(this.props);
    }
  }

  recompute(props) {
    const { dataset } = props || this.props;
    if (!dataset || !dataset[0]) {
      this.setState({ redata: null, days: 0 });
      return;
    }
    const days = Math.ceil(
      (dataset[dataset.length - 1][0] - dataset[0][0]) / 86400000
    );

    // Calculate daily averages directly from raw data
    const redata = [];
    let start = tools.epochAthisHMtimeAny('00:00', parseInt(dataset[0][0]));
    let sum = 0,
      inc = 0;

    dataset.forEach((item) => {
      while (item[0] >= start + 86400000) {
        if (inc > 0) {
          let day = tools.timeConverter(start);
          day = day.split('-')[1] + ' ' + day.split('-')[0];
          redata.push({ d: day, v: Math.round(sum / inc) });
        }
        start += 86400000;
        sum = inc = 0;
      }
      sum += item[1];
      inc++;
    });

    // Handle the last day
    if (inc > 0) {
      let day = tools.timeConverter(start);
      day = day.split('-')[1] + ' ' + day.split('-')[0];
      redata.push({ d: day, v: Math.round(sum / inc) });
    }

    this.setState({ redata, days });
  }
  // https://recharts.org/en-US/examples/SimpleLineChart

  toggle() {
    this.setState({ linesType: !this.state.linesType });
    //console.log(this.state.linesType)
  }

  render() {
    return (
      <Row onClick={() => this.toggle()}>
        <div className="rechart" style={{ borderRadius: '4px' }}>
          {this.state.redata !== null ? (
            <div>
              <div className="minititle">
                {' '}
                {keys[this.props.activeKey]} per day{' '}
              </div>
              <ResponsiveContainer width="97%" aspect={7 / 2}>
                {this.state.linesType ? (
                  <LineChart data={this.state.redata}>
                    <XAxis
                      dataKey="d"
                      tick={{ fill: '#CCCCCC', fontSize: 10 }}
                    />
                    <YAxis
                      dataKey="v"
                      tick={{ fill: '#CCCCCC', fontSize: 10 }}
                    />
                    <CartesianGrid stroke="#444446" strokeDasharray="2 2" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'black',
                        border: 'none',
                        borderRadius: '4px',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="v"
                      stroke="cyan"
                      dot={{ r: 1 }}
                      label={
                        <CustomLabel
                          datalen={this.state.redata.length}
                          stroke="cyan"
                        />
                      }
                    />
                    {/* <Line type="monotone" dataKey="pv" stroke="#82ca9d" /> */}
                  </LineChart>
                ) : (
                  <BarChart
                    data={this.state.redata}
                    barSize={48}
                    margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#444446" />
                    <XAxis
                      dataKey="d"
                      tick={{ fill: '#CCCCCC', fontSize: 11 }}
                    />
                    <YAxis tick={{ fill: '#CCCCCC', fontSize: 10 }} />
                    {this.state.days > 12 ? (
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'black',
                          border: 'none',
                          borderRadius: '4px',
                        }}
                      />
                    ) : null}
                    {/* <Tooltip /> */}
                    {/* <Legend />  */}
                    {this.state.days < 12 ? (
                      <Bar
                        dataKey="v"
                        label={{ fill: 'black', fontSize: 12 }}
                        fill="cyan"
                      />
                    ) : (
                      <Bar style={{ opacity: 0.6 }} dataKey="v" fill="cyan" />
                    )}
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          ) : (
            <div style={{ textAlign: 'center', marginTop: '52px' }}>
              There's not enough data to show
            </div>
          )}
        </div>
      </Row>
    );
  }
}

export default AvgValues;
