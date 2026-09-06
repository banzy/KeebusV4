import React from 'react';
import { useScreenWidth, HookContext } from './hooks';

export const screewHOC = Component => {
  return props => {
    const screenWidth = useScreenWidth();
    return <Component width={screenWidth} {...props} />
  }
}

export const contextHOC = Component => {
  return props => {
    const globalObj = HookContext();
    return <Component global={globalObj} {...props} />
  }
}

//HOC hooks to classes
// https://infinum.com/the-capsized-eight/how-to-use-react-hooks-in-class-components

//Context
// https://www.savaslabs.com/blog/using-react-global-state-hooks-and-context