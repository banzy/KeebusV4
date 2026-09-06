import React from 'react';
import { useFetch, useAxios } from './hooks';
import Config from './config';

var obj = {
    collection: 'units',
    query: { type: "energy" }, 
    projection: {_id:0},
    sort: {idUnit : 1}
  }

const objHooks = {
    Joke: () => {
     const { setup, punchline } = useFetch('https://official-joke-api.appspot.com/jokes/random','',{});
     return (
       <div>
         <h3>Joke of the session</h3>
         <p>{setup}</p>
         <p><em>{punchline}</em></p>
       </div>
     )
    },
    Api: () => {
        let vals = null;
        const { idTime, reads } = useFetch('https://api.keebus.com/read/?unit=110100001&param=CN1','',[]);
        console.log('idTime::::',idTime);
        if (reads!==undefined) vals = reads[0];
        return ( 
        <div>
            <h3>API</h3>
            <p>{JSON.stringify(reads)}</p>
            { (vals!==null) ? <div>{vals.k} --- {vals.v}</div> : '' }
        </div>
        )
    },
    ListUnits: () => {
        const { data } = useAxios(`${Config.serverURL}/getrecordsMap`,obj,{});
        return (
          <div>
            <h3>Units</h3>
            <p>{JSON.stringify(data)}</p>
          </div>
        )
       }
}
  
 export default objHooks; 