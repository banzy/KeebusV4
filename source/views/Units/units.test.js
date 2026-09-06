// import React from 'react';
// import ReactDOM from 'react-dom';
// import Setup from './Setup';
// import {mount} from 'enzyme/build';

import tools from '../modules/tools'

test('numberWithCommas 1000', () => {
  expect(tools.numberWithCommas(1000)).toBe('1,000');
})

// it('renders without crashing', () => {
//   const div = document.createElement('div');
//   ReactDOM.render(<Setup />, div);
//   ReactDOM.unmountComponentAtNode(div);
// });
