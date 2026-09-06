import React from 'react';
import Config from '../components/config';

 const Loader = (props) => <div style={{height: '70px', paddingTop:'20px', paddingBottom:'20px'}} 
    className='microGif'><img alt="gif" src={`/assets/gif/${props.gif}`}/></div>;

 Loader.defaultProps = {
    gif: Config.onwhitegif 
 }

 export default Loader;