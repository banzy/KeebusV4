import React from 'react';
// import Loadable from 'react-loadable';
// import Config from './views/components/config';
// import DashboardContainer from './containers/Dashboard'

const Forms = React.lazy(() => import('./views/Forms'));
//const Power = React.lazy(() => import('./views/Power'));
const Setup = React.lazy(() => import('./views/Setup'));
const Settings = React.lazy(() => import('./views/Settings'));
const Intelligence = React.lazy(() => import('./views/Intelligence/Intelligence'));
const Sim = React.lazy(() => import('./views/Sim'));
const Api = React.lazy(() => import('./views/Api'));
const Dashboard = React.lazy(() => import('./views/Dashboard'));
const Calendar = React.lazy(() => import('./views/Calendar'));
const Historical = React.lazy(() => import('./views/Historical'));
const Events = React.lazy(() => import('./views/Events'));
const Stops = React.lazy(() => import('./views/Stops'));
const Units = React.lazy(() => import('./views/Units'));

// https://github.com/ReactTraining/react-router/tree/master/packages/react-router-config

export default [
  { path: '/intelligence', name: 'Production questions', component: Intelligence },
  { path: '/dashboard', name: 'Dashboard', component: Dashboard },
  { path: '/forms', name: 'Forms', component: Forms },
  { path: '/settings', name: 'Settings', component: Settings },
  { path: '/calendar', name: 'Calendar', component: Calendar },
  { path: '/historical', name: 'Historical', component: Historical },
  { path: '/events', name: 'Events', component: Events },
  { path: '/stops', name: 'Stops', component: Stops },
  { path: '/units', name: 'Units', component: Units },
  // { path: '/power', name: 'Power', component: Power },
  { path: '/setup', name: 'Setup', component: Setup },
  { path: '/sim', name: 'Sim', component: Sim },
  { path: '/api', name: 'Api', component: Api },
]
