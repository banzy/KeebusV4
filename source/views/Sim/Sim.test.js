

import tools from '../modules/tools'

test('numberWithCommas 1000', () => {
  expect(tools.numberWithCommas(1000)).toBe('1,000');
})

