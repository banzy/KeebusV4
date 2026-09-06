const React = require('react');
const Highcharts = require('highcharts/highstock.js');

class Highstock extends React.Component {
  //module.exports = React.createClass({
  // When the DOM is ready, create the chart.
  componentDidMount() {
    // Extend Highcharts with modules
    if (this.props && this.props.modules && Array.isArray(this.props.modules)) {
      this.props.modules.forEach(function (module) {
        if (typeof module === 'function') {
          module(Highcharts);
        }
      });
    }
    if (this.props) {
      //console.log('this.props::::',this.props)
      const options = JSON.parse(JSON.stringify(this.props.options || {}));
      const chartType = this.props.type || 'Chart';
      if (
        Highcharts[chartType] &&
        typeof Highcharts[chartType] === 'function'
      ) {
        this.chart = new Highcharts[chartType](this.props.container, options);
      }
    }
  }
  componentDidUpdate() {
    if (!this.props) return;
    try {
      if (this.chart && typeof this.chart.destroy === 'function') {
        this.chart.destroy();
      }
    } catch (e) {}
    const options = JSON.parse(JSON.stringify(this.props.options || {}));
    this.chart = new Highcharts[this.props.type || 'Chart'](
      this.props.container,
      options
    );
  }
  componentWillUnmount() {
    try {
      if (this.chart && typeof this.chart.destroy === 'function') {
        this.chart.destroy();
        this.chart = null;
      }
    } catch (e) {}
  }
  render() {
    return React.createElement('div', { id: this.props.container });
  }
}

export default Highstock;
