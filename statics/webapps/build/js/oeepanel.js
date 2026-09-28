const PRODUCTION = true;
const HOST = "https://keebus.pro";

//warning !!!
console.table({Warning: 'Console DISABLED'})
console.log = function() {};

function timerGetLoader() {  
	core.simulatePast = 0;
	if (PRODUCTION) {
		if (helpers.expiredCookie('id')) {
			if (!helpers.expiredCookie('comp')) {
				$.get(HOST + "/ssl/?ssl="+helpers.getCookie('comp'), function(data) {
					if (data.check===false || data.error == true) window.location.href = "/webapps/login.html";
				})
			} else {
				window.location.href = "/webapps/login.html";
			}
		}
	}
	//var id = tools.getUrl(); 
	//console.log(id); 
	tools.displayTime(); 
	console.log(unitsLines);
	// let unit = '110100001';
	// if (typeof(id)!='undefined' && id!==null) unit = id;
	core.getfromAPI('B21', ()=>console.log('B21 OK!'));  
	core.getfromAPI('C11', ()=>console.log('C11 OK!'));  
	core.getfromAPI('B85', ()=>console.log('B85 OK!'));  
	core.getfromAPI('B31', ()=>console.log('B31 OK!'));  
	core.getfromAPI('B59', ()=>console.log('B59 OK!'));  
	core.getfromAPI('B51', ()=>console.log('B51 OK!'));  
	core.getfromAPI('B12', ()=>console.log('B12 OK!'));  
	core.getfromAPI('B13', ()=>console.log('B13 OK!'));  
	core.getfromAPI('B41', ()=>console.log('B41 OK!'));  
	core.getfromAPI('B42', ()=>console.log('B42 OK!'));  
	core.getfromAPI('B83', ()=>console.log('B83 OK!'));  
	core.getfromAPI('B84', ()=>console.log('B84 OK!'));  
	core.getfromAPI('B58', ()=>console.log('B58 OK!')); 
	core.getfromAPI('B56', ()=>console.log('B56 OK!'));   
}

//var role = 1;
let hzdim = 0;
const minsToJumpInputs = 6;
// var _numStops = 0; // temp 

//const shifts = [2,10,18]; 
const startDay = '6:00';
//const turno = ['10:00 - 18:00','18:00 - 2:00','2:00 - 10:00'];
//const cicHours = ['2:00','10:00','18:00'];
let beginHour;
// const showGraph = false;
beginHour = startDay;

const arrStates = ['cleaning','failure','setup','fallo','falta','pers','otros','fallo_envtap','fallo_detmet','otros_revpes','fallo_envmtr',
'fallo_encpal','otros_general','falta_mater','fallo_trans','person_descanso','falta_prod','fallo_codif','person_aseo','fallo_esliva','fallo_packf'];

// const statusObj = {paused:'parada',processing:'activa',mcstop:'mcparada',failure:'fallo',
// 	cleaning:'limpieza',ended:'finalizada',setup:'cmb.formato', test: 'test', fallo_envtap: 'fallo_envtap', fallo_detmet: 'fallo_detmet', 
// 	fallo_envmtr: 'fallo_envmtr', fallo_encpal: 'fallo_encpal', fallo_trans: 'fallo_trans', fallo_codif: 'fallo_codif', fallo_esliva: 'fallo_esliva',
// 	falta_mater: 'falta_mater', falta_prod: 'falta_prod', person_aseo: 'person_aseo', person_descanso: 'person_descanso', fallo_packf: 'fallo_packf',
// 	otros_revpes: 'otros_revpes', otros_general: 'otros_general'
// };
const statusrr = {pause: 0,processing:1, mcstop: 2, failure: 3, cleaning: 4, ended: 7, setup: 8, ended: 0,
	fallo_envtap: 10, fallo_detmet: 11, fallo_envmtr: 12, fallo_encpal: 13, fallo_trans: 14, fallo_codif: 15, fallo_esliva: 16, fallo_packf: 17,
	falta_mater: 20, falta_prod: 21, person_aseo: 30, person_descanso: 31, otros_revpes: 40, otros_general: 41
};

$(document).ready(function() { 
	setTimeout(function(){ $('.container').fadeIn(200); }, 200);
	//console.log('data',datastatic[0]);
	helpers.gethzDimension();
	//role = tools.getUrl('op');
	init();
})
 
const timer = setInterval(init, 300000); 

function init(){ 
	core.simulatePast = 0;
	timerGetLoader();
}

//window.onresize = function(){gethzDimension()};
let resizeTimer; 
$(window).on('resize', function(e) {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(function() {
		// function on end of resizing
		//let numberBar = 0;
		helpers.gethzDimension();
		if (hzdim>544) timerGetLoader(); 
	 
  }, 250);
});


const tools = {  
	cnt: 0,
	start: true,
	weekArr: ['Dom','Lun','Mar','Mie','Jue','Vie','Sab'], 
    microStopThr: 5, //2 mins default
	thersholdtoBin: 1,
	avgCheckSecs: 60, // for getting the speed average per minutes or less that minute (not recommended) 
	intervalSecs: 20,	// related for the keebus and data time records 30 default, changed to 20 seconds to avoid problems!
	getUrl: function(param){
		const url = new URL(window.location.href); 
		return url.searchParams.get(param); 
	},
	minsToTimeStr(mins){
		mins = parseInt(mins);
		let h = parseInt(mins/60);
		mins = mins - h*60;
		return h>0 ? `<b>${h}</b> <span class='minihm'>h</span><b> ${mins}</b> <span class='minihm'>m</span>` : `<b>${mins}</b> <span class='minihm'>m</span>`; 
	},
	epochToISO(ms){
		return new Date(ms).toISOString();
	},
	swap(json){
		const ret = {};
		for(let key in json){
		  ret[json[key]] = key;
		}
		return ret
	},
   horizontalBarLines(arr,placeholder){
	//var coef = 1508;	
	const coef = 1671;
	let dimtoPixel = Math.round( hzdim/coef * 1000 ) / 1000;
	console.log('coef',coef)
	if (dimtoPixel>1) dimtoPixel = 1;

	let bt = '';
	let cnt = 0;
	const color = ['idle','work','mcstop','failure','cleaning','','','','setup','','fallo','fallo','fallo','fallo','fallo','fallo',
		'falta','falta','person','person','otros','otros'
	];
	arr.forEach(function(bar){
		// bar = (bar==0) ? 'idle' : 'work';
		bt += '<div id="'+ cnt +'" class="progress-bar '+ color[bar] +'" style="width:'+ dimtoPixel +'px;"></div>';
		cnt++;
		//lastBar = bar;
	})
	$(placeholder).html(bt);
	bt = '';
	arr = [];
}, 


	arrToVector: function arrToVector(arr,index){
		let vector = [];
		arr.forEach( vec =>vector.push(vec[1]));
		return vector;
	},
	getMaxOfArray: function getMaxOfArray(numArray) {
		return Math.max.apply(null, numArray);
	},
	getAvgOfArray: function getAvgOfArray(numArray,index) {
		let sum = 0;
		if (typeof(index)=='undefined' || isNaN(index)) index = 1;
		for( let i = 0; i < numArray.length; i++) sum += numArray[i][index];
		if (numArray.length>0) return Math.round(sum/numArray.length*100)/100; else return 0;
	},
	objectIdFromEpoch: function objectIdFromEpoch(timestamp) {  
		if (timestamp>1e12) timestamp /= 1000;
		return parseInt(timestamp).toString(16) + "0000000000000000";
	},
	getUnixTimeObjectId: function getUnixTimeObjectId(_id) {
		const tm = _id.toString().substring(0,8);
		return parseInt(tm,16);
	},
	itemsthisValue: function itemsthisValue(arr,value) { 
		let n=0;
		arr.forEach(function(item){ 
				if (item==value) n++;	
		})
		return {items: n, total: arr.length, perc:  Math.round( n/arr.length * 100 ) / 100  }
	},
	grahphSmoother: function grahphSmoother(arr,thr){
		thr = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : 5; //ES5 
		if (thr<2) return arr;
		let smoothed = [];
		let sum = 0; 
		let ctrl = 0;
		arr.forEach(function (item) {
				if (ctrl<(thr-1)) { sum += item[1]; ctrl++ } else { smoothed.push([item[0],sum/thr]); sum = 0; ctrl = 0 }
			  // console.log(item[ind]);
		})
		//console.log(smoothed.length);
		return smoothed;
	},
	timetoZeroSecs: function timetoZeroSecs(time){
		const tfsec = tools.timeConverter(time,true);
		return Date.parse(tfsec.date+'-'+tfsec.month+'-'+tfsec.year+' '+tfsec.hour+':'+tfsec.min)*1;
	},
	epochAthisHMtime: function epochAthisHMtime(hm, daydiff){ // '10:00' 
		hm = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : "00:00";
		daydiff = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : 0;
		const now = new Date();		
		const h = hm.split(':');
		if (typeof(h[0])==undefined || isNaN(h[0])) h[0] = '00';
	//	var tsmd = Date.parse(now.getFullYear()+"-"+(now.getMonth()+1)+"-"+now.getDate()+ " " +h[0]+":"+ h[1])/1;
		let tsmd = Date.parse(now.getFullYear()+"/"+(now.getMonth()+1)+"/"+now.getDate()+ " " +h[0]+":"+ h[1])/1;
		//console.log('tsmd ---------------',tsmd);
		if (parseInt(now.getHours()) < h[0] && daydiff==0) daydiff = -1;
		tsmd = tsmd + 86400000 * daydiff;
		//console.log(tsmd,(now-tsmd)/1000 / 3600);
		return tsmd;
		},
		timeConverter: function timeConverter(UNIX_timestamp, returnObj){
			if (typeof(returnObj)=='undefined') returnObj = false;
			const a = (UNIX_timestamp>1e12) ? new Date(UNIX_timestamp) : new Date(UNIX_timestamp * 1000);
			const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
			const year = a.getFullYear();
			const month = months[a.getMonth()];
			const date = a.getDate();
			const hour = a.getHours();
			const min = (a.getMinutes()<10) ? "0" + a.getMinutes() : a.getMinutes();
			const sec = (a.getSeconds()<10) ? "0" + a.getSeconds() : a.getSeconds();
			if (!returnObj) return date + ' ' + month + ' ' + year + ' ' + hour + ':' + min + ':' + sec; else return {date:date,month:month,year:year,hour:hour,min:min,sec:sec}; 
		},
		mmsecsToTime:  function mmsecsToTime(ms){
			let x = (ms>1e12) ?  ms / 1000 : ms;
			const seconds = Math.round(x % 60);
			x /= 60;
			const minutes = Math.round(x % 60);
			x /= 60;
			const hours = Math.round(x % 24);
			x /= 24;
			const days = Math.round(x);
			return {"Days" : days, "Hours" : hours, "Minutes" : minutes, "Seconds" : seconds};
		},
		minsToTime:  function minsToTime(x){
			const days = parseInt(x/1440);
			const hours = parseInt((x - days*1440)/60);
			const minutes = parseInt(x - days*1440 - hours*60);
			return {"Days" : days, "Hours" : hours, "Minutes" : minutes };
		},
		checkTime: function checkTime(i) {
			return (i < 10) ? "0" + i : i;
	  },
		displayTime: function displayTime() {
			const now = new Date(),
					h = this.checkTime(now.getHours()),
					m = this.checkTime(now.getMinutes());
					$("#timenow").text(h + ":" + m);
		},	 
		normalizeData: function normalizeData(data,start=this.epochAthisHMtime(beginHour),end=Math.floor(Date.now()),intervalSeconds){
			const intervalmilliSecs = (typeof(intervalSeconds)=='undefined') ? this.intervalSecs*1000 : intervalSeconds*1000;
			let res = [];
			let nr = 0;
			
			//let _tmp = 0
			for(let n=this.timetoZeroSecs(start) + intervalmilliSecs;n<end;n+=intervalmilliSecs){
				//	if (_tmp<8) console.log(_tmp + '  ' +tools.timeConverter(n)+' : '+tools.timeConverter(data[nr][0])+' '+n+' | '+data[nr][0]+' - '+(data[nr][0] - n)+'  '+data[nr][1]+' - '+(data[nr+1][0] - data[nr][0]));
					if ((data[nr][0] - n) < intervalmilliSecs * 1.2) nr++; 
					res.push([n,data[nr][1]]);
					//console.log(n,data[nr][1]);
					//_tmp++;
					if (data.length - nr < 2) break;
			}
			data = null;
			//console.log('res normalize',res);
			return res; 
		},
		coreDataProcess: function coreDataProcess(dset, normalize=true) {
	
			console.log('dset',dset[0]);
			let res = {};
			let work = [];
			//var workbinary = []; 
			let ct = 0; 
			let diff = 0; 
			let yBin = 0; 
			let stepControl = this.avgCheckSecs / this.intervalSecs; 
			//console.log('dset',dset);
			//normalize data to fill gaps
			//console.log('----------------- 1',dset);
			if (normalize) dset = this.normalizeData(dset);
			//main checker
			// console.log('-> start ',dset[0][0]);
			// console.log('-> start ',this.timeConverter(dset[0][0]));
			// console.log('-> end ',this.timeConverter(dset[dset.length-1][0]));
			for(let n=1;n<dset.length;n++){	
					diff = diff + (dset[n][1] - dset[n-1][1]);
					if (diff>200) diff = 100; // warning temp 
				//	console.log(n + ' : ' + dset[n][0] + ' - ' + (dset[n][0] - dset[n-1][0]) + ' => '+ dset[n][1] + '  ' +dset[n-1][1] + '  -> ' +(dset[n][1] - dset[n-1][1]));
					ct++;
					if (ct>(stepControl-1)) { 
						work.push([dset[n-1][0],60 * diff / this.avgCheckSecs]);
						ct = 0;
						diff = 0;
					}
			} 

			const avg = tools.getAvgOfArray(work,1);
			//console.log('avg',avg);
			let arrlines = [];
			let idleTime = [[0,0]]; 
			let onWorkonly = [];
			let cntIdle = 0;
			let started = false;
			let refstart = 0;
			let nmcrStops = 0;
			let rangemcstops = this.microStopThr;
			let yBinforced = null;
			let flag = null;

			if (avg>0) {
				for(let n=0;n<work.length;n++){	//work.length-1
					yBin = Math.round(Math.round(work[n][1] / (avg*this.thersholdtoBin) ));
					if (yBin > 1) yBin = 1;  
					//console.log('n:' +n + ' ybin:' + yBin + ' st:' + started);
					if (yBin==0) {
							if (!started) {
								if ((idleTime[cntIdle][1]) > (this.microStopThr * 60000)) { 
										cntIdle++; 
										idleTime[cntIdle]=[[null,null]];
										yBinforced = null;
										rangemcstops = this.microStopThr;
								} else {
										if (cntIdle!=flag) {
											nmcrStops++;  
											yBinforced = 2; //1 assimilates working, 2 its own state 
											flag = cntIdle;
										}
								}
								refstart = work[n][0];
								started = true;
							} else {
								idleTime[cntIdle] = [refstart, work[n][0] - refstart];
							}
					}	else {
							started = false;
							//console.log(work[n][0],work[n][1]);
							onWorkonly.push([work[n][0],work[n][1]]);
					}
					if (yBinforced!==null && rangemcstops>0 && cntIdle!=0) {
							yBinforced = 2;  // using this pattern this has the color control 
							rangemcstops--;
					}else{
							yBinforced = yBin; 
					}	
				//	console.log('::: ' +work[n][0] + ' - '+ cntIdle + ' - '+ idleTime[cntIdle][1]);
					//workbinary.push([work[n][0], yBin]);  
					arrlines.push(yBinforced);
				//	console.log(n,yBinforced);
				} 
			} else {
				for(let n=0;n<work.length;n++) arrlines.push(0);
			}

			//console.log('arrlines.length',arrlines.length);
			//console.log('arrlines',arrlines);
			
			idleTime = idleTime.filter(Boolean); //remove empty items

			res.arrlines = arrlines;
			res.work = work;
			res.idleTime = idleTime; //for use with the order information
			res.tm_microStops = nmcrStops * this.microStopThr;
			res.onWorkonly = onWorkonly;
			res.avgSpeed = this.getAvgOfArray(onWorkonly,1);
			res.avgSpeedAbs = avg;
			work = arrlines = idleTime = null;
			return res;
		}
}

const core = {
	simulatePast: 0,  //0 realtime +1 yesterday
	checkHistorics: config.isSingle,
//	checkHistorics: false,
	counters: {},

	itemsToday: 0,
	liveStatus: 'processing',
	dataOrder: {},
	ts: Math.floor(Date.now()),

	getInfoMainAPI(line,sap){

		if (sap===undefined || sap==null || sap==[] || typeof(sap)!='object') sap = [];
		// var shifts = [2,10,18];
		console.log('beginHour');
		console.log(beginHour,tools.timeConverter(tools.epochAthisHMtime(beginHour)));
		//warning
		// a lte  b gte  
		
		const lte = tools.objectIdFromEpoch(tools.epochAthisHMtime(beginHour) + 3600000 * 24);
		const gte = (this.simulatePast>0) ? tools.objectIdFromEpoch(tools.epochAthisHMtime(beginHour,-this.simulatePast)) : 
					tools.objectIdFromEpoch(tools.epochAthisHMtime(beginHour,0));

		//console.log('ts',this.ts);
		//console.log('b:::::::::::::::::::',b);

		$.get(HOST +"/apigraph?line="+line+"&b="+ gte.substring(0,8) +"&a="+ lte.substring(0,8), function (data) { 

			if (data.dataset[0]===undefined) data.dataset = [[1543294853000,0],[1543294913000, 1]]; //avoiding zero value
			
			console.log('getInfoMainAPI > ',data);
			// data.dataset = simplify(data.dataset, 4, false);
			//if (data.dataset[0]!==undefined && data.dataset.length>10) { 
			if (data.dataset[0]!==undefined) {
					const dset = data.dataset;		
					console.log('dset 0',tools.timeConverter(dset[0][0])); 
					console.log('dset final',tools.timeConverter(dset[dset.length-1][0]));
			
					const ob = tools.coreDataProcess(dset,true); // <------------- important -----------------------
					
					// if (unit==110100002) for (e=0;e<100;e++) console.log(unit + ' '+ sap[e][1]+' '+tools.timeConverter(sap[e][0]));
				
					// console.log('ob.arrlines',ob.arrlines);

					const lastArrlines = ob.arrlines.slice(-1 * minsToJumpInputs);
					console.log('res last -------> ',lastArrlines);
					let smr = 0;
					for(let ar=0;ar<lastArrlines.length;ar++){
						if (lastArrlines[ar]==2) lastArrlines[ar] = 0;
						smr += lastArrlines[ar]; 
					}
					console.log('smr ::::::',smr);
					//console.log('_this.dataOrder idtime',_this.dataOrder.idTime) 

					// gt: using the offset minsToJumpInputs back

					// sap[sap.length-1][1] //lastest SAP value, 3: setup, 4L cleaning
					
					const oee = tools.itemsthisValue(ob.arrlines,1); // 1 -> working
					oee.microstops = ob.tm_microStops;
					oee.stops = oee.total - oee.items - ob.tm_microStops;
					arrStates.forEach(a => oee[a]=0);
			
					$('#'+line+' .line').html('<h1>'+line+'</h1>');

					//var statusrrSwap = tools.swap(statusrr);

					for(let n=0;n<ob.arrlines.length-1;n++){	
						//console.log('SAP -------------',sap[n][1])
						if (sap[n]!==undefined && ob.arrlines[n]==0 && sap[n][1]>2){
							 //console.log('::::::::::::::::' + n,sap[n][1])
							 //console.log(sap[n][1],statusrrSwap[sap[n][1]])
				
							 ob.arrlines[n] = sap[n][1];

							 //lastLine = sap[n][1];
						} 
					}
					//if (line==='B41' || line==='B13') console.log('ob arrlines************************* ',ob.arrlines);
					tools.horizontalBarLines(ob.arrlines, '#oeebars_' + line);

			 }

			
		})
	},
	getfromAPI: function getfromAPI(line,callback){ 
		    const _this = this;

			const unit = unitsLines[line].unit;
			const param = unitsLines[line].cnt;

			$.get( HOST + "/api/read/?line=" + line, (data)=> { 
					//every 20 secs day: 4320 = 86400 / 20
					const reads = data.reads;
				//	console.log("unit ------ ",unit);
					console.log("getfromAPI " + line,data);
					const tm = tools.timeConverter(new Date().getTime()/1000,true);
					$('#lasttime').text('last: ' + tm.hour + ':' + tm.min + ':' + tm.sec);
					const wanted = ['IL0','CN1','CN2','CN3'];	
				// horizontalBlocks([[75,'green'],[15,'blue'],[25,'red'],[75,'orange'],[8,'green'],[35,'red'],[85,'blue']]);

					for (let key in reads) { 
						if (reads.hasOwnProperty(key)) {
								if (wanted.indexOf(reads[key].k)!=-1) {
										//console.log(reads[key].k,reads[key].v);
									//	if (reads[key].k=='VL0') reads[key].v = (reads[key].v /10).toFixed(1);
										
									 // OK without temp
									 //if (reads[key].k=='IL0') reads[key].v = reads[key].v / 1000;
								
										//temp 
										if (reads[key].k=='IL0') {
											if (unit=='110100001') reads[key].v = reads[key].v / 10; else reads[key].v = reads[key].v / 1000;
										}	
										
										if (reads[key].k.indexOf('CN')!=-1) _this.counters[reads[key].k] = reads[key].v;
										//$('#' + reads[key].k).animateNumber({ number: reads[key].v });
										$('#' + reads[key].k).html(reads[key].v + 'A<span class="minig glyphicon glyphicon-flash" aria-hidden="true"></span>');
								}
						}
					}
					core.getAPIorder(line, tools.epochAthisHMtime(beginHour), function(data){
						//	console.log('beinghour',beginHour)
						//	console.log('tools.epochAthisHMtime(beginHour)',tools.epochAthisHMtime(beginHour))
							// console.log('sapInfo',data);
							// console.log(' =======> ',core.dataOrder);
							 //console.log('-> today ',core.itemsToday);
							_this.getInfoMainAPI(line,data); 
							//if (config.isSingle) _this.getDatasetShifts(unit,param); 
							callback(line);
					})
		}) 
	},
	getAPIorder(line, gte=0, callback){ 
			const _this = this;
			let simpOrd = [];

			$.get(HOST + "/api/readOrders/?line=" + line + "&gte=" + gte, function(data) { 
				
				console.log("data orders ::::::::::::: ",data);
				console.log("data orders ::::::::::::: ",data[0]);
				console.log('/api/readOrders/?line=' + line + '&gte=' + gte);
				// console.log("data orders",data[data.length-1]);
					//console.log("API ------ ", HOST + "/api/readOrders/?unit=" + unit + "&gte=" + gte);

					if (data[0]!==undefined) {
						_this.dataOrder = data[0];
		
						if (data[0].status===undefined) data[0].status = "processing";
				
						for (let e=0;e<data.length;e++){
							if (data[e].status===undefined) data[e].status = "processing";
							//console.log(data[e].idTime,data[e].status);
							//console.log(Date.parse(data[e].idTime)*1,data[e].status);
							simpOrd.push([Date.parse(data[e].idTime)*1,statusrr[data[e].status]]);
							//if (data[e].ref==data[0].ref) simpOrd.push([Date.parse(data[e].idTime)*1,statusrr[data[e].status]]);
						}
						simpOrd.reverse(); 
						let norma = tools.normalizeData(simpOrd,simpOrd[0][0],simpOrd[simpOrd.length-1][0],60);		
						//:::::: 
						// if (unit==110100002) for (e=0;e<100;e++) console.log(unit + ' '+ norma[e][1]+' '+tools.timeConverter(norma[e][0]));
						//::::::
						$('#ref h2').text(data.ref);
						$('#'+line+' .panref').text(_this.dataOrder.aliasref); 
						
						callback(norma);
				} else {
						callback(null)
				} 
			}) 
	}
}

// orders https://keebus.pro/api/readOrders/?unit=110100003&limit=3

	
function init_charts() {
	//console.log('run_charts  typeof [' + typeof (Chart) + ']');
	if( typeof (Chart) === 'undefined'){ return; }
	//console.log('init_charts');
	Chart.defaults.global.legend = {
		enabled: false
	};
}