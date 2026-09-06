import React from 'react';
import ReactDOM from 'react-dom';
import { shallow } from 'enzyme';
//import EnzymeAdapter from 'enzyme-adapter-react-16';
// import { fireEvent, render } from '@testing-library/react';
import sinon from 'sinon';
// import Forms from './Forms';
import Relay from './relay';
// import {mount} from 'enzyme/build';
import tools from '../modules/tools'
//import { debug } from 'request';

// Enzyme.configure({ adapter: new EnzymeAdapter() });

const setup = (props={}) => {
  return shallow(<Relay { ...props }/>)
}

export const findByTestAttr = (wrapper, val) => {
  return wrapper.find(`[data-test="${val}"]`);
}

test('numberWithCommas of 1000', () => {
  expect(tools.numberWithCommas(1000)).toBe('1,000');
})

it('renders without crashing', () => {
   const div = document.createElement('div');
   ReactDOM.render(<Relay />, div);
   ReactDOM.unmountComponentAtNode(div);
});


// describe('Button', () => {
//   it('should call the update pin prop when click is simulated', () => {
//     const updatePinClick = sinon.spy();
//     const wrapper = shallow(<Relay handleClick={updatePinClick} live={true} />);
//     const butt = wrapper.find('#link-id');
//     console.log(butt.debug());
//      butt.prop('onClick')();
//     //expect(updatePinClick).to.have.property('callCount', 1);
//     expect(updatePinClick.calledWith(1)).to.equal(true);
//   });
// })

// test('it calls li click', () => {
//   const mockCallBack = jest.fn();
//   const wrapper = shallow(<Relay onClickFn={mockCallBack} live={true} />);
//   const clickable = findByTestAttr(wrapper, 'component-click').childAt(0);
//   wrapper.find('#link-id').simulate('click');
//   console.log(clickable.debug());
//   //clickable.simulate('click');
//   expect(mockCallBack.mock.calls.length).toEqual(1);

// });

test('App renders Div and not the Loading', () => {
  const wrapper = setup({live: true});
  const component = wrapper.find('#link-id');  
  const loading = wrapper.find('#loader');
  expect(component.length).toBe(1);
  expect(loading.length).toBe(0);
});