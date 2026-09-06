import React from "react";
import { createStore, useStore } from "react-context-hook";


function App() {
  const [count, setCount, deleteCount] = useStore("count", 0);
  return (
    <div className="App">
      <button onClick={() => setCount(count - 1)}>Decrement - </button>
      <span className="count">{count}</span>
      <button onClick={() => setCount(count + 1)}>Increment + </button>
      <button onClick={() => deleteCount()}>Delete "count" from store</button>
    </div>
  );
}


const initialValue = {
  count: 10
};
export default AppWithStore = createStore(App, initialValue);

