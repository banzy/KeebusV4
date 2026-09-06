import React from 'react';
import ReactDOM from 'react-dom';
// import Calendar from './Calendar';
// import {mount} from 'enzyme/build';

import tools from '../modules/tools'

test('numberWithCommas 1000', () => {
  expect(tools.numberWithCommas(1000)).toBe('1,000');
})

// it('renders without crashing', () => {
//   const div = document.createElement('div');
//   ReactDOM.render(<Calendar />, div);
//   ReactDOM.unmountComponentAtNode(div);
// })