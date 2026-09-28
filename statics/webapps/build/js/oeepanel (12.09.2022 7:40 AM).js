const PRODUCTION = true;
var HOST = "https://keebus.pro";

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
	var id = tools.getUrl(); 
	//console.log(id); 
	tools.displayTime(); 
	if (typeof(id)!='undefined' && id!==null) unit = id;
	core.getfromAPI('110100001', param, function (){console.log('110100001 OK!')});  
	core.getfromAPI('110100002', param, function (){console.log('110100002 OK!')}); 
	core.getfromAPI('110100003', param, function (){console.log('110100003 OK!')}); 
	core.getfromAPI('110100004', param, function (){console.log('110100004 OK!')});
	core.getfromAPI('110100005', param, function (){console.log('110100005 OK!')});
	core.getfromAPI('110100006', param, function (){console.log('110100006 OK!')});
	core.getfromAPI('110100007', param, function (){console.log('110100007 OK!')});
	core.getfromAPI('110100008', param, function (){console.log('110100008 OK!')});
}
//warning !!!
console.table({Warning: 'Console DISABLED'})
console.log = function() {};

var role = 1;
var hzdim = 0;
var minsToJumpInputs = 6;
var _numStops = 0; // temp 

const shifts = [2,10,18];
const startDay = '6:00';
const turno = ['10:00 - 18:00','18:00 - 2:00','2:00 - 10:00'];
var cicHours = ['2:00','10:00','18:00'];
var beginHour;
var showGraph = false;
beginHour = startDay;
var param = 'CN1';
const lines = {110100001: 'B84',110100002: 'B12',110100003: 'B83',110100004: 'B13',110100005: 'X05',110100006: 'X06',110100007: 'X07',110100008: 'X08'};
const linesarr = [110100001,110100002,110100003,110100004,110100005,110100006,110100007,110100008];


const arrStates = ['cleaning','failure','setup','fallo','falta','pers','otros','fallo_envtap','fallo_detmet','otros_revpes','fallo_envmtr',
'fallo_encpal','otros_general','falta_mater','fallo_trans','person_descanso','falta_prod','fallo_codif','person_aseo','fallo_esliva','fallo_packf'];

const statusObj = {paused:'parada',processing:'activa',mcstop:'mcparada',failure:'fallo',
	cleaning:'limpieza',ended:'finalizada',setup:'cmb.formato', test: 'test', fallo_envtap: 'fallo_envtap', fallo_detmet: 'fallo_detmet', 
	fallo_envmtr: 'fallo_envmtr', fallo_encpal: 'fallo_encpal', fallo_trans: 'fallo_trans', fallo_codif: 'fallo_codif', fallo_esliva: 'fallo_esliva',
	falta_mater: 'falta_mater', falta_prod: 'falta_prod', person_aseo: 'person_aseo', person_descanso: 'person_descanso', fallo_packf: 'fallo_packf',
	otros_revpes: 'otros_revpes', otros_general: 'otros_general'
};
const statusrr = {pause: 0,processing:1, mcstop: 2, failure: 3, cleaning: 4, ended: 7, setup: 8, ended: 0,
	fallo_envtap: 10, fallo_detmet: 11, fallo_envmtr: 12, fallo_encpal: 13, fallo_trans: 14, fallo_codif: 15, fallo_esliva: 16, fallo_packf: 17,
	falta_mater: 20, falta_prod: 21, person_aseo: 30, person_descanso: 31, otros_revpes: 40, otros_general: 41
};


$(document).ready(function() { 
	setTimeout(function(){ $('.container').fadeIn(200); }, 200);
	//console.log('data',datastatic[0]);
	helpers.gethzDimension();
	role = tools.getUrl('op');
	timerGetLoader();

	// tools._coreDataProcess(datastatic);
})
 
function init(){ 
	core.simulatePast = 0;
	timerGetLoader();
}

//window.onresize = function(){gethzDimension()};
var resizeTimer; 
$(window).on('resize', function(e) {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(function() {
		// function on end of resizing
		numberBar = 0;
		helpers.gethzDimension();
		if (hzdim>544) timerGetLoader(); 
	 
  }, 250);
});



var tools = {  
	cnt: 0,
	start: true,
	weekArr: ['Dom','Lun','Mar','Mie','Jue','Vie','Sab'], 
    microStopThr: 5, //2 mins default
	thersholdtoBin: 1,
	avgCheckSecs: 60, // for getting the speed average per minutes or less that minute (not recommended) 
	intervalSecs: 20,	// related for the keebus and data time records 30 default, changed to 20 seconds to avoid problems!
	getUrl: function(param){
		var url_string = window.location.href;
		var url = new URL(url_string); 
		var c = url.searchParams.get(param); 
		return c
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
		var ret = {};
		for(var key in json){
		  ret[json[key]] = key;
		}
		return ret
	},
   horizontalBarLines(arr,placeholder){
	//var coef = 1508;	
	var coef = 1671;
	var dimtoPixel = Math.round( hzdim/coef * 1000 ) / 1000;
	console.log('coef',coef)
	if (dimtoPixel>1) dimtoPixel = 1;

	var bt = '';
	var cnt = 0;
	var color = ['idle','work','mcstop','failure','cleaning','','','','setup','','fallo','fallo','fallo','fallo','fallo','fallo',
		'falta','falta','person','person','otros','otros'
	];
	arr.map(function(bar){
		// bar = (bar==0) ? 'idle' : 'work';
		bt += '<div id="'+ cnt +'" class="progress-bar '+ color[bar] +'" style="width:'+ dimtoPixel +'px;"></div>';
		cnt++;
		lastBar = bar;
	})
	$(placeholder).html(bt);
	bt = '';
	arr = [];
}, 

	arrToVector: function arrToVector(arr,index){
		var vector = [];
		arr.map(function(vec)	{vector.push(vec[1])});
		return vector;
	},
	getMaxOfArray: function getMaxOfArray(numArray) {
		return Math.max.apply(null, numArray);
	},
	getAvgOfArray: function getAvgOfArray(numArray,index) {
		var sum = 0;
		if (typeof(index)=='undefined' || isNaN(index)) index = 1;
		for( var i = 0; i < numArray.length; i++) sum += numArray[i][index];
		if (numArray.length>0) return Math.round(sum/numArray.length*100)/100; else return 0;
	},
	objectIdFromEpoch: function objectIdFromEpoch(timestamp) {  
		if (timestamp>1e12) timestamp /= 1000;
		return parseInt(timestamp).toString(16) + "0000000000000000";
	},
	getUnixTimeObjectId: function getUnixTimeObjectId(_id) {
		tm = _id.toString().substring(0,8);
		return parseInt(tm,16);
	},
	itemsthisValue: function itemsthisValue(arr,value) { 
		var n=0;
		arr.map(function(item){ 
				if (item==value) n++;	
		})
		return {items: n, total: arr.length, perc:  Math.round( n/arr.length * 100 ) / 100  }
	},
	grahphSmoother: function grahphSmoother(arr,thr){
		var thr = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : 5; //ES5 
		if (thr<2) return arr;
		var smoothed = [];
		var sum = 0; 
		var ctrl = 0;
		arr.map(function (item) {
				if (ctrl<(thr-1)) { sum += item[1]; ctrl++ } else { smoothed.push([item[0],sum/thr]); sum = 0; ctrl = 0 }
			  // console.log(item[ind]);
		})
		//console.log(smoothed.length);
		return smoothed;
	},
	timetoZeroSecs: function timetoZeroSecs(time){
		var tfsec = tools.timeConverter(time,true);
		return Date.parse(tfsec.date+'-'+tfsec.month+'-'+tfsec.year+' '+tfsec.hour+':'+tfsec.min)*1;
	},
	epochAthisHMtime: function epochAthisHMtime(hm, daydiff){ // '10:00' 
		var hm = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : "00:00";
		var daydiff = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : 0;
		var now = new Date();		
		var h = hm.split(':');
		if (typeof(h[0])==undefined || isNaN(h[0])) h[0] = '00';
	//	var tsmd = Date.parse(now.getFullYear()+"-"+(now.getMonth()+1)+"-"+now.getDate()+ " " +h[0]+":"+ h[1])/1;
		var tsmd = Date.parse(now.getFullYear()+"/"+(now.getMonth()+1)+"/"+now.getDate()+ " " +h[0]+":"+ h[1])/1;
		//console.log('tsmd ---------------',tsmd);
		if (parseInt(now.getHours()) < h[0] && daydiff==0) daydiff = -1;
		tsmd = tsmd + 86400000 * daydiff;
		//console.log(tsmd,(now-tsmd)/1000 / 3600);
		return tsmd;
		},
		timeConverter: function timeConverter(UNIX_timestamp, returnObj){
			if (typeof(returnObj)=='undefined') returnObj = false;
			var a = (UNIX_timestamp>1e12) ? new Date(UNIX_timestamp) : new Date(UNIX_timestamp * 1000);
			var months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
			var year = a.getFullYear();
			var month = months[a.getMonth()];
			var date = a.getDate();
			var hour = a.getHours();
			var min = (a.getMinutes()<10) ? "0" + a.getMinutes() : a.getMinutes();
			var sec = (a.getSeconds()<10) ? "0" + a.getSeconds() : a.getSeconds();
			if (!returnObj) return date + ' ' + month + ' ' + year + ' ' + hour + ':' + min + ':' + sec; else return {date:date,month:month,year:year,hour:hour,min:min,sec:sec}; 
		},
		mmsecsToTime:  function mmsecsToTime(ms){
			var x = (ms>1e12) ?  ms / 1000 : ms;
			seconds = Math.round(x % 60);
			x /= 60;
			minutes = Math.round(x % 60);
			x /= 60;
			hours = Math.round(x % 24);
			x /= 24;
			days = Math.round(x);
			return {"Days" : days, "Hours" : hours, "Minutes" : minutes, "Seconds" : seconds};
		},
		minsToTime:  function minsToTime(x){
			var days = parseInt(x/1440);
			var hours = parseInt((x - days*1440)/60);
		  var minutes = parseInt(x - days*1440 - hours*60);
			return {"Days" : days, "Hours" : hours, "Minutes" : minutes };
		},
		checkTime: function checkTime(i) {
			return (i < 10) ? "0" + i : i;
	  },
		displayTime: function displayTime() {
			var now = new Date(),
					h = this.checkTime(now.getHours()),
					m = this.checkTime(now.getMinutes());
					$("#timenow").text(h + ":" + m);
		},	 
		normalizeData: function normalizeData(data,start,end,intervalSeconds){
			//console.log('normalizeData data ---> ',data);
			if (typeof(start)=='undefined' || isNaN(start)) var start = this.epochAthisHMtime(beginHour);
			if (typeof(end)=='undefined' || isNaN(end)) var end = Math.floor(Date.now());
			//console.log(':: normalizeData start end ',data.length +' '+ tools.timeConverter(start) + ' : '+ tools.timeConverter(end));
			var intervalmilliSecs = (typeof(intervalSeconds)=='undefined') ? this.intervalSecs*1000 : intervalSeconds*1000;
			var res = [];
			var nr = 0;
			
			var _tmp = 0
			for(var n=this.timetoZeroSecs(start) + intervalmilliSecs;n<end;n+=intervalmilliSecs){
				//	if (_tmp<8) console.log(_tmp + '  ' +tools.timeConverter(n)+' : '+tools.timeConverter(data[nr][0])+' '+n+' | '+data[nr][0]+' - '+(data[nr][0] - n)+'  '+data[nr][1]+' - '+(data[nr+1][0] - data[nr][0]));
					if ((data[nr][0] - n) < intervalmilliSecs * 1.2) nr++; 
					res.push([n,data[nr][1]]);
					//console.log(n,data[nr][1]);
					_tmp++;
					if (data.length - nr < 2) break;
			}
			data = null;
			//console.log('res normalize',res);
			return res; 
		},
		coreDataProcess: function coreDataProcess(dset, normalize) {
			var normalize = (typeof(normalize)=='undefined') ? true : normalize; 
			console.log('dset',dset[0]);
			var res = {};
			var work = [];
			//var workbinary = []; 
			var ct = 0; 
			var diff = 0; 
			var yBin = 0; 
			var stepControl = this.avgCheckSecs / this.intervalSecs; 
			//console.log('dset',dset);
			//normalize data to fill gaps
			//console.log('----------------- 1',dset);
			if (normalize) dset = this.normalizeData(dset);
			//main checker
			// console.log('-> start ',dset[0][0]);
			// console.log('-> start ',this.timeConverter(dset[0][0]));
			// console.log('-> end ',this.timeConverter(dset[dset.length-1][0]));
			for(var n=1;n<dset.length;n++){	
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

			var avg = tools.getAvgOfArray(work,1);
			//console.log('avg',avg);
			var arrlines = [];
			var idleTime = [[0,0]]; 
			var onWorkonly = [];
			var cntIdle = 0;
			var started = false;
			var refstart = 0;
			var nmcrStops = 0;
			var rangemcstops = this.microStopThr;
			var yBinforced = null;
			var flag = null;

			if (avg>0) {
				for(var n=0;n<work.length;n++){	//work.length-1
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
				for(var n=0;n<work.length;n++) arrlines.push(0);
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
			work = arrlines = idleTime = vector = null;
			return res;
		}
}

var core = {
	simulatePast: 0,  //0 realtime +1 yesterday
	checkHistorics: config.isSingle,
//	checkHistorics: false,
	counters: {},

	itemsToday: 0,
	liveStatus: 'processing',
	dataOrder: {},
	ts: Math.floor(Date.now()),

	getInfoMainAPI(unit,param,sap){
		// console.log('-------------------:',config)
		_this = this;
		
		if (sap===undefined || sap==null || sap==[] || typeof(sap)!='object') sap = [];
		// var shifts = [2,10,18];
		console.log('beginHour');
		console.log(beginHour,tools.timeConverter(tools.epochAthisHMtime(beginHour)));
		//warning
		// a lte  b gte  
		
		var lte = tools.objectIdFromEpoch(tools.epochAthisHMtime(beginHour) + 3600000 * 24);
	
		var gte = (this.simulatePast>0) ? tools.objectIdFromEpoch(tools.epochAthisHMtime(beginHour,-this.simulatePast)) : 
					tools.objectIdFromEpoch(tools.epochAthisHMtime(beginHour,0));

		//console.log('ts',this.ts);
		//console.log('b:::::::::::::::::::',b);
	
		$.get(HOST +"/apigraph?idDevice="+unit+"&param="+ param +"&b="+ gte +"&a="+ lte, function (data) { 

			if (data.dataset[0]===undefined) data.dataset = [[1543294853000,0],[1543294913000, 1]]; //avoiding zero value
			
			console.log('getInfoMainAPI > ',data);
			// data.dataset = simplify(data.dataset, 4, false);
			//if (data.dataset[0]!==undefined && data.dataset.length>10) { 
			if (data.dataset[0]!==undefined) {
					var dset = data.dataset;		
					console.log('dset 0',tools.timeConverter(dset[0][0])); 
					console.log('dset final',tools.timeConverter(dset[dset.length-1][0]));
			
					var ob = tools.coreDataProcess(dset,true); // <------------- important -----------------------
					
					// if (unit==110100002) for (e=0;e<100;e++) console.log(unit + ' '+ sap[e][1]+' '+tools.timeConverter(sap[e][0]));
				
					// console.log('ob.arrlines',ob.arrlines);

					var lastArrlines = ob.arrlines.slice(-1 * minsToJumpInputs);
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
					
					var oee = tools.itemsthisValue(ob.arrlines,1); // 1 -> working
					oee.microstops = ob.tm_microStops;
					oee.stops = oee.total - oee.items - ob.tm_microStops;
					arrStates.forEach(a => oee[a]=0);
			
					console.log('ob',ob);
					
					$('#'+unit+' .line').html('<h1>'+lines[unit]+'</h1>');

					//var statusrrSwap = tools.swap(statusrr);

					for(var n=0;n<ob.arrlines.length-1;n++){	
						//console.log('SAP -------------',sap[n][1])
						if (sap[n]!==undefined && ob.arrlines[n]==0 && sap[n][1]>2){
							 //console.log('::::::::::::::::' + n,sap[n][1])
							 //console.log(sap[n][1],statusrrSwap[sap[n][1]])
				
							 ob.arrlines[n] = sap[n][1];

							 lastLine = sap[n][1];
						} 
					}

					tools.horizontalBarLines(ob.arrlines, '#oeebars_' + unit);

			 }

			
		})
	},
	getfromAPI: function getfromAPI(unit,param,callback){ 
		    var _this = this;
			$.get( HOST + "/api/read/?unit=" + unit, function(data) { 
					//every 20 secs day: 4320 = 86400 / 20
					var reads = data.reads;
				//	console.log("unit ------ ",unit);
					console.log("getfromAPI",data);
					var tm = tools.timeConverter(new Date().getTime()/1000,true);
					$('#lasttime').text('last: ' + tm.hour + ':' + tm.min + ':' + tm.sec);
					var wanted = ['IL0','CN1','CN2','CN3'];	
				// horizontalBlocks([[75,'green'],[15,'blue'],[25,'red'],[75,'orange'],[8,'green'],[35,'red'],[85,'blue']]);

					for (var key in reads) { 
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
					core.getAPIorder(unit, tools.epochAthisHMtime(beginHour), function(data){
						//	console.log('beinghour',beginHour)
						//	console.log('tools.epochAthisHMtime(beginHour)',tools.epochAthisHMtime(beginHour))
							// console.log('sapInfo',data);
							// console.log(' =======> ',core.dataOrder);
							 //console.log('-> today ',core.itemsToday);
							_this.getInfoMainAPI(unit,param,data); 
							if (config.isSingle) _this.getDatasetShifts(unit,param); 
							callback(unit);
					})
		}) 
	},
	getAPIorder(unit, gte, callback){ 
			var _this = this;
			if (typeof(gte)=='undefined' || isNaN(gte)) var gte = 0; //get all
			var simpOrd = [];


			$.get(HOST + "/api/readOrders/?unit=" + unit + "&gte=" + gte, function(data) { 
					
				console.log("unit orders",unit);
					// console.log("data orders",data[0]);
					// console.log("data orders",data[data.length-1]);
					//console.log("API ------ ", HOST + "/api/readOrders/?unit=" + unit + "&gte=" + gte);

					if (data[0]!==undefined) {
						_this.dataOrder = data[0];
		
						if (data[0].status===undefined) data[0].status = "processing";
				
						for (var e=0;e<data.length;e++){
							if (data[e].status===undefined) data[e].status = "processing";
							//console.log(data[e].idTime,data[e].status);
							//console.log(Date.parse(data[e].idTime)*1,data[e].status);
							simpOrd.push([Date.parse(data[e].idTime)*1,statusrr[data[e].status]]);
							//if (data[e].ref==data[0].ref) simpOrd.push([Date.parse(data[e].idTime)*1,statusrr[data[e].status]]);
						}
						simpOrd.reverse(); 
						var norma = tools.normalizeData(simpOrd,simpOrd[0][0],simpOrd[simpOrd.length-1][0],60);		
						//:::::: 
						// if (unit==110100002) for (e=0;e<100;e++) console.log(unit + ' '+ norma[e][1]+' '+tools.timeConverter(norma[e][0]));
						//::::::
						$('#ref h2').text(data.ref);
						$('#'+unit+' .panref').text(_this.dataOrder.aliasref); 
						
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