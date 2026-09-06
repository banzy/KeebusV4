export default (state = {}, action) => {

  const types = {
    'SET_ACIVE_UNIT': {
      result: action.payload
    },
    'SIMPLE_ACTION': {
      result: action.payload
    },
    'SET_OBJECT': {
      result: action.payload
    },
    'GET_OBJECT': {
      result: action.payload
    },
    'COMPLEX_ACTION': {
      result: action.payload
    },
    'ADD_POST': {
    result: action.payload }
  }
  //console.log(action.type, types[action.type] )
  return types[action.type] || state

  // switch (action.type) {

  //   case 'SET_ACIVE_UNIT': 
  //    return { 
  //      payload: action.payload 
  //   }
  //   case 'SET_OBJECT': return {
  //     result: action.payload
  //   }
  //   case 'GET_OBJECT': return {
  //     result: action.payload
  //   }
  //   case 'SIMPLE_ACTION':
  //     return {
  //       result: action.payload
  //     }
  //   case 'COMPLEX_ACTION':
  //     return {
  //       result: action.payload
  //     }
  //   default:
  //     return state
  // }
 
}
