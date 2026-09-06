import 'react-app-polyfill/ie9'; // For IE 9-11 support
import 'react-app-polyfill/ie11'; // For IE 11 support
// import './polyfill'
import React from 'react';
import ReactDOM from 'react-dom';
import { Provider } from 'react-redux'
// import { applyMiddleware } from 'redux';
import store from './store';
// import * as Sentry from "@sentry/react";
// import { Integrations } from "@sentry/tracing";
//import './index.css';
import App from './App'; 
import "./theme.css";
import registerServiceWorker from './registerServiceWorker';

// Sentry.init({
//     dsn: "https://04f3273955994d939bd4b5f15543009d@o1002103.ingest.sentry.io/5962207",
//     integrations: [new Integrations.BrowserTracing()],
  
//     // Set tracesSampleRate to 1.0 to capture 100%
//     // of transactions for performance monitoring.
//     // We recommend adjusting this value in production
//     tracesSampleRate: 1.0,
//   });
  

ReactDOM.render(
     <Provider store={store()}>
      <App />
     </Provider>,
    document.getElementById('root')
)
registerServiceWorker();