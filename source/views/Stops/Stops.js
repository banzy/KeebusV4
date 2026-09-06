import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import { Card, CardHeader, Input } from 'reactstrap';
import axios from 'axios';
import socketIOClient from 'socket.io-client';
import tools from '../modules/tools';
import stptools from './stptools';
import { AppSwitch } from '@coreui/react';
import { ToastContainer, toast } from 'react-toastify';
import Loader from '../modules/Loading';
import 'react-toastify/dist/ReactToastify.css';
import Config from '../components/config';
import StopButton from './components/StopButton';

const HOST = Config.serverURL;
// const LIMIT_EVENTS = 128;
const socket = socketIOClient(Config.socketURL);
const REFRESH_TIME = 5 * 60000;
const MICRO_STOPS_THR_MINS = 3;
const FILTER_MSTOPS = true;
const DAYS_PAST = 0; // warning!!!
const AUTOMATIC_REPORT = true;
const RED_ALERT = false;
const LIMIT_ZERO_BLOCKS = 16;
const NUM_ORDERS_TO_FETCH = 400;
// const Loading = () => <div className='microGif'><img alt="gif" src={`/assets/gif/${Config.minigif}`}/></div>;

const hours = ['06:00', '14:00', '22:00'];

const catcolors = {
  APRO: 'purple',
  CAL: 'orange',
  ENV: 'blue',
  ORG: 'red',
  PAL: 'cyan',
  PROD: 'green',
};

console.log('MICRO_STOPS_THR_MINS', MICRO_STOPS_THR_MINS - 1);

const formatNumber = (value, decimals = 1) => {
  if (value === undefined || value === null || isNaN(value)) {
    return '0';
  }
  const num = Number(value);
  return num.toFixed(decimals);
};

const filterDuplicateEndTimes = (blocks) => {
  const seen = new Set();
  return blocks.filter((block) => {
    const endTime = `${block.timeblock[1]}-${block.to}`;
    if (seen.has(endTime)) {
      return false;
    }
    seen.add(endTime);
    return true;
  });
};

// Defined at module scope so its type is stable across renders; defining it
// inside Stops created a new component type every render, defeating React.memo
// and remounting the chart on each update.
const CreateLines = React.memo(({ performdata = {} }) => {
  const { startLine } = stptools.getTimePeriods(tools.hourFromEpoch());
  return (
    <div className="arrlines">
      {tools.arrBarLines(performdata.arrlines, 10)}
      <div className="horizontal-row">
        {Array.from({ length: 11 }, (_, index) => (
          <span key={index}>{(startLine + index - 1) % 24}</span>
        ))}
      </div>
    </div>
  );
});

const Stops = () => {
  const user = JSON.parse(sessionStorage.getItem('user'));
  const token = user ? user.token : null;
  const [activeLine, setActiveLine] = useState(user?.line);
  const [liveStop, setLiveStop] = useState(false);
  const [orders, setOrders] = useState({ normaStatus: [] });
  const [performance, setPerformance] = useState({ arrlines: [], merged: [] });
  const [activeCat, setActiveCat] = useState(null);
  const [activeSubCat, setActiveSubCat] = useState([]);
  const [zeroblocks, setZeroblocks] = useState([]);
  const [zeroblocksFull, setZeroblocksFull] = useState([]);
  const [activeBlocks, setActiveBlocks] = useState([]);
  const [message, setMessage] = useState('');
  const [groups, setGroups] = useState([]);
  const [groupsCats, setGroupsCats] = useState([]);
  const [error, setError] = useState(null);
  const [zeroLive, setZeroLive] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [showShiftZeros, setShowShiftZeros] = useState(true);
  const [showReported, setShowReported] = useState(true);
  const [allreported, setAllreported] = useState(false);

  // Refs for request deduplication and cancellation
  const isLoadingRef = useRef(false);
  const abortControllerRef = useRef(null);
  const activeLineRef = useRef(activeLine);
  const isFetchingCategoriesRef = useRef(false);

  // Keep activeLineRef in sync with activeLine state
  useEffect(() => {
    activeLineRef.current = activeLine;
  }, [activeLine]);

  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } else {
      delete axios.defaults.headers.common['Authorization'];
    }
  }, [token]);

  const handleMessageChange = useCallback((event) => {
    if (event && event.target) {
      setMessage(event.target.value);
    } else if (typeof event === 'string') {
      setMessage(event);
    }
  }, []);

  useEffect(() => {
    const interceptor = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response && error.response.status === 401) {
          handleUnauthorized();
        }
        return Promise.reject(error);
      },
    );

    return () => {
      axios.interceptors.response.eject(interceptor);
    };
  }, []);

  useEffect(() => {
    const handleStopsReturn = (data) => {
      console.log('Received message from server:', data);
      // Use ref to get current activeLine without re-registering listener
      if (activeLineRef.current === data.line) mainActions();
    };

    socket.on('stopsreturn', handleStopsReturn);
    const intervalId = setInterval(() => {
      !activeBlocks[0] && mainActions();
    }, REFRESH_TIME);

    return () => {
      socket.off('stopsreturn', handleStopsReturn);
      clearInterval(intervalId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Cancel any pending requests when line changes
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    mainActions();
    resetSubcat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLine]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      // Cancel any pending requests on unmount
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      isLoadingRef.current = false;
    };
  }, []);

  useEffect(() => {
    const reported = zeroblocks.every((bk) => bk.reported);
    const lastzblock = zeroblocks[zeroblocks.length - 1];
    setAllreported(reported);
    if (
      AUTOMATIC_REPORT &&
      orders.status &&
      orders.status !== 'processing' &&
      lastzblock &&
      !lastzblock.reported
    ) {
      console.log('::: automatic SAPREPORTED');
      actionReported('SAPREPORTED', lastzblock, (err, result) => {
        err ? console.error('Error:', err) : console.log('Result:', result);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zeroblocks]);

  useEffect(() => {
    setZeroLive(liveStop);
  }, [liveStop]);

  // Only rebuild the chart element when performance data changes
  const memoizedCreateLines = useMemo(
    () => <CreateLines performdata={performance} />,
    [performance],
  );

  // Memoize filtered zeroblocks to prevent recalculation on every render
  const filteredZeroblocks = useMemo(
    () => filterDuplicateEndTimes(zeroblocks),
    [zeroblocks],
  );

  // Memoize event handlers to prevent unnecessary re-renders
  const toggleChecked = useCallback((index, reported) => {
    if (reported) return;
    let somechecked = false;
    setZeroblocks((updatedbuttons) => {
      const newButtons = [...updatedbuttons];
      const newActives = [];
      newButtons.forEach((btn) => {
        if (btn.id === index) {
          btn.checked = !btn.checked;
          if (btn.checked) {
            somechecked = true;
          }
        }
        if (btn.checked) {
          newActives.push(btn);
        }
      });
      setActiveBlocks(newActives);
      if (somechecked === false) {
        setActiveSubCat([]);
        setActiveCat(null);
      }
      return newButtons;
    });
  }, []);

  const moveLeft = useCallback(() => {
    setZeroblocks((prevButtons) => [
      prevButtons[prevButtons.length - 1],
      ...prevButtons.slice(0, -1),
    ]);
  }, []);

  const moveRight = useCallback(() => {
    setZeroblocks((prevButtons) => [...prevButtons.slice(1), prevButtons[0]]);
  }, []);

  const handleCat = useCallback(
    (cat) => {
      setActiveCat((currentCat) => {
        if (
          currentCat &&
          tools.getObjectKey(cat) === tools.getObjectKey(currentCat)
        ) {
          setActiveSubCat([]);
          return null;
        } else {
          const subcats = tools.vectorFromObjectsKey(groupsCats, cat);
          setActiveSubCat(subcats[0]);
          return cat;
        }
      });
    },
    [groupsCats],
  );

  const handleUnauthorized = () => {
    sessionStorage.clear();
    window.location.href = '/login';
  };

  if (!token) {
    handleUnauthorized();
    return null;
  }

  let activeUnit = []; //JSON.parse(sessionStorage.getItem('activeUnit'));
  if (user && user.line) {
    activeUnit[0] = tools.unitsLines[user.line].unit;
  }

  async function axsPoster(obj) {
    return axios
      .post(`${Config.serverURL}/apigraph`, obj)
      .then((res) => res.data)
      .catch((error) => {
        return error;
      });
  }

  const getRecords = async (
    line,
    limit = 500,
    dayspast = DAYS_PAST,
    customPeriods = null,
  ) => {
    //  ['06:00', '14:00', '22:00']
    const { a_tm, b_tm } =
      customPeriods || stptools.getTimePeriods(tools.hourFromEpoch());
    const lte = tools.objectIdFromEpoch(b_tm);
    const gte = tools.objectIdFromEpoch(a_tm);
    const obj = {
      line,
      a: lte.substring(0, 8), // start b
      b: gte.substring(0, 8), // end a
      limit,
      seconds: true,
    };
    const response = await axsPoster(obj);
    // axsPoster resolves to the error object on failure, so dataset may be missing
    const dataset =
      response && Array.isArray(response.dataset) ? response.dataset : [];

    if (
      dataset.length > 4 &&
      dataset[dataset.length - 1][1] - dataset[dataset.length - 4][1] !== 0
    ) {
      setLiveStop(
        dataset[dataset.length - 1][1] - dataset[dataset.length - 8][1] === 0,
      );
    }
    for (let i = 0; i < dataset.length; i++) {
      dataset[i][0] = dataset[i][0] * 1000;
    }
    return dataset || [];
  };

  const getOrdersPerformData = async (line, points, customPeriods = null) => {
    console.log('line', line);
    const data = await getRecords(line, points, DAYS_PAST, customPeriods);
    const perform = tools.counterPerformance(data, false) || {
      arrlines: [],
      merged: [],
    };
    // console.log('perform ::',perform)
    const pastMax = tools.epochAthisHMtimePastDays('01:00', 4);
    const pastMin = pastMax - 120 * 60000; //120 mins
    const ods = (await parseOrders(line, pastMin)) || { normaStatus: [] };
    //console.log('orders: ----------------',ods)
    perform.merged =
      perform.arrlines && orders.normaStatus
        ? perform.arrlines.map((b, i) =>
            b === 0 ? (ods.normaStatus[i] > 1 ? ods.normaStatus[i] : 0) : b,
          )
        : [];
    stptools.extendPerformance(perform, 5);
    return { data, perform, ods };
  };

  const isZeroLive = () =>
    zeroblocks[0] &&
    zeroblocks[zeroblocks.length - 1].timeblock[1] === performance.tmend / 1000;

  const mainActions = async () => {
    // Prevent duplicate concurrent calls
    if (isLoadingRef.current) {
      return;
    }

    // Cancel any previous request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    // Create new AbortController for this request
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;
    isLoadingRef.current = true;

    try {
      // Parallelize independent API calls for better performance
      const [performData, zeroblocksreported] = await Promise.all([
        getOrdersPerformData(activeLine, NUM_ORDERS_TO_FETCH),
        getZeroBlocksDB(activeLine),
      ]);

      // Check if request was aborted
      if (signal.aborted) {
        return;
      }

      const { perform, ods } = performData;
      const { updatedperform, blocks } = adjustPerformance(
        perform,
        MICRO_STOPS_THR_MINS,
        FILTER_MSTOPS,
      );

      // Check again before state updates
      if (signal.aborted) {
        return;
      }

      setOrders(ods);
      setPerformance(updatedperform);
      // Always try to get categories - caching will handle frequency control
      getCategories(activeLine);

      const zblocks = blocks.map((block, i) => {
        const isReported = zeroblocksreported.some(
          (zb) => block[0] === zb.from,
        );
        const auto_reported = zeroblocksreported.some(
          (zb) => block[0] === zb.from && zb.subcat === 'SAPREPORTED',
        );
        return {
          id: i + 1,
          duration: block[2] / 60,
          from: `${tools.xcd(block[0])}`,
          to: `${tools.xcd(block[1])}`,
          checked: isReported,
          reported: isReported,
          timeblock: block,
          auto_reported,
        };
      });
      console.log('zblocks ============================', zblocks);
      setZeroblocks(filterBlocksOnShift(zblocks));
      setZeroblocksFull(zblocks);
    } catch (error) {
      // Only log if not aborted
      if (!signal.aborted) {
        console.error('Error in mainActions:', error);
      }
    } finally {
      isLoadingRef.current = false;
    }
  };

  const getCategories = async (line) => {
    // Prevent concurrent requests for the same data
    if (isFetchingCategoriesRef.current) {
      return;
    }

    // Cache key for sessionStorage
    const cacheKey = `SAP_categories_${line}`;

    // Try to get cached data from sessionStorage
    try {
      const cachedStr = sessionStorage.getItem(cacheKey);
      if (cachedStr) {
        const cached = JSON.parse(cachedStr);
        // Check if cached data is still valid (1 hour = 3600000ms)
        if (
          cached &&
          cached.timestamp &&
          cached.groups &&
          cached.groupsCats &&
          Array.isArray(cached.groups) &&
          Array.isArray(cached.groupsCats) &&
          Date.now() - cached.timestamp < 3600000
        ) {
          setGroups(cached.groups);
          setGroupsCats(cached.groupsCats);
          // console.log('stops categories', cached.groupsCats);
          return;
        }
      }
    } catch (e) {
      console.warn('Error reading categories cache:', e);
    }

    // Mark as fetching to prevent race conditions
    isFetchingCategoriesRef.current = true;

    const config = {
      method: 'post',
      url: `${HOST}/SAP_tipos_inc`,
      data: { line },
    };

    const fetchWithRetry = async (config, retries = 2) => {
      for (let i = 0; i < retries; i++) {
        try {
          const response = await axios.request(config);
          return response.data;
        } catch (error) {
          if (i < retries - 1) {
            const randomDelay =
              Math.floor(Math.random() * (6000 - 3000 + 1)) + 3000; // Random delay between 3000ms and 6000ms
            await new Promise((resolve) => setTimeout(resolve, randomDelay));
          } else {
            throw error; // Rethrow the error if all retries fail
          }
        }
      }
    };

    try {
      const response = await fetchWithRetry(config);

      const cats = response?.data;
      const tokenStatus = response?.tokenStatus;

      if (tokenStatus?.expired) {
        handleUnauthorized();
        return;
      }

      if (cats && !cats.error) {
        const groups = tools.vectorFromObjectsKey(cats, 'grupo');
        const groupsCats = groups.map((group) => {
          return { [group]: cats.filter((ft) => group === ft.grupo) };
        });

        // Validate data before caching
        if (Array.isArray(groups) && Array.isArray(groupsCats)) {
          // Store with timestamp in sessionStorage
          const cachedData = {
            groups,
            groupsCats,
            timestamp: Date.now(),
          };

          try {
            sessionStorage.setItem(cacheKey, JSON.stringify(cachedData));
          } catch (e) {
            console.warn('Error saving categories cache:', e);
          }

          setGroups(groups);
          setGroupsCats(groupsCats);
          console.log('stops categories', groupsCats);
        } else {
          console.error('Invalid SAP categories data structure:', {
            groups,
            groupsCats,
          });
          setError('Invalid data structure from SAP');
        }
      } else {
        console.log(cats?.error || 'Unknown SAP error');
        setError(cats?.error || 'SAP_ERROR');
      }
    } catch (error) {
      console.error('Failed to fetch SAP categories:', error);
      // Don't block the UI - let users work with cached data or loading state
    } finally {
      isFetchingCategoriesRef.current = false;
    }
  };

  function adjustPerformance(performdata, THR, filtermicrostops) {
    let blocks = filtermicrostops
      ? stptools.filterMicroStops(performdata.arrlines, THR)
      : performdata.arrlines;
    const updatedperform = { ...performdata, arrlines: blocks };

    blocks = stptools.splitArrayByZeros(
      stptools.addTimearr(blocks, performdata.tmstart / 1000),
    );
    return { updatedperform, blocks };
  }

  function resetSubcat() {
    setActiveCat(null);
    setMessage('');
    setActiveSubCat([]);
  }

  const parseOrders = async (line, b, a = Date.now()) => {
    let ods = null;
    await tools.getAPIorder(line, b, a, 'all', (data) => {
      const dt = { ...data };
      // console.log('data',data)
      dt.normaStatus = tools.arrayToVector(dt.normaStatus, 1);
      ods = dt;
    });
    return ods;
  };

  const getZeroBlocksDB = async (activeline, limit = LIMIT_ZERO_BLOCKS) => {
    const obj = {
      collection: 'linestops_010',
      query: { line: activeline },
      projection: { _id: 0 },
      sort: { _id: -1 },
      limit,
    };
    const records = await axios
      .post(`${Config.serverURL}/getrecordsMap`, obj)
      .then((res) => res.data)
      .catch((err) => console.log(err));
    return records || [];
  };

  const actionsReported = async (subcat) => {
    setProcessing(true);
    for (const block of activeBlocks) {
      await actionReported(subcat, block);
      await tools.delayPromised(700);
    }
    setAllreported(zeroblocks.every((bk) => bk.reported));
    socket.emit('stopsaction', { line: activeLine, subcat });
  };

  const postIncidence = async (
    motive = '',
    tmstart = 0,
    tmend = 0,
    stopdata = {},
  ) => {
    const config = {
      method: 'post',
      url: `${HOST}/SAP_crea_ticket`,
      data: {
        ref:
          orders && orders.orders && orders.orders[0]
            ? parseInt(orders.orders[0].ref)
            : 0,
        line: activeLine,
        comment: message,
        motive,
        tmstart,
        tmend,
        stopdata,
      },
    };

    const fetchWithRetry = async (cfg, retries = 3) => {
      let lastErr = null;
      for (let i = 0; i < retries; i++) {
        try {
          return await axios.request(cfg);
        } catch (error) {
          lastErr = error;
          if (i < retries - 1) {
            const jitter = 500 + Math.floor(Math.random() * 1000);
            await new Promise((r) => setTimeout(r, (i + 1) * 1000 + jitter));
          }
        }
      }
      throw lastErr;
    };

    try {
      const response = await fetchWithRetry(config, 3);
      if (response.data.error || response.data.ok !== 'X') {
        console.log(response.data.error);
        setError(response.data.error || 'SAP_ERROR');
        return false;
      } else {
        getZeroBlocksDB(activeLine);
        return response.data.createdObject;
      }
    } catch (error) {
      console.error(
        'SAP_crea_ticket failed:',
        error?.code || error?.message || error,
      );
      setError(error?.code || 'NETWORK_ERROR');
      return false;
    }
  };

  const actionReported = async (subcat, block) => {
    const data = {
      line: activeLine,
      time: parseInt(Date.now()),
      date: tools.timeConverterOpts(Date.now(), false),
      from: parseInt(block.timeblock[0]),
      to: parseInt(block.timeblock[1]),
      category: activeCat ? tools.getObjectKey(activeCat) : 0,
      subcat: subcat || 'SAP',
      unit: activeUnit,
      user: user.user,
      role: user.role,
      msg: message,
      stopblock: block,
      kisdd: '0',
      pernr: '0',
      posnr: 0,
      DST: orders.DST,
    };

    if (
      data.stopblock.id === zeroblocks.length - 1 &&
      isZeroLive() &&
      liveStop
    ) {
      data.to = 0;
    } else {
      data.stopblock.reported = true;
      const postedIncRecord = await postIncidence(
        subcat,
        block.timeblock[0],
        block.timeblock[1],
        data,
      );
      if (!postedIncRecord) {
        toast.error(
          <div>
            <span className="titletoast"> </span>Error enviando reporte en:{' '}
            <b>línea {activeLine}</b>
          </div>,
        );
      }
    }
    setActiveBlocks([]);
    resetSubcat();
    setProcessing(false);
  };

  const reftime = () => {
    const currentHour = tools.hourFromEpoch();

    // Special handling for night shift (22:00 - 06:00)
    if (currentHour >= 22 || currentHour < 6) {
      // If we're in the night shift, use 22:00 of the appropriate day
      const dayOffset = currentHour >= 22 ? 0 : -1; // Use same day for 22-23, previous day for 00-06
      return tools.epochAthisHMtime('22:00', dayOffset) / 1000;
    }

    // For other shifts, find the appropriate shift start time
    const foundHour = hours.find((hour) => {
      const timeDiff = (Date.now() - tools.epochAthisHMtime(hour, 0)) / 6e4;
      return timeDiff <= 480 && timeDiff > 0;
    });

    return foundHour ? tools.epochAthisHMtime(foundHour, 0) / 1000 : null;
  };

  // Add logging for validation
  const filterBlocksOnShift = (blocks, customReferenceTime = null) => {
    const referenceTime = customReferenceTime || reftime();
    // Safe check for development mode (won't throw if process is undefined)
    const isDevelopment =
      typeof process !== 'undefined' &&
      process.env &&
      process.env.NODE_ENV === 'development';
    if (isDevelopment) {
      console.log('Shift reference time:', new Date(referenceTime * 1000));
    }

    return referenceTime !== null
      ? blocks.filter((block) => {
          const isIncluded = block.timeblock[1] > referenceTime;
          if (isDevelopment && !isIncluded) {
            console.log(
              'Filtered out block:',
              new Date(block.timeblock[1] * 1000),
            );
          }
          return isIncluded;
        })
      : blocks;
  };

  function toggleReported() {
    setShowReported((p) => !p);
  }

  const zerosShiftOrFull = () => {
    setZeroblocks(
      showShiftZeros ? zeroblocksFull : filterBlocksOnShift(zeroblocksFull),
    );
    setShowShiftZeros((prev) => !prev);
  };

  function handleChangeLine(e) {
    setActiveLine(e.target.value);
  }

  const startTime = '22:00';
  const endTime = '23:59';
  const daysOffset = 0;

  // const testDataFetch = async (startTime, endTime, days = 0) => {
  //   setProcessing(true);
  //   try {
  //     console.log(
  //       'Testing data fetch for period:',
  //       startTime,
  //       'to',
  //       endTime,
  //       'days:',
  //       days,
  //     );

  //     // Create custom periods in the format expected by getRecords
  //     const customPeriods = {
  //       a_tm: tools.epochAthisHMtime(startTime, days) / 1000,
  //       b_tm: tools.epochAthisHMtime(endTime, days) / 1000,
  //     };

  //     // Pass customPeriods to getOrdersPerformData
  //     const performData = await getOrdersPerformData(
  //       activeLine,
  //       NUM_ORDERS_TO_FETCH,
  //       customPeriods,
  //     );
  //     // console.log('zeroblocksreported', zeroblocksreported);

  //     // Filter data points within our time range
  //     const filteredData = performData.data.filter((point) => {
  //       return (
  //         point[0] >= customPeriods.a_tm * 1000 &&
  //         point[0] <= customPeriods.b_tm * 1000
  //       );
  //     });

  //     const dataCount = filteredData.length;

  //     if (dataCount > 0) {
  //       // Calculate time difference between points
  //       const timeDiffs = [];
  //       for (let i = 1; i < filteredData.length; i++) {
  //         timeDiffs.push((filteredData[i][0] - filteredData[i - 1][0]) / 1000); // Convert to seconds
  //       }

  //       // Calculate points per minute
  //       const totalTimeSpan =
  //         (filteredData[dataCount - 1][0] - filteredData[0][0]) / 1000 / 60; // Convert to minutes
  //       const pointsPerMinute = dataCount / totalTimeSpan;

  //       // Create a perform object based on filtered data
  //       const filteredPerform = tools.counterPerformance(
  //         filteredData,
  //         false,
  //       ) || {
  //         arrlines: [],
  //         merged: [],
  //       };

  //       // Use the same performance adjustment as the main app
  //       const { blocks } = adjustPerformance(
  //         filteredPerform,
  //         MICRO_STOPS_THR_MINS,
  //         FILTER_MSTOPS,
  //       );

  //       // Convert blocks to the same format as zeroblocks for consistency
  //       const zblocks = blocks.map((block, i) => {
  //         return {
  //           id: i + 1,
  //           duration: block[2] / 60,
  //           from: `${tools.xcd(block[0])}`,
  //           to: `${tools.xcd(block[1])}`,
  //           timeblock: block,
  //         };
  //       });

  //       // Test both with current reference time and with custom reference time
  //       const filteredZblocks = filterBlocksOnShift(zblocks);
  //       console.log(
  //         'Filtered stops (what users currently see):',
  //         filteredZblocks,
  //       );

  //       // Use the start of the test period as reference time to see what users would have seen then
  //       // const customReferenceTime =
  //       //   tools.epochAthisHMtime(startTime, days) / 1000;
  //       // const filteredZblocksAtTestTime = filterBlocksOnShift(
  //       //   zblocks,
  //       //   customReferenceTime
  //       // );
  //       // console.log(
  //       //   'Filtered stops (what users would have seen at that time):',
  //       //   filteredZblocksAtTestTime
  //       // );

  //       const stats = {
  //         totalPoints: dataCount,
  //         timeSpanMinutes: totalTimeSpan.toFixed(2),
  //         pointsPerMinute: pointsPerMinute.toFixed(2),
  //         firstPoint: new Date(filteredData[0][0]).toLocaleString(),
  //         lastPoint: new Date(filteredData[dataCount - 1][0]).toLocaleString(),
  //         queryPeriod: `${startTime}-${endTime}`,
  //         detectedStops: blocks.length,
  //         stops: zblocks,
  //       };

  //       console.log('Data Point Statistics:', stats);
  //       console.log('Detected stops:', zblocks);

  //       toast.success(
  //         <div>
  //           <span className="titletoast">Data Analysis</span>
  //           <br />
  //           Total Points: {dataCount}
  //           <br />
  //           Time Span: {totalTimeSpan.toFixed(2)} minutes
  //           <br />
  //           Points/Minute: {pointsPerMinute.toFixed(2)}
  //           <br />
  //           Detected Stops: {blocks.length}
  //           <br />
  //           <span className="titletoast">Time Range</span>
  //           <br />
  //           From: {new Date(filteredData[0][0]).toLocaleTimeString()}
  //           <br />
  //           To: {new Date(filteredData[dataCount - 1][0]).toLocaleTimeString()}
  //           <br />
  //         </div>,
  //       );

  //       return stats;
  //     } else {
  //       const errorInfo = {
  //         error: 'No data found in time range',
  //         queryPeriod: `${startTime}-${endTime}`,
  //         line: activeLine,
  //       };
  //       console.log('Data fetch error:', errorInfo);

  //       toast.error(
  //         <div>
  //           <span className="titletoast">Data test failed</span>
  //           <br />
  //           No data found in range {startTime}-{endTime}
  //           <br />
  //           Line: {activeLine}
  //         </div>,
  //       );

  //       return errorInfo;
  //     }
  //   } catch (error) {
  //     console.error('Error in data fetch test:', error);
  //     toast.error(
  //       <div>
  //         <span className="titletoast">Data test error</span>
  //         <br />
  //         {error.message || 'Unknown error occurred'}
  //       </div>,
  //     );
  //     return { error: error.message || 'Unknown error occurred' };
  //   } finally {
  //     setProcessing(false);
  //   }
  // };

  return (
    <div id="stops">
      {/* <div id="logDiv"></div> */}

      <div
        id="popup"
        onClick={() => setZeroLive(false)}
        className={RED_ALERT && zeroLive && !allreported ? '' : 'hidden'}
      >
        <div className="texts">
          <h2>{tools.xcd()}</h2>
          <h1>Communicar parada.</h1>
        </div>
      </div>
      <ToastContainer closeButton={false} hideProgressBar={true} />
      <CardHeader
        className="strech containerflex"
        style={{ paddingBottom: '10px' }}
      >
        <div>
          <span
            className="lines active"
            onClick={() => window.location.reload()}
          >
            {activeLine}
          </span>
        </div>
        {orders.orders && (
          <div className="orderTitle">{orders.orders[0].aliasref}</div>
        )}
        <div style={{ color: liveStop ? 'red' : 'white' }}>
          <h4 title="unidades/min">
            <span style={{ fontSize: '.5em' }}>abs </span>
            {formatNumber(performance.avgSpeedAbsOffset)}
          </h4>
        </div>
        <div style={{ color: liveStop ? 'red' : 'white' }}>
          <h4 title="unidades/min">
            <span style={{ fontSize: '.5em' }}>marcha </span>
            {formatNumber(performance.avgSpeed)}
          </h4>
        </div>
        <div style={{ color: liveStop ? 'red' : 'white' }}>
          <h4 title="unidades/min">
            <span style={{ fontSize: '.5em' }}>instant </span>
            {formatNumber(performance.avgSpeedAbsLastMin)}
          </h4>
        </div>
        <div
          style={{
            marginTop: '10px',
            animationDuration: `${
              formatNumber(performance.avgSpeedAbs) === '0'
                ? 80
                : 80 / Number(formatNumber(performance.avgSpeedAbs))
            }s`,
          }}
          className={`continuous-${liveStop ? 'stop' : 'working'}`}
        ></div>
        <div
          className={`glower ${allreported ? 'off' : ''}`}
          style={{ fontWeight: 'bold' }}
        >
          {allreported ? (
            <span style={{ color: '#61e5ff' }}>todo reportado</span>
          ) : (
            `parada${zeroblocks.length > 1 ? 's' : ''}`
          )}
        </div>
      </CardHeader>

      <CardHeader
        className="strech hzleft"
        style={{ marginTop: '12px', padding: '100px' }}
      >
        {orders.orders && (
          <>
            <div>
              Inicio orden:{' '}
              <b>
                {orders.orders &&
                  orders.orders[0] &&
                  tools.xcd(orders.orders[0].time_start, true, orders.DST + 1)}
              </b>
            </div>
            <div>
              ref: <b>{orders.orders[0].ref}</b>
            </div>
            <div>
              Estado orden: <b>{orders.status_es}</b>
            </div>
            <div>
              Num. elementos: <b>{orders.orders[0].num_items}</b>(
              {orders.orders[0].items_box})
            </div>
            <div>
              Prevista:{' '}
              <b>
                {orders.orders[0].tops_2 !== 0 ? orders.orders[0].tops_2 : '--'}
              </b>
              u/min
            </div>
            {orders.orders[0].tops_2 !== 0 && (
              <div>
                Ratio:{' '}
                <b>
                  {Math.round(
                    (1000 * (performance?.avgSpeedAbs || 0)) /
                      (orders?.orders[0]?.tops_2 || 1),
                  ) / 10}
                </b>
                %
              </div>
            )}
          </>
        )}
      </CardHeader>
      {/* <div style={{fontSize:'11px'}}>{`${user.user} - ${user.line} - ${activeUnit}`}</div>  */}
      <div className="stoplines" style={{ margin: '36px 0 44px 0' }}>
        {memoizedCreateLines}
      </div>
      <div className="toleft linkstops">
        <div style={{ margin: '0 30px 4px 0' }}>
          <span
            style={{ fontSize: '.8em', cursor: 'pointer' }}
            onClick={zerosShiftOrFull}
          >
            todas las paradas
          </span>
          <AppSwitch
            className="mx-2 switch-label"
            size="lg"
            variant="pill"
            color="warning"
            id="zerosShiftOrFull"
            name="zerosShiftOrFull"
            onChange={zerosShiftOrFull}
            checked={!showShiftZeros}
            disabled={
              showShiftZeros && zeroblocks[0] && zeroblocks[0].id < 2
                ? true
                : false
            }
          />
        </div>
        <div style={{ margin: '0 30px 4px 0' }}>
          <span
            style={{ fontSize: '.8em', cursor: 'pointer' }}
            onClick={toggleReported}
          >
            ver reportados
          </span>
          <AppSwitch
            className="mx-2 switch-label"
            size="lg"
            variant="pill"
            color="info"
            id="toggleReported"
            name="toggleReported"
            onChange={toggleReported}
            checked={showReported}
          />
        </div>
        {user.role === 0 && (
          <div style={{ width: '100px' }}>
            <Input
              type="select"
              name="lines"
              id="lines"
              onChange={(e) => handleChangeLine(e)}
              value={activeLine}
            >
              {Object.keys(tools.unitsLines).map((key, i) => (
                <option key={i} value={key}>
                  {key}
                </option>
              ))}
            </Input>
          </div>
        )}
      </div>

      {/* Add the test buttons in a row */}
      <div
        style={{
          margin: '2px 0',
          display: 'flex',
          gap: '10px',
          alignItems: 'center',
        }}
      >
        {/*   <button
          className="btn btn-secondary btn-sm"
          onClick={() => testDataFetch(startTime, endTime, daysOffset)}
          disabled={processing}
        >
          Test Data
        </button>
        <span style={{ fontSize: '0.8em', color: '#888', marginRight: '20px' }}>
          {startTime}-{endTime}
        </span>
      */}
      </div>

      <div className="stopcontainer">
        <div className="arrow" onClick={moveLeft}>
          <i className="adjicon icon-arrow-left-circle"></i>
        </div>
        <div className="container">
          {filteredZeroblocks.map((zeroblock, index) => (
            <StopButton
              key={index}
              zeroblock={zeroblock}
              toggleChecked={toggleChecked}
              showReported={showReported}
            />
          ))}
        </div>
        <div className="arrow" onClick={moveRight}>
          <i className="adjicon icon-arrow-right-circle"></i>
        </div>
      </div>

      {!error && !processing ? (
        <Card
          className={`stopscard ${activeBlocks[0] ? '' : 'stopscard-blocked'}`}
        >
          {!activeSubCat[0] || !activeBlocks[0] ? (
            <>
              <div style={{ textAlign: 'center' }}>Tipos de incidencias</div>
              <div className="stopscontainer fade-in-image ">
                {groups.map((gp, i) => (
                  <button
                    key={i}
                    onClick={() => handleCat(gp)}
                    className={`plasticbutton ${
                      activeCat === gp ? 'blocked' : ''
                    } ${catcolors[gp] ? catcolors[gp] : 'gray'}`}
                  >
                    <span>{gp}</span>
                  </button>
                ))}
                {(!groups || groups.length === 0) && (
                  <div>
                    <Loader />
                  </div>
                )}
              </div>
            </>
          ) : null}
          {activeCat && (
            <>
              <div style={{ textAlign: 'center', marginTop: '16px' }}>
                Motivo de la parada
              </div>
              <div className="stopscontainer subcats fade-in-image">
                {activeSubCat.map((scat, i) => (
                  <button
                    key={i}
                    onClick={() => actionsReported(scat.grund)}
                    className={`plasticbutton ${catcolors[activeCat]}`}
                  >
                    <span>{scat.grdtx && scat.grdtx.split('-')[1]}</span>
                  </button>
                ))}
              </div>
              <div className="stopscomment">
                <textarea
                  id="message"
                  name="message"
                  rows="2"
                  placeholder="observaciones"
                  value={message}
                  onChange={handleMessageChange}
                  onDoubleClick={() => setMessage('')}
                ></textarea>
              </div>
            </>
          )}
        </Card>
      ) : (
        <Card className="stopscard">
          {error && (
            <div style={{ textAlign: 'center', color: 'red' }}>
              Un error se ha producido en la conexión con SAP
            </div>
          )}
          {processing && <Loader />}
        </Card>
      )}
    </div>
  );
};

export default Stops;
