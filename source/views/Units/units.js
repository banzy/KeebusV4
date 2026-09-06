import React, { useReducer } from 'react';
import 'react-toastify/dist/ReactToastify.css';
import UnitsContext from './unitsContext';
import NewUnit from './newUnit';
import Selector from './selecUnit';

//single object
// function reducer(state,obj) {
//   return {...obj}
// }  

//multiple objects
function reducer(state,obj) {
  return {...state,...obj}
}

export default () => {

  const [objContext, setObjContext] = useReducer(reducer, {n:0} );

  function tester(e){ alert(e) }

  return (
    <UnitsContext.Provider value={ {objContext, setObjContext} }>
        <div className='unitsWrapper'>
          <Selector />
          <NewUnit test={tester} /> 
        </div>
    </UnitsContext.Provider>
  )
}