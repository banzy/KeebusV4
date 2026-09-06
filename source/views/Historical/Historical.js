import React, { Component } from 'react';
import tools from '../modules/tools';
import { Col, Row, Button } from 'reactstrap';
import Grapher from '../modules/grapher';
import XLSbuilder from './XLSbuilder';
import axios from 'axios';
import { animateScroll as scroll } from 'react-scroll';
import Functions from './functions';
import Loading from '../modules/Loading';
import 'react-year-month-selector/src/styles/index.css';
import YearMonthSelector from 'react-year-month-selector';
import TableYear from './TableYear';
import TableMonth from './TableMonth';
import Config from '../components/config';
import { connect } from 'react-redux';

const fns = new Functions();

const LoadingHard = () => (
  <Row>
    <Col xs="12">
      <div style={{ width: '200px', margin: '0 auto' }}>
        <Loading />
      </div>
    </Col>
    <Col xs="2" sm="4"></Col>
    <Col sm="4">
      <div className="contprog">
        <div className="progressLoad mono"></div>
      </div>
      <br />
    </Col>
    <Col xs="2" sm="4"></Col>
  </Row>
);

const NoData = () => (
  <div>
    <br />
    <br />
    Data not found!
  </div>
);

//const daysWeek = ['mon','tue','wed','thu','fri','sat','sun'];
const MONTHS = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
];

const PARAMS = [
  'IL0',
  'VL0',
  'PW0',
  'PA0',
  'PR0',
  'PF0',
  'KW0',
  'KR0',
  'CN1',
  'CN2',
  'TP1',
]; //,'FS1','FS2',
const UNITS = [
  'A',
  'V',
  'W',
  'VA',
  'VAr',
  'φ',
  'kW/h',
  'kVAr/h',
  'CN1',
  'CN2',
  '°C',
];
// const minComputeCurrMonth = 5; //minutes

const currentMonth = new Date().getMonth() + 1;
const currentYear = new Date().getFullYear();

class Historical extends Component {
  state = {
    loaded: false,
    dataset: null,
    fullYear: { yearTotals: [] },
    openCalendar: false,
    forceCompute: false,
    displayYear: false,
    month: currentMonth,
    year: currentYear,
  };

  componentWillMount() {
    tools.getStorageCB('activeUnit', (activeUnit) => {
      //console.log('activeUnit',activeUnit)
      this.setState({
        unit: activeUnit[0],
        unitName: activeUnit[1],
        company: activeUnit[0].substring(2, 5),
      });
    });
    tools.getStorageCB('unit', (unit) => {
      this.setState({ usage: unit.usage, type: unit.type });
    });
  }
  onClickDown = () => {
    scroll.scrollToBottom();
  };
  onClickUp = () => {
    scroll.scrollToTop();
  };
  async main(unit, activeUnit) {
    //  console.log(all.addZeroes(3465.92))
    const objw = {
      collection: 'widgets',
      query: { idDevice: unit },
      limit: 1,
      sort: -1,
    };
    const widget = await axios
      .post(`${Config.serverURL}/getrecords`, objw)
      .then((res) => {
        return res.data[0];
      })
      .catch((error) => {
        return error;
      });
    const fullYear = await this.computeYear(this.state.year, widget);
    const dataset = fullYear[this.state.month - 1];
    //console.log('fullYear',tools.memorySizeOf(fullYear));
    !activeUnit
      ? this.setState({
          dataset,
          loaded: true,
          widget,
          fullYear,
          forceCompute: false,
        })
      : this.setState({
          dataset,
          loaded: true,
          widget,
          fullYear,
          forceCompute: false,
          unit: activeUnit[0],
          unitName: activeUnit[1],
          company: activeUnit[0].substring(2, 5),
        });
  }

  async componentDidUpdate(previousProps, previousState) {
    if (
      this.props.activeUnit !== null &&
      previousState.unit !== this.props.activeUnit[0]
    ) {
      this.state.loaded && this.setState({ loaded: false });
      this.main(this.props.activeUnit[0], this.props.activeUnit);
    }
  }

  componentDidMount() {
    this.main(this.state.unit, false);
  }

  async compute(month, year, widget = this.state.widget) {
    const qobj = {
      collection: 'emonthsdata',
      query: { unit: this.state.unit, month, year },
      projection: { _id: 0 },
    };
    const existentMoth =
      (this.state.fullYear && this.state.fullYear.year === year
        ? this.state.fullYear[month - 1]
        : false) ||
      (await axios
        .post(`${Config.serverURL}/getrecords`, qobj)
        .then((res) => {
          return res.data[0];
        })
        .catch((error) => {
          return error;
        }));
    if (
      existentMoth === undefined ||
      (existentMoth !== undefined &&
        month === currentMonth &&
        year === currentYear)
    ) {
      const dataGraph = await fns.dataGetter(
        this.state.unit,
        PARAMS,
        month,
        year,
        currentMonth,
        currentYear
      );
      const computedMonth = {
        unit: this.state.unit,
        company: this.state.company,
        idTime: parseInt(Date.now() / 1000),
        year,
        month,
        acr: MONTHS[month - 1],
        totals: {},
      };
      if (dataGraph !== null) {
        PARAMS.forEach((p) => {
          const res = fns.paramsDay(dataGraph[p], p, widget, this.state.month);
          computedMonth[p] = res !== null ? res.daysData : [];
          computedMonth.totals[p] = res !== null ? res.totals : [];
        });
      }
      //write this month on db
      const objUpsert = {
        collection: 'emonthsdata',
        query: { unit: this.state.unit, month, year },
        data: computedMonth,
      };
      console.log('upsert memory', tools.memorySizeOf(objUpsert));
      axios
        .post(`${Config.serverURL}/upsertRecord/`, objUpsert)
        .then((res) => {
          console.log(res.data);
        })
        .catch((error) => console.log(error));
      console.log(`+++ ${MONTHS[month - 1]} ++`);
      // console.log('computedMonth', computedMonth);
      return computedMonth;
    } else {
      console.log(`--- ${MONTHS[month - 1]} --`);
      // inject reactive energy into active energy
      if (existentMoth.PW0 !== undefined && existentMoth.PR0 !== undefined) {
        existentMoth.PW0.forEach(
          (k, i) => (k['reactive'] = existentMoth.PR0[i].avg)
        );
      }
      return existentMoth;
    }
  }

  async computeYear(year, widget = this.state.widget) {
    const yearArr = [];
    for (let m = 1; m < 13; m++) {
      if (!(m > currentMonth && year === currentYear))
        yearArr.push(await this.compute(m, year, widget)); // do not evaluate the future
    }
    // console.log('yearArr',yearArr);
    const totals = yearArr.map((y) => y.totals);
    for (let m = 0; m < 12; m++) {
      if (!(m + 1 > currentMonth && year === currentYear)) {
        // do not evaluate the future
        if (totals[m] === undefined) totals[m] = {};
        if (totals[m].IL0 === undefined)
          PARAMS.forEach(
            (p) =>
              (totals[m][p] =
                p !== 'KW0' && p !== 'KR0'
                  ? { max: 0, tmMax: 0, min: 0, tmMin: 0, avg: 0 }
                  : { start: 0, end: 0, elapsed: 0 })
          );
      }
    }
    // console.log('totals',totals);
    yearArr.yearTotals = {};
    PARAMS.forEach((param) => {
      yearArr.yearTotals[param] = [];
      if (param === 'CN1' || param === 'CN2') {
        for (let m = 0; m < 12; m++) {
          if (totals[m] !== undefined)
            yearArr.yearTotals[param].push({
              d: MONTHS[m],
              start: totals[m][param].start || null,
              elapsed: totals[m][param].elapsed || 0,
            });
          else
            yearArr.yearTotals[param].push({
              d: MONTHS[m],
              start: null,
              elapsed: null,
            });
        }
      }
      if (param === 'KW0' || param === 'KR0') {
        for (let m = 0; m < 12; m++) {
          if (totals[m] !== undefined)
            yearArr.yearTotals[param].push({
              d: MONTHS[m],
              start: totals[m][param].start || 0,
              elapsed: totals[m][param].elapsed || 0,
            });
          else
            yearArr.yearTotals[param].push({
              d: MONTHS[m],
              start: 0,
              elapsed: 0,
            });
        }
      } else {
        for (let m = 0; m < 12; m++) {
          if (totals[m] !== undefined)
            yearArr.yearTotals[param].push({
              d: MONTHS[m],
              tmMax: totals[m][param].tmMax,
              avg: totals[m][param].avg || null,
              max: totals[m][param].max || null,
              min: totals[m][param].min || null,
            });
          else
            yearArr.yearTotals[param].push({
              d: MONTHS[m],
              avg: null,
              max: null,
              min: null,
            });
        }
      }
    });
    // inject reactive energy into active energy
    if (
      yearArr.yearTotals.KR0 !== undefined &&
      yearArr.yearTotals.KW0 !== undefined
    ) {
      yearArr.yearTotals.KW0.forEach((k, i) => {
        k['reactive'] = yearArr.yearTotals.KR0[i].elapsed;
        k['active'] = yearArr.yearTotals.KW0[i].elapsed;
      });
    }
    if (yearArr.yearTotals.KR0 === undefined)
      yearArr.yearTotals.KW0.forEach((k) => {
        k['reactive'] = 0;
      });
    // console.log('yearTotals',yearArr.yearTotals);
    // console.log('state 0',this.state);
    // console.log('yearTotals 0',yearArr.yearTotals.KW0[0].start);
    this.setState({ displayYear: false });
    return yearArr;
  }

  showYear() {
    this.setState({ displayYear: !this.state.displayYear });
  }

  pagination(a) {
    const flagYear = this.state.year;
    let month = this.state.month + a;
    let year = this.state.year;
    if (month === 0) {
      month = 12;
      year--;
    } else if (month > 12) {
      month = 1;
      year++;
    }
    this.setState({ loaded: false, month, year }, async () => {
      if (year !== flagYear) {
        const fullYear = await this.computeYear(year);
        this.setState({
          displayYear: true,
          dataset: fullYear[this.state.month - 1],
          fullYear,
          year,
          loaded: true,
        });
      } else {
        const dataset = await this.compute(month, this.state.year);
        this.setState({ dataset, loaded: true });
      }
    });
  }
  pagingYear(a) {
    let month = 1;
    let year = this.state.year + a;
    this.setState(
      { loaded: false, month, year, displayYear: false },
      async () => {
        const fullYear = await this.computeYear(year);
        this.setState({
          displayYear: true,
          dataset: fullYear[this.state.month - 1],
          fullYear,
          year,
          loaded: true,
        });
      }
    );
  }

  jumptoMonth = (year, month) => {
    //this.onClickDown();
    this.setState({ month: month + 1, loaded: false }, async () => {
      if (year !== this.state.year) {
        const fullYear = await this.computeYear(year);
        this.setState({
          displayYear: true,
          dataset: fullYear[this.state.month - 1],
          fullYear,
          year,
          loaded: true,
          openCalendar: false,
        });
      } else {
        this.setState({
          dataset: await this.compute(month + 1, this.state.year),
          loaded: true,
          openCalendar: false,
        });
      }
    });
  };

  render() {
    //console.log('state',this.state)
    return (
      <div className="AppCalendar">
        {this.state.fullYear.yearTotals.PW0 !== undefined &&
          this.state.displayYear && (
            <>
              <Row className="histheader">
                {!this.state.openCalendar ? (
                  <Col xs="3">
                    <Button onClick={() => this.showYear()}>
                      {this.state.displayYear ? 'hide' : 'show'}{' '}
                      <span className="offitem">year</span>
                    </Button>
                  </Col>
                ) : (
                  <Col xs="3"></Col>
                )}
                <Col xs="6" className="mainc">
                  <Row>
                    <Col
                      sm="4"
                      xs="2"
                      onClick={() => this.pagingYear(-1)}
                      className="iconcal"
                      style={{ float: 'right' }}
                    >
                      <h2>
                        {!this.state.openCalendar ? (
                          <i className="fa fa-arrow-circle-left "></i>
                        ) : (
                          ''
                        )}
                      </h2>
                    </Col>
                    <Col sm="4" xs="8" className="title">
                      <h3>{this.state.year}</h3>
                    </Col>
                    <Col
                      sm="4"
                      xs="2"
                      onClick={() => this.pagingYear(1)}
                      className="iconcal"
                      style={{ float: 'left' }}
                    >
                      <h2>
                        {!this.state.openCalendar ? (
                          <i className="fa fa-arrow-circle-right "></i>
                        ) : (
                          ''
                        )}
                      </h2>
                    </Col>
                  </Row>
                </Col>
                <Col xs="3">
                  {this.state.loaded && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() =>
                        XLSbuilder(
                          this.state.fullYear.yearTotals,
                          this.state.unitName,
                          this.state.year
                        )
                      }
                    >
                      <span className="hiddenMNobile">export </span>
                      <b>XLS</b>
                    </button>
                  )}
                </Col>
              </Row>
              {/* <Row style={{marginTop:'10px', marginBottom:'16px'}}><Col sm='4'></Col><Col style={{borderBottom: '1px solid gray'}}>{this.state.year}</Col><Col sm='4'></Col></Row>  */}
              <Row>
                <Col>
                  {/* PIN */}
                  <TableYear
                    yearTotals={this.state.fullYear.yearTotals}
                    stateYear={this.state.year}
                    jumptoMonth={this.jumptoMonth}
                    months={MONTHS}
                  />
                </Col>
              </Row>{' '}
              <br />
              {this.state.fullYear.yearTotals.CN1 &&
                this.state.fullYear.yearTotals.CN1[0] &&
                this.state.fullYear.yearTotals.CN1[0].elapsed &&
                this.state.fullYear.yearTotals.CN2 &&
                this.state.fullYear.yearTotals.CN2[0] &&
                this.state.fullYear.yearTotals.CN2[0].elapsed && (
                  <Row>
                    <Col sm="6">
                      <Grapher
                        dataset={this.state.fullYear.yearTotals.CN1}
                        bar={true}
                        month={MONTHS[this.state.month - 1]}
                        units="CN1 units"
                        year={this.state.year}
                        color="#fa9715"
                        show={['elapsed']}
                      />
                    </Col>
                    <Col sm="6">
                      <Grapher
                        dataset={this.state.fullYear.yearTotals.CN2}
                        bar={true}
                        month={MONTHS[this.state.month - 1]}
                        units="CN2 units"
                        year={this.state.year}
                        color="#fa9715"
                        show={['elapsed']}
                      />
                    </Col>
                  </Row>
                )}
              <br />
              <Row>
                <Col sm="6">
                  <Grapher
                    dataset={this.state.fullYear.yearTotals.PW0}
                    barText={true}
                    units="W"
                    colorText="black"
                    year={this.state.year}
                    color="cyan"
                    show={['avg', 'max']}
                  />
                </Col>
                <Col sm="6">
                  <Grapher
                    dataset={this.state.fullYear.yearTotals.KW0}
                    bar={true}
                    unitsA="kW/h"
                    unitsB="kW/h · kVAr/h"
                    year={this.state.year}
                    color="#0a80ff"
                    show={['active', 'reactive']}
                  />
                </Col>
              </Row>
              <br />
              <Row>
                <Col sm="6">
                  <Grapher
                    dataset={this.state.fullYear.yearTotals.IL0}
                    bar={false}
                    month={MONTHS[this.state.month - 1]}
                    units="A"
                    year={this.state.year}
                    color="#0a80ff"
                    show={['avg', 'max']}
                  />
                </Col>
                <Col sm="6">
                  {this.state.fullYear.yearTotals.TP1 &&
                  this.state.fullYear.yearTotals.TP1[
                    this.state.fullYear.yearTotals.TP1.length - 1
                  ] &&
                  this.state.fullYear.yearTotals.TP1[
                    this.state.fullYear.yearTotals.TP1.length - 1
                  ].avg !== null ? (
                    <Grapher
                      dataset={this.state.fullYear.yearTotals.TP1}
                      bar={false}
                      month={MONTHS[this.state.month - 1]}
                      units={`Temp ${UNITS[10]}`}
                      year={this.state.year}
                      color="#0a80ff"
                      show={['avg', 'max']}
                    />
                  ) : // <Grapher dataset={this.state.fullYear.yearTotals.VL0} bar={false} month={MONTHS[this.state.month-1]} units='V' year={this.state.year} color='yellow' show={['avg']}/>
                  null}
                </Col>
              </Row>
              <br />
            </>
          )}
        <div className="AppCalendar-header">
          <YearMonthSelector
            year={this.state.year}
            month={this.state.month - 1}
            onChange={(year, month) => this.jumptoMonth(year, month)}
            open={this.state.openCalendar}
            onClose={() =>
              this.setState({ openCalendar: false, loaded: false })
            }
          />
        </div>
        <Row id="month" className="histheader">
          {!this.state.openCalendar && !this.state.displayYear ? (
            <Col xs="3" title="show Year">
              <Button onClick={() => this.showYear()}>
                <span className="offitem">year</span> {this.state.year}
              </Button>
            </Col>
          ) : (
            <Col xs="3"></Col>
          )}
          <Col xs="6" className="mainc">
            <Row>
              <Col
                sm="3"
                xs="2"
                onClick={() => this.pagination(-1)}
                className="iconcal"
                style={{ float: 'right' }}
              >
                <h2>
                  {!this.state.openCalendar ? (
                    <i className="fa fa-arrow-circle-left offitem"></i>
                  ) : (
                    ''
                  )}
                </h2>
              </Col>
              <Col
                sm="6"
                xs="8"
                className="title"
                onClick={() => this.setState({ openCalendar: true })}
              >
                <h3 className="borderh">
                  {MONTHS[this.state.month - 1 || 0]} {this.state.year}
                </h3>
              </Col>
              <Col
                sm="3"
                xs="2"
                onClick={() => this.pagination(1)}
                className="iconcal"
                style={{ float: 'left' }}
              >
                <h2>
                  {!this.state.openCalendar ? (
                    <i className="fa fa-arrow-circle-right offitem"></i>
                  ) : (
                    ''
                  )}
                </h2>
              </Col>
            </Row>
          </Col>
          <Col xs="3">
            {this.state.loaded && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() =>
                  XLSbuilder(
                    this.state.fullYear.yearTotals,
                    this.state.unitName,
                    this.state.year
                  )
                }
              >
                <span className="hiddenMNobile">export </span>
                <b>XLS</b>
              </button>
            )}
          </Col>
        </Row>

        {/* <Row style={{marginTop:'10px', marginBottom:'16px'}}><Col sm='4'></Col><Col style={{borderBottom: '1px solid gray'}}>{MONTHS[this.state.month-1]}</Col><Col sm='4'></Col></Row> <br/> */}

        {this.state.dataset && this.state.loaded ? (
          <div>
            <Row>
              {this.state.dataset.PW0 && this.state.dataset.PW0[0] && (
                <Col lg="6" md="5">
                  <Grapher
                    dataset={this.state.dataset.PW0}
                    month={MONTHS[this.state.month - 1]}
                    colorText="black"
                    unitsA="W"
                    unitsB="W · VAr"
                    year={this.state.year}
                    color="cyan"
                    show={['avg', 'reactive']}
                  />
                </Col>
              )}
              <Col lg="6" md="7" style={{ marginBottom: '20px' }}>
                <TableMonth
                  params={PARAMS}
                  units={UNITS}
                  dataset={this.state.dataset || []}
                />
              </Col>

              {this.state.dataset.CN1 &&
                this.state.dataset.CN1[0] &&
                !this.state.usage && (
                  <Col sm="6">
                    <Grapher
                      dataset={this.state.dataset.CN1}
                      bar={true}
                      month={MONTHS[this.state.month - 1]}
                      unitsA="CN1 units"
                      year={this.state.year}
                      color="#fa9715"
                      show={['elapsed']}
                    />
                  </Col>
                )}
              {this.state.dataset.CN2 && this.state.dataset.CN2[0] && (
                <Col sm="6">
                  <Grapher
                    dataset={this.state.dataset.CN2}
                    bar={true}
                    month={MONTHS[this.state.month - 1]}
                    units="CN2 units"
                    year={this.state.year}
                    color="#fa9715"
                    show={['elapsed']}
                  />
                </Col>
              )}
            </Row>
            <br />

            <Row>
              {this.state.dataset.IL0 && this.state.dataset.IL0[0] && (
                <Col sm="6">
                  <Grapher
                    dataset={this.state.dataset.IL0}
                    month={MONTHS[this.state.month - 1]}
                    unitsA="A avg"
                    unitsB="A"
                    year={this.state.year}
                    color="orange"
                    show={['avg', 'max']}
                  />
                </Col>
              )}
              {this.state.dataset.KW0 && this.state.dataset.KW0[0] && (
                <Col sm="6">
                  <Grapher
                    dataset={this.state.dataset.KW0}
                    bar={true}
                    month={MONTHS[this.state.month - 1]}
                    units="kW/h"
                    year={this.state.year}
                    color="#0a80ff"
                    show={['elapsed']}
                  />
                </Col>
              )}
            </Row>

            <Row>
              <Col sm="6">
                {this.state.dataset &&
                this.state.dataset.TP1 &&
                this.state.dataset.TP1[0] !== undefined ? (
                  <Grapher
                    dataset={this.state.dataset.TP1}
                    bar={false}
                    month={MONTHS[this.state.month - 1]}
                    units={`Temp ${UNITS[10]}`}
                    year={this.state.year}
                    color="#0a80ff"
                    show={['avg', 'max']}
                  />
                ) : //  <Grapher dataset={this.state.dataset.PA0} month={MONTHS[this.state.month-1]} units='kVA' year={this.state.year} color='#0a80ff' show={['avg','max']} />
                null}
              </Col>
              <Col sm="6">
                {/* <Grapher dataset={this.state.dataset.PF0} month={MONTHS[this.state.month-1]} units='φ' year={this.state.year} color='magenta' show={['avg']} />   */}
              </Col>
            </Row>
          </div>
        ) : this.state.dataset &&
          this.state.dataset.IL0 === undefined &&
          this.state.loaded ? (
          <NoData />
        ) : (
          this.state.dataset === null && <LoadingHard />
        )}
      </div>
    );
  }
}

// const mapStateToProps = (state) => ({
//   activeUnit: state.simple.result.payload
// })

const mapStateToProps = (state) => ({
  activeUnit:
    state.simple.result !== undefined ? state.simple.result.payload : null,
});

//export default Historical
export default connect(mapStateToProps, null)(Historical); //only reading from reducer

// https://www.w3schools.com/icons/fontawesome_icons_webapp.asp
