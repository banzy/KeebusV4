import { useState, useEffect, useContext } from 'react';
// import axios from 'axios';
import AppContext from './AppContext';

// export const useFetch = (url,query='', initialValue) => {
//   const [result, setResult] = useState(initialValue);
//   useEffect(() => {
//     fetch(url + query)
//       .then(response => response.json())
//       .then(json => setResult(json));
//   },[]);
//   return result;
// }

// export const useAxios = (url,query='',initialValue) => {
//   const [result, setResult] = useState(initialValue);
//   useEffect(() => {
//     axios.post(url, query)
//     .then(json => {
//       setResult(json)
//       // console.log('JSON: ',json.data);
//     })
//     .catch(function (error) {
//       console.log(error);
//     })

//   },[]);
//   return result;
// }

export function HookContext(){ return useContext(AppContext) }

export function useScreenWidth() {
  const [width, setWidth] = useState(window.innerWidth);

  useEffect(() => {
    const handler = (event) => {
      setWidth(event.target.innerWidth)
    }
    window.addEventListener('resize', handler);
    return () => {
      window.removeEventListener('resize', handler)
    }
  }, [])

  return width
}


export const useInput = (initialValue = '') => {
  const [value, setValue] = useState(initialValue);
  const handleChange = (currentValue) => {
    setValue(currentValue)
  }
  return [value, handleChange]
}

// export const useDynamicTransition = ({ increment, delay, length }) => {
//   const [index, setIndex] = useState(0);

//   useEffect(() => {
//     const interval = setInterval(() => {
//       setIndex(storedIndex => {
//         return (storedIndex+increment)%length;
//       })
//     }, delay);

//     return () => clearInterval(interval);
//   }, [delay, increment]);
 
//   return index;
// }