import React from 'react';
import ReactDOM from 'react-dom';
//import Dashboard from './Dashboard';
// import { shallow } from 'enzyme'
import tools from '../modules/tools'

it('', () => {})

test('numberWithCommas 1000', () => {
  expect(tools.numberWithCommas(1000)).toBe('1,000');
})

// it('renders without crashing', () => {
//   const div = document.createElement('div');
//   ReactDOM.render(<Dashboard />, div);
//   ReactDOM.unmountComponentAtNode(div);
// });

// it('renders without crashing', () => {
//   shallow(<Dashboard />);
// });