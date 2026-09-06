import { createStore, applyMiddleware, compose } from 'redux';
import thunk from 'redux-thunk';
import rootReducer from './reducers/rootReducer';
// import { composeWithDevTools } from 'redux-devtools-extension';

const composeEnhancers = window.__REDUX_DEVTOOLS_EXTENSION_COMPOSE__ || compose;

export default function store(initialState={}) {
  return createStore(
    rootReducer, composeEnhancers( applyMiddleware(thunk) ))
}

// import { createStore } from "redux";
// import rootReducer from './reducers/rootReducer';

// export default function configureStore(initialState={}) {
//   return createStore(rootReducer)
// }
