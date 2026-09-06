
import React, {useState} from "react";
import "react-dates/initialize";
import { DateRangePicker } from "react-dates";
import "react-dates/lib/css/_datepicker.css";

export default (props) => {

    const [startDate, setStartDate] = useState(null);
    const [endDate, setEndDate] = useState(null);
  //  const [endDateFormatted, setEndDateFormatted] = useState(null);
 //  const [startDateFormatted, setStartDateFormatted] = useState(null);
    const [focusedInput,setFocusedInput] = useState(null);

    function handleDateChange(start, end) {
        setStartDate(start);
        setEndDate(end)
        // if (start != null) setStartDateFormatted(start.format("D-MM-Y"))
        // if (end != null) setEndDateFormatted(end.format("D-MM-Y"))
        if (start && end)  props.onChangeDate({startDate: start.valueOf(), endDate: end.valueOf()})
    }

    return (
      <>
        <DateRangePicker
          startDate={startDate}
          startDateId="start_date_id"
          endDate={endDate}
          endDateId="end_date_id"
          isOutsideRange={() => false}
          onDatesChange={({ startDate, endDate }) => handleDateChange(startDate, endDate) }
          focusedInput={focusedInput}
          onFocusChange={(focusedInput) => setFocusedInput(focusedInput)}
        />
      </>
    )

}

// https://medium.com/@achraf.aamri/react-date-range-picker-demo-906d3f0c8190