import { combineReducers } from 'redux';
import simple from './simple';
import posts from './postReducer';

export default combineReducers({
    simple,
    posts
})