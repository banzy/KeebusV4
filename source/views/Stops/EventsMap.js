import React, { useState, useEffect } from 'react';
import { Row, Col } from 'reactstrap';
import PropTypes from "prop-types";
import tools from '../modules/tools';

const EventRow = props => {

    const [completeReads, setCompleteReads] = useState([]);

    const {evt,widgets} = props;
    function isodatetoEpoch(isodate){
        return new Date(isodate).getTime()/1000
    }
     useEffect(() => {
        props.ran && setterComplete()
     },[props.ran]);  // eslint-disable-line react-hooks/exhaustive-deps

    function setterComplete(){
        const complete = [];
        Object.entries(evt.fullreads || {}).forEach(([key, value]) => { 
            const {name, units, scale} = widgets[key] || {};
            complete.push({k: key, v:value,name: name || '', units: units || '', scale: scale || 1 })
        })
        setCompleteReads(complete)
    }

    function handleClick(e){
        const existShow = document.getElementById(e).classList.contains("show");
        existShow ? document.getElementById(e).classList.remove("show") : document.getElementById(e).classList.add("show");
        document.getElementById(`rwp_${e}`).classList.add("active");
        setterComplete()
    }
    
     function mapCompleteReads(){    
        return completeReads.map((c,i) => (c.name && c.v) ? <Col sm='4' key={i}><b>{c.name}</b>={c.v/c.scale}{c.units}</Col> : null)
     }

    return <div>
            <Row className='rowtopen' onClick={()=> handleClick(props.k)} style={{cursor: 'pointer', borderBottom: '0.5px solid rgba(220, 220, 220, 0.1)'}} id={`rwp_${props.k}`}>
                <Col xs='12' sm='3' className="eventsRound" style={{textAlign: 'center',fontSize: '.9em'}}><span>{tools.timeConverter(isodatetoEpoch(evt.idTime))}</span></Col>
                <Col xs='0' sm='1'></Col>
                <Col style={{textAlign: 'left', cursor: 'pointer'}}>{evt.msg}</Col>
                { evt.reads[0] && <Col sm='3' xs='5'>{evt.reads[0].k} = {evt.reads[0].v} <span className="small">{evt.unit}</span></Col> }
            </Row>
            <Row className='extraReads hidden' id={props.k}>
                    {mapCompleteReads()} 
            </Row>
        </div>
}

EventRow.propTypes = {
    evt: PropTypes.shape({ 
        reads: PropTypes.arrayOf(PropTypes.shape({
            msg: PropTypes.string,
            idTime: PropTypes.string
         })
        )
    }).isRequired,
    widgets: PropTypes.object 
}

const EventMap = props => {
    if (props.events!==null) {
        return (props.events[0]) ? props.events.map((event,k) => <EventRow key={k} ran={props.ran} widgets={props.widgets} k={k} evt={event} />) 
            : <div style={{textAlign:'center', padding: '40px'}}>No events registered for this unit.</div>
    } else {
        return null
    }
}

export default EventMap