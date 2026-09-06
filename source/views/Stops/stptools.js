import tools from '../modules/tools';

const stptools = {
  c: 0,
  lastUpdateTimestamp: 0,
  extendPerformance: function (perform, microthr = 4) {
    delete perform.onWorkonly;
    perform.mergtimed = [];
    const tmstart = perform.tmstart / 1000;
    for (let i = 0; i < perform.merged.length; i++) {
      perform.merged[i] = perform.merged[i] > 0 ? 1 : 0;
      perform.mergtimed.push([tmstart + i * 60, perform.merged[i]]);
    }
    perform.merged = perform.merged[0]
      ? this.filterMicroStops([...perform.merged], microthr)
      : [];
  },
  filterMicroStops: (array = [], microthr = 3) => {
    const filteredArray = [];

    let zeroCount = 0;
    for (let i = 0; i < array.length; i++) {
      if (array[i] === 0) {
        zeroCount++;
      } else {
        if (zeroCount > 0 && zeroCount < microthr) {
          for (let j = 0; j < zeroCount; j++) {
            filteredArray.push(1);
          }
        } else if (zeroCount >= microthr) {
          for (let j = 0; j < zeroCount; j++) {
            filteredArray.push(0);
          }
        }
        zeroCount = 0;
        filteredArray.push(array[i]);
      }
    }
    if (zeroCount > 0) {
      if (zeroCount < microthr) {
        for (let j = 0; j < zeroCount; j++) {
          filteredArray.push(1);
        }
      } else {
        for (let j = 0; j < zeroCount; j++) {
          filteredArray.push(0);
        }
      }
    }
    return filteredArray;
  },
  objectIdToTimestamp: (objectIdStr) => {
    const timestampHex = objectIdStr.substring(0, 8);
    const timestamp = parseInt(timestampHex, 16);
    return new Date(timestamp * 1000);
  },
  splitArrayByZeros: (inputArray, summary = true) => {
    const zeroGroups = [];
    let currentGroup = [];
    inputArray.forEach((v) => {
      if (v[1] === 0) {
        currentGroup.push(v);
      } else {
        if (currentGroup.length > 0) {
          zeroGroups.push(currentGroup);
          currentGroup = [];
        }
      }
    });
    // be sure that last one gets in
    if (currentGroup.length > 0) {
      zeroGroups.push(currentGroup);
    }
    const blocks = zeroGroups.map((block) => {
      const start = block[0][0];
      const finish = block[block.length - 1][0];
      return [start, finish, finish - start];
    });
    return summary ? blocks : zeroGroups;
  },
  addTimearr: (arr, start = 0, inc = 60) => {
    return arr.map((a, n) => [start + inc * n, a]);
  },
  getTimePeriods: (hour, dayspast = 0) => {
    const startLine = hour >= 14 ? (hour >= 22 ? 22 : 14) : hour < 6 ? 22 : 6;
    let daycorrector = 0;
    let startTimeHour, endTimeHour;

    if (hour >= 6 && hour < 14) {
      // Morning shift (6-14)
      startTimeHour = 5;
      endTimeHour = 15;
    } else if (hour >= 14 && hour < 22) {
      // Afternoon shift (14-22)
      startTimeHour = 13;
      endTimeHour = 23;
    } else {
      // Night shift (22-6)
      if (hour >= 22) {
        // Current time is 22:00-23:59
        startTimeHour = 21;
        endTimeHour = 7; // Extended to 7 to ensure we capture the full shift
        daycorrector = 0; // We're looking at today's start of shift
      } else {
        // Current time is 00:00-06:00
        startTimeHour = 21;
        endTimeHour = 7; // Extended to 7 to ensure we capture the full shift
        daycorrector = -1; // We're looking at yesterday's start of shift
      }
    }

    if (process.env.NODE_ENV !== 'production') console.log('Time period calculation:', {
      hour,
      startTimeHour,
      endTimeHour,
      daycorrector,
      startLine,
    });

    const b_tm =
      tools.epochAthisHMtime(
        `${endTimeHour}:00`,
        startTimeHour > endTimeHour ? 1 + daycorrector : daycorrector
      ) -
      dayspast * 86400000;

    const a_tm =
      tools.epochAthisHMtime(`${startTimeHour}:00`, daycorrector) -
      dayspast * 86400000;

    if (process.env.NODE_ENV !== 'production') console.log('Calculated time period:', {
      start: new Date(a_tm).toLocaleString(),
      end: new Date(b_tm).toLocaleString(),
    });

    return { a_tm, b_tm, startTimeHour, endTimeHour, startLine };
  },
  getKeysFromObject: (input) => {
    const keys = input.reduce((acc, curr) => {
      return [...acc, ...Object.keys(curr)];
    }, []);
    return [...new Set(keys)];
  },
  passedElapsedTimestamp: function () {
    // console.log('Object context (this):', this);
    const currentTime = Date.now();
    const elapsedTime = 6e4 * 30;
    const timeDifference = currentTime - this.lastUpdateTimestamp;
    if (timeDifference > elapsedTime) {
      this.lastUpdateTimestamp = currentTime;
      console.log(
        'Elapsed Time updated:',
        new Date(this.lastUpdateTimestamp).toLocaleString()
      );
      return true;
    }
    console.log('Still elapsed for SAP_tipos_inc');
    return false;
  },
};

export default stptools;
