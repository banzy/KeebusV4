import React from 'react';
import ReactDOM from 'react-dom';
// import { MemoryRouter } from 'react-router-dom';
// import Users from './Users';

// it('renders without crashing', () => {
//   const div = document.createElement('div');
//   ReactDOM.render(<MemoryRouter><Users /></MemoryRouter>, div);
//   ReactDOM.unmountComponentAtNode(div);
// });


import tools from '../modules/tools'

test('numberWithCommas 1000', () => {
  expect(tools.numberWithCommas(1000)).toBe('1,000');
})