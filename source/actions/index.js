//import { ADD_POST, DELETE_POST, FETCH_POST } from './types';
import * as types from './types';
import axios from 'axios';

const apiUrl = 'https://api.keebus.com/read/?unit=110010003&param=IL0';
let count = 1;
//var object = [{id: 'user', payload : {a: 1, b:1}}];
//var object = [{id: null}]; //init
//var object = []; //init

export const simpleAction = () => dispatch => {
  dispatch({
    type: types.SIMPLE_ACTION,
    payload: count++
  })
}

// function getPayloadfromId(obj,ref){ 
//   if (ref===undefined || obj===undefined) { return obj } else {   
//        const res = obj.filter(item=> ref===item.id);
//        return res[0]!==undefined ? res[0].payload : res;
//     }
// }

// export const getPayloadfromId = (obj,ref) => { 
//   if (ref===undefined || obj===undefined) { return obj } else {   
//        const res = obj.filter(item=> ref===item.id);
//        return res[0]!==undefined ? res[0].payload : res;
//     }
// }

// function setObjectOper(b){
//     var exist = false;
//     object.forEach(item => { 
//       if (b.id===item.id) {
//           item.payload = b.payload;
//           exist = true 
//       }
//     })
//     if (!exist) object.push(b);
//     return object
// }

// function getObjectOper(ref){
//    if (ref===undefined) { return object } else {
//       return object.filter(item=> ref===item.id)[0];
//    }
// }

export const setObject = (obj) => dispatch => {
  dispatch({
    type: types.SET_OBJECT,
  //  payload: setObjectOper(obj)  //payload: object = obj
    payload: obj  //payload: object = obj
  })
}

export const getObject = (obj) => dispatch => {
  dispatch({
    type: types.GET_OBJECT,
    payload: obj
  })
}

// ok too
// export const setObject = (obj) => {
//   console.log(obj);
//   return dispatch => {
//       dispatch(setttingObject(obj))
//   }
// }

// export const setttingObject = data => {
//   return {
//     type: types.SET_OBJECT,
//     payload: data
//   }
// }


export const complexAction = (e) => {
  console.log(e);
  return dispatch => {
    return axios.get(apiUrl)
    .then(response => {
      dispatch(sendComplex(response.data))
    })
    .catch(error => {
      throw(error);
    })
  }
}

export const sendComplex = data => {
  return {
    type: types.COMPLEX_ACTION,
    payload: data
  }
}

export const createPost = ( param ) => {
  return (dispatch) => {
    return axios.post(`${apiUrl}`, param)
      .then(response => {
        dispatch(createPostSuccess(response.data))
      })
      .catch(error => {
        throw(error);
      })
  }
}

export const createPostSuccess =  (data) => {
  return {
    type: types.ADD_POST,
    payload: {
     _id: data,
    }
  }
}

// export const deletePostSuccess = id => {
//   return {
//     type: types.DELETE_POST,
//     payload: {
//       id
//     }
//   }
// }

// export const deletePost = id => {
//   return (dispatch) => {
//     return axios.get(`${apiUrl}/delete/${id}`)
//       .then(response => {
//         dispatch(deletePostSuccess(response.data))
//       })
//       .catch(error => {
//         throw(error);
//       })
//   }
// }
