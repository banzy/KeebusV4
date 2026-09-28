const role = gup('op') || 1;
let hzdim = 0;
const minsToJumpInputs = 6;
let _numStops = 0; // temp 
const HOST = "https://keebus.pro";
const shifts = [6,14,22];
const turno = ['6:00 - 14:00','14:00 - 22:00','22:00 - 6:00'];
const cicHours = ['6:00','14:00','22:00'];
const showGraph = false;
//if (role<2) beginHour = startDay; else 
let beginHour = cicHours[0];
var startDay = beginHour;
const PRODUCTION = true;
const CACHE_TIME = 300000;
let cache;

//Warning !!!
// console.table({Warning: 'Console DISABLED'})

// console.log = function() {};
// console.table = function() {};

// live-server --watch=build

// http://localhost:5000/webapps/oeesingle.html?ssl=c87b1f01ee90e92a053d858cd122c2b10522b605bd8816948a446901f6b4ba83f1d108ea4da2e288f6d8d96dc73d58eeede2e19639c6e3bd6b608f22379559cdf03958ba3d5e790ad67a9b647ba1a6d83dbc5d9ccf66916f16aaf671533c9e61db30636b3432cc68ad10435e80829f05dc326b9db0ae90d52565653ae49b9b9d5e&op=1

let param = 'CN1';

// const lines = {110100001: 'B84',110100002: 'B12',110100003: 'B83',110100004: 'B13',110100005: 'X05',110100006: 'X06',110100007: 'X07',110100008: 'X08'};
//const linesarr = [110100001,110100002,110100003,110100004,110100005,110100006,110100007,110100008];

const lines = Object.keys(unitsLines);

let cycle = 0;

lines.forEach((f,i) => {
	//console.log('cyc ::',f);
	if (f==gup('id')) cycle = i
})

let cycleliner = 0; 
let line = lines[cycle];
let numberBar = 0;

let unit = 0;

console.log('line ::',line)
const intervalRotation = role>1 ? 3e4 : 15e3; //3e4 : 12e3; 
//const intervalRotation = 60000;

// let thisHour = new Date().getHours();
// if (thisHour>8 && thisHour<20) intervalRotation = 10000; else intervalRotation = 200000;

//cycler
// const timer = setInterval(init, intervalRotation); // 9 

const arrStates = ['cleaning','failure','setup','fallo','falta','pers','otros','fallo_envtap','fallo_detmet','otros_revpes','fallo_envmtr',
'fallo_encpal','otros_general','falta_mater','fallo_trans','person_descanso','falta_prod','fallo_codif','person_aseo','fallo_esliva','fallo_packf'];

const statusObj = {paused:'parada',processing:'activa',mcstop:'mcparada',failure:'fallo',
	cleaning:'limpieza',ended:'finalizada',setup:'cmb.formato', test: 'test', fallo_envtap: 'fallo_envtap', fallo_detmet: 'fallo_detmet', 
	fallo_envmtr: 'fallo_envmtr', fallo_encpal: 'fallo_encpal', fallo_trans: 'fallo_trans', fallo_codif: 'fallo_codif', fallo_esliva: 'fallo_esliva',
	falta_mater: 'falta_mater', falta_prod: 'falta_prod', person_aseo: 'person_aseo', person_descanso: 'person_descanso', fallo_packf: 'fallo_packf',
	otros_revpes: 'otros_revpes', otros_general: 'otros_general'
};
const statusrr = {pause: 0,processing:1, mcstop: 2, failure: 3, cleaning: 4, ended: 7, setup: 8, empty: 9,
	fallo_envtap: 10, fallo_detmet: 11, fallo_envmtr: 12, fallo_encpal: 13, fallo_trans: 14, fallo_codif: 15, fallo_esliva: 16, fallo_packf: 17,
	falta_mater: 20, falta_prod: 21, person_aseo: 30, person_descanso: 31, otros_revpes: 40, otros_general: 41
};

function hrsTimebar(start){
	let strh = '';
	let thh = 0;
	for(let h=start;h<31;h++) {
		if (h>23) thh = h - 24; else thh = h;
		strh += `<div>${thh}</div><div>·</div>`;
	}
	return strh.slice(0, -12)
}

$(document).ready(function() { 
	const x = document.getElementById("sounds"); 
	function playAudio() {  
	  x.play()
	} 
	$('.timemachine .forward').click(function() {
		cycler(1);
	})
	$('.timemachine .back').click(function() {
		cycler(-1);
	})

	$('.btna.pre').click(function() {
		playAudio(); //btna
		$('.btna').removeClass("clicked");
		$(this).addClass("clicked"); 
		$('.confirm').fadeIn(900)  
	})
	
	$('.timebar').html(`<div class="letters">${hrsTimebar(6)}</div>`);
	
	//setTimeout(function(){ $('.container').fadeIn(200); }, 200);
	$('.container').show();
	//console.log('data',datastatic[0]);
	helpers.gethzDimension();
	timerGet();
	init_charts(); 
	setTimeList();
	//tools.coreDataProcess(datastatic);
})
 
function cycler(d=1){
	 	console.log(':::::::>>>>>>>>> cycle',cycle)
		//if (role<2) 
		cycle = cycle + d;
		console.log(':::::::>>>>>>>>> cycle 2',cycle)
		if (cycle>(lines.length-1)) cycle=0;
		if (cycle == -1) cycle=lines.length-1;
		
	//	console.log('url',gup('ssl'))
	
		 if (role<2) window.location.href = './oeesingle.html?id=' + lines[cycle] + '&ssl=' + gup('ssl') + '&op=' + gup('op');
		
		// cycleliner = cycle; //adjust arrlines disablesd now !important,
		
		// if (cycle==0) {
		// 	$('.pcbar').html('<div class="col-md-9 col-sm-8 col-xs-7"><div class="w_center horizbar"><div class="progressrel" id="oeebarperc"></div><div class="hzbar"><h2 class="left">0</h2><h2 class="center"></h2><h2 class="right"></h2></div></div></div><div class="col-md-3 col-sm-4 col-xs-5 extrahz"><span id="fullpct">--</span><span id="timetogo"></span></div>')
		// 	$('.timebar').css('background','none').html(`<div class="letters">${hrsTimebar(cicHoursN[0])}</div>`);
		// }
		// if (cycle>0) {
		// 	var cyclenex = cycle<3 ? cycle+1 : 1;
		// 	$('.pcbar').html("<div class='cycinfo'><div class='col-xs-3'><h2>Turno</h2><h2 style='color:yellow;font-size:26px'>"+ cicHours[cycle] +" - "+ cicHours[cyclenex] +"</h2></div><div class='col-xs-9' id='legend'></div></div>")
		// 	if (cycle==1) $('.timebar').html('<div class="letters"><div>2</div><div>·</div><div>3</div><div>·</div><div>4</div><div>·</div><div>5</div><div>·</div><div>6</div><div>·</div><div>7</div><div>·</div><div>8</div><div>·</div><div>9</div><div>·</div><div>10</div></div>');
		// 	if (cycle==2) $('.timebar').html('<div class="letters"><div>10</div><div>·</div><div>11</div><div>·</div><div>12</div><div>·</div><div>13</div><div>·</div><div>14</div><div>·</div><div>15</div><div>·</div><div>16</div><div>·</div><div>17</div><div>·</div><div>18</div></div>');
		// 	if (cycle==3) $('.timebar').html('<div class="letters"><div>18</div><div>·</div><div>19</div><div>·</div><div>20</div><div>·</div><div>21</div><div>·</div><div>22</div><div>·</div><div>23</div><div>·</div><div>0</div><div>·</div><div>1</div><div>·</div><div>2</div></div>');
		// }
	}

function init(){ 
	$('.blocknumbers').html('');
	core.simulatePast = 0;
	cycler();
	tools.displayTime();
//	let thisHour = new Date().getHours();
//	if (thisHour>8 && thisHour<20) intervalRotation = 10000; else intervalRotation = 200000;
	core.getfromAPI(line, function (){
		console.log(line + ' OK!');
		evalPast();
	}) 
}

function evalPast(){
	if (core.simulatePast>0) {
		const tstr = tools.timeConverter( Date.now() - core.simulatePast*86400000);
		const addstr = (core.simulatePast==1) ? " (ayer)" : "";
		$('span.ref').html('&nbsp;&nbsp;&nbsp;<span class="glyphicon glyphicon-time"></span>'+ tstr.substring(0, tstr.length-3) + ' ' + addstr).addClass('blink');
		$('.fulldate,.htime,.alias').hide();
		$('.timemachine span.forward').removeClass('disabled');
	} else {
		$('span.ref').removeClass('blink');
		$('.fulldate,.htime,.alias').show(); 
		$('.timemachine span.forward').addClass('disabled');
	}
}

function setTimeList(){	
	var hour = tools.timeConverter(Date.now(),true).hour;
	let index = 0;
	//if (hour >= 18) index = 2; else if (hour >= 10) index = 1; else index = 0;
	if (hour >= 14) index = 1; else if (hour >= 22) index = 2; else index = 0;
	//var cicHours = ['6:00','14:00','22:00'];
	// console.log('beginHour ::: ',beginHour)
	var cyclenex = index!=2 ? index+1 : 0;
 	
	 if (role>1) {
		beginHour = cicHours[index];
		$('.dashboard_graph').html("<div class='cycinfo'><div class='col-xs-3'><h2>Turno</h2><h2 style='margin-top:10px;color:yellow;font-size:20px'>"+ cicHours[index] +" - "+ cicHours[cyclenex] +"</h2></div><div class='col-xs-9' id='legend'></div></div>")
		if (index==0) $('.timebar').html('<div class="letters"><div>6</div><div>·</div><div>7</div><div>·</div><div>8</div><div>·</div><div>9</div><div>·</div><div>10</div><div>·</div><div>11</div><div>·</div><div>12</div><div>·</div><div>13</div><div>·</div><div>14</div></div>'); 
		if (index==2) $('.timebar').html('<div class="letters"><div>22</div><div>·</div><div>23</div><div>·</div><div>0</div><div>·</div><div>1</div><div>·</div><div>2</div><div>·</div><div>3</div><div>·</div><div>4</div><div>·</div><div>5</div><div>·</div><div>6</div></div>');
		if (index==1) $('.timebar').html('<div class="letters"><div>14</div><div>·</div><div>15</div><div>·</div><div>16</div><div>·</div><div>17</div><div>·</div><div>18</div><div>·</div><div>19</div><div>·</div><div>20</div><div>·</div><div>21</div><div>·</div><div>22</div></div>'); 	
	} else {
		$('.dashboard_graph').html("<div class='cycinfo'><div class='col-xs-3'><h2>Jornada</h2><h2 style='margin-top:10px;color:yellow;font-size:20px'>"+ startDay +" - "+ startDay +"</h2></div><div class='col-xs-9' id='legend'></div></div>")
	}
}


//window.onresize = function(){gethzDimension()};
//var resizeTimer; 
$(window).on('resize', function(e) {
 // clearTimeout(resizeTimer);
  //resizeTimer = setTimeout(function() {
		// function on end of resizing
		numberBar = 0;
		helpers.gethzDimension();
		if (hzdim>544) timerGet(); 
		init_charts()
  //}, 250);
});

var timeControl = 0;
var panelDisplayed = false;

var tools = {
	cnt: 0,
	start: true,
	weekArr: ['Dom','Lun','Mar','Mie','Jue','Vie','Sab'], 
    microStopThr: 5, //2 mins default
	thersholdtoBin: 1,
	avgCheckSecs: 60, // for getting the speed average per minutes or less that minute (not recommended) 
	intervalSecs: 20,	// related for the keebus and data time records 30 default, changed to 20 seconds to avoid problems!
	newstatus: null,
	getUrl(param){
		var url_string = window.location.href;
		var url = new URL(url_string); 
		var c = url.searchParams.get(param);
		return c
	},
	showInputs(unit, currentOrder){ 
		// db.getCollection('orders_010').updateMany({unit:"110100004", status:"fallo_envmtr"},{ $set: {status: "processing" }})
		if (currentOrder==0) {
			$('.wrapper').hide();
			$('.mod').hide();
			panelDisplayed = false;
			tools.newstatus = null;
		} else {

			if (!panelDisplayed) {
				$('.wrapper').show();
				$('.mod').fadeIn();
			}
			panelDisplayed = true;
		}
	
	//	console.log('currentOrder:::::',currentOrder)
		let now = Date.now();
		if (now > timeControl + 2000) { //anti rebound
			$('.btna.pre').click(function(){
				const id = $(this).attr('id');
				tools.newstatus = id;
			})
			$('#confirmar').click(function() {
				if (tools.newstatus!==null) {
					$.post( HOST + "/poolSAP", { unit: unit, newstatus: tools.newstatus, data: currentOrder }, function( data ) {	
						console.log(':::: showInputs c -- ',data)
					})
					$('.wrapper,.mod').slideUp('fast');
				}
			 })
			 if (tools.newstatus!==null) {
				$.post( HOST + "/poolSAP", { unit: unit, newstatus: tools.newstatus, data: currentOrder }, function( data ) {	
					console.log(':::: showInputs -- ',data)
				})
			}
			timeControl = now;
		}
		//console.log("core currentOrder",currentOrder);
	},
	timeConverterOpts: function (ts, returnObj=true){
		const a = (ts>1e12) ? new Date(ts) : new Date(ts * 1000);
		const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
		const year = a.getFullYear();
		const month = months[a.getMonth()];
		const day = a.getDate();
		const hour = a.getHours();
		const min = (a.getMinutes()<10) ? "0" + a.getMinutes() : a.getMinutes();
		const sec = (a.getSeconds()<10) ? "0" + a.getSeconds() : a.getSeconds();
		if (returnObj) return {day,month,nmonth:a.getMonth(),year,hour,min:parseInt(min),sec:parseInt(sec)}; else  
		return day + ' ' + month + ' ' + year + ' ' + hour + ':' + min + ':' + sec;  
	},
	xcd(ts=Date.now(),date=true){
		const t = this.timeConverterOpts(ts,true);
		return date ? `${t.day} ${t.month} ${t.year} ${parseInt(t.hour)<10 ? `0${t.hour}` : t.hour}:${ parseInt(t.min)<10 ? '0'+t.min : t.min }` : `${parseInt(t.hour)<10 ? `0${t.hour}` : t.hour}:${ parseInt(t.min)<10 ? '0'+t.min : t.min }`
	},
	horizontalBarLines(arr,placeholder){
		// var redcic = (cycleliner>0) ? 0.333 : 1;
		let redcic = (role>1) ? 0.333 : 1;
		//var redcic = 1;
		let dimtoPixel = Math.round( hzdim/(1508*redcic) * 100 ) / 100;
	
		
		if (dimtoPixel>1) { 
			progressBar = 1440; 
			if (role<2) dimtoPixel = 1; else if (dimtoPixel>3.333) dimtoPixel = 3.333;
		} 

	//	console.log('-----------------',dimtoPixel)

		//console.log('horizontalBarLines ----------:: dimtoPixel',dimtoPixel);
		//dimtoPixel = .5;
		//console.log('::::::: progressBar',progressBar);
		//console.log('placeholder ======= ',placeholder);
	//	$('.oeebars,.timebar').css('width',progressBar+'px');
		let bt = '';
		let cnt = 0;
		let color = ['idle','work','mcstop','failure','cleaning','','','','setup','','fallo','fallo','fallo','fallo','fallo','fallo',
			'falta','falta','person','person','otros','otros'
		];

		let lastBar = 0;	
		arr.map(function(bar){
			// bar = (bar==0) ? 'idle' : 'work';
			bt += '<div id="'+ cnt +'" class="progress-bar '+ color[bar] +'" style="width:'+ dimtoPixel +'px;"></div>';
			cnt++;
			lastBar = bar;
		})

	//	console.log('lastBar',lastBar);
	//	console.log('core.liveStatus',core.liveStatus);

		if (lastBar==1) $('#livestatus').html('<div class="processing"><h3>'+statusObj['processing'].toUpperCase()+'</h3></div>'); 
			else 
		if (lastBar==0 && (core.liveStatus=="processing" || core.liveStatus=="paused")) $('#livestatus').html('<div class="paused"><h3>'+statusObj['paused'].toUpperCase()+'</h3></div>');
		
	//	$('#livestatus').html('<div class="paused"><h3>'+statusObj['paused'].toUpperCase()+'</h3></div>');

	   //$('#oeebars').html(bt).animate({width: "100%"}, 1200);
		//console.log(bt);
		//console.log(placeholder);
		$(placeholder).html(bt);
		bt = null;
		arr = null;
  }, 
  horizontalBlocks(arr, placeholder){
		var bt = '';
		arr.map(function(bar){
				bar[0] = 1440 * (bar[0]/100);
				bt += '<div class="progress-bar bg-'+ bar[1] +'" style="width: '+ bar[0] +'px;"></div>';
		});
		$(placeholder).html(bt);
		//$(placeholder).html(bt).animate({width: "100%"}, 1200);  
  },
  horizontalbiBlock(arr, placeholder){
		var anim = false;	
		if (!anim) {
			var bt = '<div class="progress-bar bg-'+ arr[1] +'" style="width: '+arr[0]+'%"></div>'; // here the value to remove animation
			$(placeholder).html(bt);
		}else{
			var bt = '<div class="progress-bar bg-'+ arr[1] +'" style="width: 0"></div>'; 
			$(placeholder).html(bt);
			$('.bg-'+ arr[1]).animate({width: arr[0] + "%"}, 1000);
		}
	},
	arrToVector(arr,index){
		var vector = [];
		arr.map(function(vec)	{vector.push(vec[1])});
		return vector;
	},
	getMaxOfArray(numArray) {
		return Math.max.apply(null, numArray);
	},
	getAvgOfArray(numArray,index) {
		var sum = 0;
		if (typeof(index)=='undefined' || isNaN(index)) index = 1;
		for( var i = 0; i < numArray.length; i++) sum += numArray[i][index];
		if (numArray.length>0) return Math.round(sum/numArray.length*100)/100; else return 0;
	},
	objectIdFromEpoch(timestamp) {  
		if (timestamp>1e12) timestamp /= 1000;
		return parseInt(timestamp).toString(16) + "0000000000000000";
	},
	getUnixTimeObjectId(_id) {
		tm = _id.toString().substring(0,8);
		return parseInt(tm,16);
	},
	epochToISO(ms=Date.now()){
		if (isNaN(ms)) ms = 0;
		return new Date(ms).toISOString();
	},
	itemsthisValue(arr,value) { 
		var n=0;
		arr.map(function(item){ 
				if (item==value) n++;	
		})
		return {items: n, total: arr.length, perc:  Math.round( n/arr.length * 100 ) / 100  }
	},
	minsToTimeStr(mins){
		mins = parseInt(mins);
		let h = parseInt(mins/60);
		mins = mins - h*60;
		return h>0 ? `<b>${h}</b> <span class='minihm'>h</span><b> ${mins}</b> <span class='minihm'>m</span>` : `<b>${mins}</b> <span class='minihm'>m</span>`; 
	},
	grahphSmoother(arr,thr){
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
	arrayToVector: function (arr, ordinal=1){
		return arr.map(i => i[ordinal])
	},
	timetoZeroSecs(time){
		var tfsec = tools.timeConverter(time,true);
		return Date.parse(tfsec.date+'-'+tfsec.month+'-'+tfsec.year+' '+tfsec.hour+':'+tfsec.min)*1;
	},
	epochAthisHMtime(hm, daydiff){ // '10:00' 
		var hm = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : "00:00";
		var daydiff = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : 0;
		var now = new Date();		
		var h = hm.split(':');
		if (typeof(h[0])==undefined || isNaN(h[0])) h[0] = '00';
		var tsmd = Date.parse(now.getFullYear()+"/"+(now.getMonth()+1)+"/"+now.getDate()+ " " +h[0]+":"+ h[1])/1;
		//console.log('tsmd ---------------',tsmd);
		if (parseInt(now.getHours()) < h[0] && daydiff==0) daydiff = -1;
		tsmd = tsmd + 86400000 * daydiff;
		//console.log(tsmd,(now-tsmd)/1000 / 3600);
		return tsmd
		},
		timeConverter(UNIX_timestamp, returnObj){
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
		mmsecsToTime(ms){
			var x = (ms>1e12) ?  ms / 1000 : ms;
			seconds = Math.round(x % 60);
			x /= 60;
			minutes = Math.round(x % 60);
			x /= 60;
			hours = Math.round(x % 24);
			x /= 24;
			days = Math.round(x);
			return {"Days" : days, "Hours" : hours, "Minutes" : minutes, "Seconds" : seconds}
		},
		minsToTime(x){
			var days = parseInt(x/1440);
			var hours = parseInt((x - days*1440)/60);
		  	var minutes = parseInt(x - days*1440 - hours*60);
			return {"Days" : days, "Hours" : hours, "Minutes" : minutes }
		},
		swap(json){
			var ret = {};
			for(var key in json){
			  ret[json[key]] = key;
			}
			return ret
		},
		checkTime(i) {
			return (i < 10) ? "0" + i : i;
		},
		//PIN 
		formatPct(n){
			return Math.round(n*1000)/10;
		},
		displayTime() {
			var now = new Date(),
					h = this.checkTime(now.getHours()),
					m = this.checkTime(now.getMinutes());
					$("#timenow").text(h + ":" + m);
		},	 
		normalizeData(data,start,end,intervalSeconds){
			//console.log('normalizeData data ---> ',data);
			if (typeof(start)=='undefined' || isNaN(start)) var start = this.epochAthisHMtime(beginHour);
			if (typeof(end)=='undefined' || isNaN(end)) var end = Math.floor(Date.now());
			//console.log(':: normalizeData start end ',data.length +' '+ tools.timeConverter(start) + ' : '+ tools.timeConverter(end));
			var intervalmilliSecs = (typeof(intervalSeconds)=='undefined') ? this.intervalSecs*1000 : intervalSeconds*1000;
			var res = [];
			var nr = 0;
		   //console.log('length',data.length);
			// end = start + (10*intervalmilliSecs);     //debug
			var _unica = [];
			//temp commented
			//  for(var a=0;a<data.length-1;a++){ 	
			//  	if ( ( data[a][0]-data[a+1][0] )>=intervalmilliSecs) _unica.push(data[a]); //_unica.push([data[a][0],data[a][1]]);
			//  }
			// console.log('_unica',_unica);
			//console.log('data',data);
			// console.log('start 1',start);
			// console.log('start this.timetoZeroSecs(start)',this.timetoZeroSecs(start));
			
			var _tmp = 0
			for(var n=this.timetoZeroSecs(start) + intervalmilliSecs;n<end;n+=intervalmilliSecs){
				//	if (_tmp<8) console.log(_tmp + '  ' +tools.timeConverter(n)+' : '+tools.timeConverter(data[nr][0])+' '+n+' | '+data[nr][0]+' - '+(data[nr][0] - n)+'  '+data[nr][1]+' - '+(data[nr+1][0] - data[nr][0]));
					if ((data[nr][0] - n) < intervalmilliSecs * 1.2) nr++; 
					res.push([n,data[nr][1]]);
					//console.log(n,data[nr][1]);
					_tmp++;
					if (data.length - nr < 2) break;
			}
			data = _unica = null;
			//console.log('res normalize',res);
			return res; 
		},
		coreDataProcess(dset, normalize) {
			var normalize = (typeof(normalize)=='undefined') ? true : normalize; 
		//	console.log('dset',dset[0]);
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
				//arrlines = new Array(work.length).fill(0);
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
		//	console.log('res -------> ',res);
			return res;
		},
		basicGraph(placeholder,data,label,color){
			var settings = {
				xaxis: {
					color: '#324b62',
					mode: 'time',
					timezone: "browser"
				},
				legend:false,
					series: {
						curvedLines: {
							apply: true,
							active: true,
							monotonicFit: true
										},
										shadowSize: 0
					},  
				colors: [color],
					grid: {
						//backgroundColor: { colors: ["#171717", "#4F4F4F"] },
						borderWidth: {
							top: 0,
							right: 0,
							bottom: 1,
							left: 1
						}, 
						borderColor: {
							bottom: "#7F8790",
							left: "#7F8790"
						}
					}
				};
				if ($(placeholder).length){
					$.plot($(placeholder), [{
						label: label,
						data: data,
						lines: {
							fillColor: "rgba(150, 202, 89, 0.12)"
						}, 
						points: {
							fillColor: "#fff"
						}
					}], settings);
				};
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
	// arrStates: ['cleaning','failure','setup','fallo','falta','pers','otros','fallo_envtap','fallo_detmet','otros_revpes','fallo_envmtr',
	// 'fallo_encpal','otros_general','falta_mater','fallo_trans','person_descanso','falta_prod','fallo_codif','person_aseo'],
	getInfoMainAPI(line,sap){
			// console.log('-------------------:',config)
			const _this = this;
			if (sap===undefined || sap==null || sap==[] || typeof(sap)!='object') sap = [];
		
		//	console.log('beginHour');
	   //	console.log(beginHour,tools.timeConverter(tools.epochAthisHMtime(beginHour)));
			//warning
			// a lte  b gte  

			const test_past_days = 0;

			const a_time = tools.epochAthisHMtime(beginHour) + 3600000 * (role<2 ? 24 : 8) - (86400000 * test_past_days);
			const b_time = tools.epochAthisHMtime(beginHour,0) - (86400000 * test_past_days);

			const lte = tools.objectIdFromEpoch(a_time);
			const gte = tools.objectIdFromEpoch(b_time);
			// const gte = (this.simulatePast>0) ? tools.objectIdFromEpoch(tools.epochAthisHMtime(beginHour,-this.simulatePast)) : 
			// 			tools.objectIdFromEpoch(tools.epochAthisHMtime(beginHour,0));

			console.log('test_past_days',test_past_days);
			console.log('a_time',a_time);
			console.log('b_time',b_time);

			console.log('a_time substring =======',lte.substring(0,8));
			console.log('b_time substring =======',gte.substring(0,8));

			console.log('a lte :',tools.xcd(a_time)) 
			console.log('b gte :',tools.xcd(b_time))

			$.get(HOST +"/apigraph?line="+line+"&b="+ gte.substring(0,8) +"&a="+ lte.substring(0,8), function (data) { 
				if (data.dataset[0]===undefined) data.dataset = [[1543294853000,0],[1543294913000, 1]]; //avoiding zero value
				//	console.log('getInfoMainAPI > ',data);

				if (data.dataset[0]!==undefined) {
						let dset = data.dataset;		
						const ob = tools.coreDataProcess(dset,true); // <------------- important -----------------------

						console.log('ob :::: ',ob)

						let lastArrlines = ob.arrlines.slice(-1 * minsToJumpInputs);
				//		console.log('res last -------> ',lastArrlines);
						let smr = 0;
						for(let ar=0;ar<lastArrlines.length;ar++){
							if (lastArrlines[ar]==2) lastArrlines[ar] = 0;
							smr += lastArrlines[ar]; 
						}
						const clonedOrder = Object.assign({}, _this.dataOrder);				
						clonedOrder.idTime = tools.epochToISO(Date.parse(clonedOrder.idTime) - minsToJumpInputs*6e4);

						// sap[sap.length-1][1] //lastest SAP value, 3: setup, 4L cleaning
						// PIN merger

						if (role>1 && sap[0]!==undefined && sap[sap.length-1][1]!=3 && sap[sap.length-1][1]!=4) {
					//	if (role>1) {
						//	_numStops = 10;
							console.log(':::::::::: role ', role)
							if (smr < (_numStops+1 || 1)) { 
								tools.showInputs(unit, clonedOrder);  
								let sta = tools.newstatus || core.liveStatus;
								$('#livestatus').html('<div class="'+ sta.split('_')[0] +'"><h3>' + sta.replace("_"," ") + '</h3></div>') //ok	
							}
							else if (ob.arrlines.slice(-1)==1) tools.showInputs(unit, 0)
						}
						// tools.showInputs(unit, 0) //force 
						// console.log("::::::::: core dataorder",core.dataOrder);

						const oee = tools.itemsthisValue(ob.arrlines,1); // 1 -> working
						oee.microstops = ob.tm_microStops;
						oee.stops = oee.total - oee.items - ob.tm_microStops;
						arrStates.forEach(a => oee[a]=0);
		        
					//	{items: 377, total: 868, perc: 0.43, microstops: 38, perc: 0.43 ,stops: 453 ,total: 868 }
					//	console.log('ob',ob);
						
						$('.medtext').html(parseInt(ob.avgSpeedAbs)+'<span class="micro">u/m</span>');
						graphs.init_echarts(parseInt(ob.avgSpeedAbs),_this.dataOrder.tops_2); 
				
						if (_this.dataOrder['num_items']!==undefined) { 
							const minstogo = (ob.avgSpeedAbs!=0) ? (_this.dataOrder.num_items*_this.dataOrder.items_box - _this.dataOrder.RCN2*_this.dataOrder.items_box)/ob.avgSpeedAbs : 0;
							if (tools.minsToTime(minstogo).Minutes > -1) $('#timetogo').html(tools.minsToTime(minstogo).Days + 'd '+ tools.minsToTime(minstogo).Hours + 'h '+ tools.minsToTime(minstogo).Minutes + 'm ');
							// + '<span class="medium glyphicon glyphicon-time" aria-hidden="true"></span>');
						}
						// console.log('sap',sap);
					//	 console.log('arrlines',ob.arrlines);	
						 const statusrrSwap = tools.swap(statusrr);
					//	 const apir = tools.arrayToVector(sap,1);
					//	 console.log('apir',apir);

				
						// replace arrlines status with some SAP status 

						const blocks = [];
						const block = {};
						let bflag = 0;
						//let laststatus = null;
						let redcic = (role>1) ? 0.333 : 1;
						let dimtoPixel = Math.round( hzdim/(1508*redcic) * 100 ) / 100;
						if (dimtoPixel>1 && role<2) dimtoPixel = 1; 
						let lastLine = 2;
						let lastn = 0;
 						for(let n=0;n<ob.arrlines.length-1;n++){	
							//console.log('SAP -------------',sap[n][1])
							if (sap[n]!==undefined && ob.arrlines[n]==0 && sap[n][1]>2){
								 //console.log('::::::::::::::::' + n,sap[n][1])
								 //console.log(sap[n][1],statusrrSwap[sap[n][1]])
								 const statusName = statusrrSwap[sap[n][1]];
								 ob.arrlines[n] = sap[n][1];
								 //blocks[sap[n][1]] = bflag++;
								 bflag++;
								// laststatus = statusName; // for the name instead of the number *1
								// let statusName = statusrrSwap[sap[n][1]].split('_')[0];
								 oee[statusName]++; 
								 if (statusName.indexOf('_')!=-1) oee[statusName.split('_')[0]]++;
								 lastLine = sap[n][1];
							} else {
								//console.log('1::::::::: ' + n, sap[n][1])
								//block[sap[n][1]] = [bflag,n]; // *1
								if (bflag>minsToJumpInputs) {
									//console.log('2:::::::::' + n, lastLine)
									blocks.push(Object.assign({}, block)); // avoid changing the value bu reference, *useless, just for block console*
									$('.blocknumbers').append(`<div style="left:${(bflag/2 + (n-bflag)) * dimtoPixel}px" class="bnumber">${lastLine}</div>`);
								}
								bflag = 0;
							}
							lastn = n;
						}
						if (bflag>minsToJumpInputs){ //last values
							//block[sap[n][1]] = [bflag,n]; 
							//blocks.push(Object.assign({}, block)); // *useless, just for block console*
							$('.blocknumbers').append(`<div style="left:${(bflag/2 + (n-bflag) - minsToJumpInputs) * dimtoPixel}px" class="bnumber">${lastLine}</div>`);
						}

				//		console.log('blocks :::::::::::::::::::::',blocks)	
				//		console.log('oee :::::::::::::::::::::',oee)

						if (sap[lastn]!==undefined) core.liveStatus = statusrrSwap[sap[lastn][1]];
						//let strC3 = '';
						let strC2 = '';
						//let n2 = 0; 
						let totalStopsSAP = 0;
						let noCheck = ['perc','stops','microstops','fallo','items','total','otros'];
						Object.entries(oee).forEach(([key, val]) => {
							//console.log(key + ' ' + val); 
							
							let origKey = key;
							if (noCheck.indexOf(key)==-1) {
								if (key=='setup') key = 'Cambio formato';
								if (key=='cleaning') key = 'Limpieza';
								if (val>0) { 
									totalStopsSAP += val;
									// two columns disabled commented out
									// if (n2<4) {
									// 	strC2 += `<li>${key}:&nbsp;&nbsp;&nbsp;&nbsp;<span class='pct'>${tools.minsToTimeStr(val)}</span></li>`;
									// //	strC2 += `<li>${key}:&nbsp;&nbsp;&nbsp;&nbsp;<span class='pct'>${tools.minsToTimeStr(val)}</span> · ${tools.formatPct(val/oee.total)}%</li>`;
									// 	n2++
									// } else {
									// 	strC3 += `<li>${key}:&nbsp;&nbsp;&nbsp;&nbsp;<span class='pct'>${tools.minsToTimeStr(val)}</span></li>`; 
									// //	strC3 += `<li>${key}:&nbsp;&nbsp;&nbsp;&nbsp;<span class='pct'>${tools.minsToTimeStr(val)}</span> · ${tools.formatPct(val/oee.total)}%</li>`; 
									// }
									strC2 += `<li><div><div style='width:50%;float:left'><span class='numstate'><b>${statusrr[origKey]}</b></span> ${key}:</div><div style='float:left;width:50%'><span class='pctr'>${tools.minsToTimeStr(val)}</span></div></div></li>`;
								}	
							}
						})

	
						$('#legend').html(`<div class='row'><div class='col-sm-5'><ul>
							<li>Marcha:&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<span class='pct'>${tools.minsToTimeStr(oee.total-oee.stops-oee.microstops)}</span></li>	
							<li>Paradas:&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<span class='pct'>${tools.minsToTimeStr(oee.stops - totalStopsSAP)}</span></li>
							<li>Microparos: &nbsp<span class='pct'>${tools.minsToTimeStr(oee.microstops)}</span></li></ul></div>
							<div class='col-sm-7'><ul class="seclegend">${strC2}</ul></div>
							</div>`)
						// <div class='col-sm-4'><ul>${strC3}</ul></div>
				
						
						var wa = [
								  oee.items/oee.total,
								  (oee.stops -  oee.setup || 0)/oee.total,
								  oee.microstops/oee.total,
								//  oee.failure/oee.total,
								  oee.setup/oee.total,
								  oee.cleaning/oee.total,
								  1-((core.dataOrder.items_box * core.dataOrder.RCN2)/core.dataOrder.RCN1)
						];
						const legs = ['proces.','parada','mcparo','setup','limpza.','scrap'];
						//var legs = ['proces.','parada','mcparo','en fallo','limpza.','setup','scrap'];
						for(let w=0;w<wa.length;w++) {
							let value = parseInt(100*wa[w]);
							//console.log(legs[w],value);
							// console.log(':::::value',value); 
							if (value<0) value = 0;
							if (!isNaN(value)) $('.widget_summary.w_'+w+' h1.workingpctext').html('<span class="microm">'+legs[w]+'</span>' + value+'% ');
							if (legs[w]=='scrap') $('.widget_summary.w_'+w+' h1.workingpctext').addClass('addscrap');
							$('.widget_summary.w_'+w+' .progress-bar').css("width",value+'%');
						}

						//console.log(ob.arrlines)
					//	$('#line_'+ numberBar).html('<h1>'+lines[unit]+'</h1>');
						$('#'+unit+' .line').html('<h1>'+lines[unit]+'</h1>');
					//	$('#'+unit+' .panref').text(_this.dataOrder.aliasref); //to do 
					//	console.log('unit ',unit);
					//	tools.horizontalBarLines(ob.arrlines, '#oeebars_' + numberB ar);
						if (config.isSingle) {
							tools.horizontalBarLines(ob.arrlines, '#oeebars_0');
						} else {
							tools.horizontalBarLines(ob.arrlines, '#oeebars_' + unit);
						}
					//	if (!config.isSingle) numberBar++;

						$('#speed_2').animateNumber({ number: ob.avgSpeed });
						// tools.horizontalbiBlock([29,'orange'], '#oeebarperc');
						// basicGraph('#chart_speed',tools.grahphSmoother(ob.onWorkonly,3),'w', '#1ea6eb');
						// console.log('onWorkonly',tools.getAvgOfArray(ob.onWorkonly,1));
						// console.log(ob.work[ob.work.length-1]);

						if (ob.work[0]!==undefined) {
							if (ob.work[ob.work.length-1][1]==0) $('#speed_1').addClass('zerospeed'); else $('#speed_1').removeClass('zerospeed');
							if (ob.work[ob.work.length-1][1]>=ob.avgSpeed) $('#speed_1').addClass('overAVGspeed'); else $('#speed_1').removeClass('overAVGspeed');
							$('#speed_1').animateNumber({ number: ob.work[ob.work.length-1][1] });
						}
						
						if (showGraph) tools.basicGraph('#chart_speed',tools.grahphSmoother(ob.work,3),'w','cyan');// '#1ea6eb');
					
						//basicGraph('#chart_plot_05',workbinary,'w', '#EA112F'); 	
						//console.log('counter ------ > ',tools.cnt + ' - ' + tools.start);
						if (tools.cnt > 1440) { tools.cnt = 0; tools.start = true };
						//console.log('--------- txtdval_0',oee.perc);  
						if (!isNaN(oee.perc)) {
							graphs.drawDoughnut(oee.perc * 100,'canvasDoughnut_0','#txtdval_0');
							graphs.drawCircle(oee.perc * 100,'#txtdval_0');
						}
						//	tools.drawDoughnut(81,'canvasDoughnut_1','#txtdval_1'); //temp
					    		
						//[20, 8, 32, 38, 28, 29, 32] //temp
						// var arrb = [20, 18, 32, 38, 28, 29, 32].reverse();
						// $('#labelbars').text('');
						// graphs.drawSparklines(arrb); 
				 }
				 delete data.dataset;
				 dset = null;
				 oee = [];
				 //delete ob.arrlines;

				 console.log('line ----------------------- ', line)

				 if (_this.checkHistorics && tools.start) { _this.getHistoricDataset(line); tools.start = false};
			})
	},
	getHistoricDataset(line){
			const days = 7;
			const startingTime = "06:00";
			//console.log('less than:',tools.timeConverter(tools.epochAthisHMtime("00:00")));
			const requests = [];
			const adpYesd = (this.simulatePast>0) ? -1*this.simulatePast : 0;  
			for(let d=0;d<days+1;d++){

			//	$.get(HOST +"/apigraph?line="+line+"&b="+ gte +"&a="+ lte, function (data) { 
					const a = tools.objectIdFromEpoch(tools.epochAthisHMtime(startingTime,-d+adpYesd));
					requests.push($.get(HOST+"/apigraph?line="+line+"&a="+ a.substring(0,8) +"&limit=1"));

				//	console.log(HOST+"/apigraph?idDevice="+unit+"&param="+param+"&a="+tools.objectIdFromEpoch(tools.epochAthisHMtime(startingTime,-d+adpYesd))+"&limit=1")
			}
			//https://keebus.com/delay?t=50
			let unitsDay = [];
			let speedDay = [];
			let histdays = ''; 
			
			// console.log('requests ::::::', requests) 
 
			$.when.apply($,requests).done(function(){
			//	console.log('arguments ----------------',arguments)
				for(let n=0;n<arguments.length-1;n++){
				//		console.log('arguments n 0',arguments[n][0]);
				//		console.log(tools.timeConverter(arguments[n][0][0]), arguments[n][0][1]);
						unitsDay[n] = arguments[n][0][1] - arguments[n+1][0][1];
						speedDay[n] = parseInt(unitsDay[n]/1440);
						//console.log(tools.timeConverter(arguments[arguments.length-2 - n][0][0]), arguments.length-2 - n);
						var hite = tools.timeConverter(arguments[arguments.length-2 - n][0][0],true).date;
						if (hite<10) histdays += '&nbsp;' + hite + "&nbsp;&nbsp;&nbsp;"; else histdays += hite + "&nbsp;&nbsp;&nbsp;";
				}
		//		histdays = histdays.reverse();
				// console.log('unitsDay :::::::::::::: ',unitsDay); 		
				// console.log('histdays :::::::::::::: ',histdays); 
				speedDay.reverse(); 
				let speedstr = '';
				for(let s=0;s<speedDay.length;s++) {
					//console.log(s,speedDay[s]);
					if (isNaN(speedDay[s]) || typeof(speedDay[s])=='undefined') speedDay[s] = 0;
					if (speedDay[s]<10) speedstr += "&nbsp;" + speedDay[s] + "&nbsp;&nbsp;&nbsp;"; else speedstr += speedDay[s] + "&nbsp;&nbsp;&nbsp;"
				};
				
				this.itemsToday = core.counters['CN1'] - arguments[0][0][1];
				
				$('#labelspeed').html(speedstr);
				$('#labelbars').html(histdays);
				$('#todayunits').text(this.itemsToday);
				//console.log('counters',core.counters);
			
				//speedDay.push();
			
				//console.log('speedDay',speedDay);		
				//[0, 8, 32, 28, 29, 32]
				$('.loading').hide();	

				graphs.drawSparklines(speedDay);
				//console.log('core.dataOrder',core.dataOrder);
				//console.log('time',core.ts - tools.epochAthisHMtime(startingTime,adpYesd));
				//const minstoday = (core.ts - tools.epochAthisHMtime(startingTime,adpYesd)) / 60000;
				//console.log('unitsDay',unitsDay);
				//var speedToday = this.itemsToday / minstoday;
				//console.log('speedToday',speedToday); 
				//speedToday = 100*speedDay/core.dataOrder['tops_2'];
				//var speedYesterday = 100*speedDay[0]/core.dataOrder['tops_2'];
				//moved
				//init_echarts(parseInt(speedToday));
				arguments[0] = null;
			})
			
	},
	getfromAPI(line,callback){ 
		    const _this = this;

			const unit = unitsLines[line].unit;
			const param = unitsLines[line].cnt;

			$.get( HOST+"/api/read/?line=" + line, function(data) { 
					//every 20 secs day: 4320 = 86400 / 20
					const reads = data[0].reads;
				//	console.log("unit ------ ",unit);
				console.log("::::::::::: getfromAPI",data[0]);
				//	console.log("::::::::::: reads",reads);
					const tm = tools.timeConverter(new Date().getTime()/1000,true);
					$('#lasttime').text('last: ' + tm.hour + ':' + tm.min + ':' + tm.sec);
					const wanted = ['IL0','CN1','CN2','CN3'];	
				// horizontalBlocks([[75,'green'],[15,'blue'],[25,'red'],[75,'orange'],[8,'green'],[35,'red'],[85,'blue']]);
				 
					for (let key in reads) { 
						//console.log("::::::::::: key",key);

						if (reads.hasOwnProperty(key)) {

						//	console.log("::::::::::: reads",reads);

								if (wanted.indexOf(reads[key].k)!=-1) {
								
										//temp 
										if (reads[key].k=='IL0') {
											if (unit=='110100001') reads[key].v = reads[key].v / 10; else reads[key].v = reads[key].v / 1000;
										}	
										
										if (reads[key].k.indexOf('CN')!=-1) {
											 //console.log("::::::::::: reads key ",reads[key].k);
											_this.counters[reads[key].k] = reads[key].v; 
										}
									 	_this.counters['CN1'] = _this.counters[param];

										//$('#' + reads[key].k).animateNumber({ number: reads[key].v });
										$('#' + reads[key].k).html(reads[key].v + 'A<span class="minig glyphicon glyphicon-flash" aria-hidden="true"></span>');
								}
						}

				//		console.log("::::::::::: _this.counters ",_this.counters);

					}
					core.getAPIorder(line, tools.epochAthisHMtime(beginHour), (data)=>{

						   // console.log('API data', data[data.length-1])
						  // console.log('beinghour',beginHour)
						//	console.log('tools.epochAthisHMtime(beginHour)',tools.epochAthisHMtime(beginHour))
							// console.log('sapInfo',data);
							// console.log(' =======> ',core.dataOrder);
							 //console.log('-> today ',core.itemsToday);
							_this.getInfoMainAPI(line,data); 
							if (config.isSingle) _this.getDatasetShifts(unit,param); 
							//callback(line);
					})
					delete data.reads;
		}) 
	},
	getAPIorder(line, gte=0, callback){ 
			const _this = this;
			//if (typeof(gte)=='undefined' || isNaN(gte)) var gte = 0; //get all
			let simpOrd = [];

			if (config.isSingle) $('.header').html('<span id="line">' + line +'</span>'); 
			// onlyLastOne false by default


			$.get(HOST+"/api/readOrders/?line=" + line + "&gte=" + gte, function(data) { 
					
					if (data[0]!==undefined) {
						_this.dataOrder = data[0];
						 core.dataOrder = data[0];
						_this.dataOrder['secsToNow'] = parseInt(_this.ts/1000) - _this.dataOrder['time_start'];
					//	if (data[0].status===undefined) data[0].status = "processing";
						console.log('status :: >',data[0].status);
						console.log('data[0] :: >',data[0]);
			
						if (data[0].status && statusObj[data[0].status]) {
							$('#livestatus').html('<div class="'+data[0].status+'"><h3>'+statusObj[data[0].status].toUpperCase()+'</h3></div>');
						}	

						this.liveStatus = statusObj[data[0].status];
			
					//	console.log('this.liveStatus',this.liveStatus)

						//console.log('core.ts',_this.ts);
						//console.log(data[data.length-1].idTime + ' -> '+  data[0].idTime);
						$('#speed_3').text(data[0].tops_2);
						
						// var color = ['idle','work','mcstop','error']; above 
						//basic array date/status
						for (let e=0;e<data.length;e++){
							//console.log(data[e].idTime,data[e].status);
							if (data[e].status===undefined) data[e].status = "processing";
							//console.log(data[e].idTime,data[e].status);
							//console.log(Date.parse(data[e].idTime)*1,data[e].status);
							// if (data[e].ref==data[0].ref) 
							simpOrd.push([Date.parse(data[e].idTime)*1,statusrr[data[e].status]]);
							//console.log([Date.parse(data[e].idTime)*1,statusrr[data[e].status]]);
						}
						//console.log('simpOrd',simpOrd);
						//console.log('simpOrd start end ',tools.timeConverter(simpOrd[simpOrd.length-1][0]) + ' : '+ tools.timeConverter(simpOrd[0][0]));
						//tools.basicGraph('#chart_plot_02',simpOrd,'', '#ba4aff'); //temp
						simpOrd.reverse(); 
						const norma = tools.normalizeData(simpOrd,simpOrd[0][0],simpOrd[simpOrd.length-1][0],60);		
						//:::::: 
						//	for (e=0;e<1000;e++) console.log(norma[e][0]+' '+tools.timeConverter(norma[e][0]),norma[e][1]);
						//::::::
						$('#ref h2').text(data.ref);
						if (!config.isSingle) $('#'+unit+' .panref').text(_this.dataOrder.aliasref); 
						let time_start = '';
						let timestr = '';
						if (data[0].time_start !== '0000-00-00T00:00:00.000Z') {
							var time = tools.mmsecsToTime(parseInt(_this.ts/1000) - data[0].time_start);
							timestr = time.Days+'d '+time.Hours+'h '+time.Minutes+'m';
							time_start = tools.timeConverter(data[0].time_start);
						} 
						// if (config.isSingle) $('.header').html('<span id="line">' + lines[unit] +'</span> orden<span>'+ data[0].ref +'</span><span class="fulldate">'+tools.timeConverter(data[0].time_start)
						// +'</span><span class="big glyphicon glyphicon-off" aria-hidden="true"></span><span class="htime">'+time.Days+'d '+time.Hours+'h '+time.Minutes+'m</span>');			
						const newline = (hzdim<400) ? '<br/>' : '';	
						//console.log('hzdim::::::::::::::::::',hzdim);
						if (config.isSingle) {
							$('.header').html('<span id="line">' + line +'</span><span class="ref">'+ data[0].ref +'</span>'+newline+'<span class="alias">'+ data[0].aliasref +
						'</span><span class="fulldate">'+ time_start +'</span><span class="htime">'+timestr+'</span>');
						}		
						//$('.alias').css('font-size','.4em');
						// data[0].num_items += 200000; //temp Warning!!!!! 

						const pct = Math.round(data[0].RCN /(data[0].num_items * data[0].items_box) * 1000) / 10;  
						console.log('pct',pct);

						tools.horizontalbiBlock([pct,'blue'], '#oeebarperc'); 
						$('.hzbar h2.center').html('<span class="white">'+Math.round(data[0].RCN/data[0].items_box) +'</span> cajas ('+ data[0].items_box + ') <span class="glyphicon glyphicon-arrow-right" aria-hidden="true"></span> ' + data[0].RCN);
						$('.hzbar h2.right').text(data[0].num_items);
						$('#fullpct').html('<span class="big '+((pct>=100) ? 'red' : '')+'"><b>'+pct+'</b>%</span>');
						simpOrd = null;
						//console.log('norma',norma.length); 
						delete data[0];
						callback(norma);
				} else {
						callback(null)
				} 
				
			}) 
	},
	getDatasetShifts: function(unit,param){

		var hour = tools.timeConverter(this.ts,true).hour;
		var min = tools.timeConverter(this.ts,true).min;
		console.log({hour:hour,min: min});
		//hour = 2;


		// var shifts = [6,14,22];
		// var turno = ['6:00 - 14:00','14:00 - 22:00','22:00 - 6:00'];
		// var cicHours = ['6:00','14:00','22:00'];

		var g = shifts[1]; 
		var difh = shifts[0] + hour;
		if (hour >= shifts[0]) {  
			for(var g=hour;g>-shifts[1];g--) {
				if (shifts.indexOf(g)!=-1) break;
			}; 
			difh = hour - g;
		}
		var hc1 = shifts[1]; 
		var hc2 = shifts[2]; 

	//	var orderShifts = [3,1,2];  //g:18  0->3 1->1 2->2   g:10  0->2 1->3 2->1  g:2  0->1 1->2 2->3  
		if (g==14) { 
			hc1 = shifts[0]; 
			hc2 = shifts[1]; 
		//	orderShifts = [2,3,1] 
		} else if (g==6) { 
			hc1 = shifts[2]; 
			hc2 = shifts[0]; 
		//	orderShifts = [1,2,3] 
		};


		// var shifts = [6,14,22];
		// var turno = ['6:00 - 14:00','14:00 - 22:00','22:00 - 6:00'];
		// var cicHours = ['6:00','14:00','22:00'];
		var orderShifts = [1,2,3];
		//if (hour>=6 && hour<14) orderShifts = [3,2,1]; else if (hour>=14 && hour<22) orderShifts = [3,1,2]; else orderShifts = [1,2,3];
		if (hour>=6 && hour<14) orderShifts = [2,3,1]; else if (hour>=14 && hour<22) orderShifts = [3,1,2]; else orderShifts = [1,2,3];

		//console.log('orderShifts',orderShifts)

		// var g = 18; 
		// var difh = 6 + hour;
		// if (hour >= 2) {  
		// 	for(var g=hour;g>-10;g--) {
		// 		if (shifts.indexOf(g)!=-1) break;
		// 	}; 
		// 	difh = hour - g;
		// }
		// var hc1 = 10; var hc2 = 18; 
		// var orderShifts = [3,1,2];  //g:18  0->3 1->1 2->2   g:10  0->2 1->3 2->1  g:2  0->1 1->2 2->3  
		// if (g==10) { 
		// 	hc1 = 2; hc2 = 10; 
		// 	orderShifts = [2,3,1] 
		// } else if (g==2) { 
		// 	hc1 = 18; hc2 = 2; 
		// 	orderShifts = [1,2,3] 
		// };

		
		//console.table({hour:hour,g:g,difh:difh});
		// https://api.keebus.com/read/
		var a = tools.epochAthisHMtime(hour + ':' + min) + 6e4
		var b = tools.epochAthisHMtime(hour + ':00') - (3600000 * (16 + difh)); //- 28800000;
	
		//warning! checking for yesterday
		if (this.simulatePast > 0) { a -= 86400000*this.simulatePast; b -= 86400000*this.simulatePast};	
		 
		//console.log(tools.timeConverter(a),tools.timeConverter(b));

		function handleApigraph(data){

		//	console.log('apigraph data',data.dataset[0]);

			if (data.dataset[0]!==undefined) {
					data = data.dataset;
					// for(var n=0;n<data.length;n++) arr.push([Date.parse(data[n].idTime)*1, data[n].reads[0].v]); //make bidimensional array 
					data = tools.normalizeData(data,b,a);
					var timetArr = [];
					var cnt = 0;
					var shfArr = [[],[],[]];

					// orderShifts = [1,2,3]; 
			
					for(var n=0;n<data.length;n++){	
							timetArr = tools.timeConverter(data[n][0],true);
							
							// console.log('timetArr.hour',timetArr.hour)
							// console.log('data[n]',data[n])	

							if (timetArr.hour == hc1 && cnt==0) cnt++; 
							if (timetArr.hour == hc2 && cnt==1) cnt++;
							//shfArr[cnt].push([data[n][0],data[n][1]]);
							shfArr[cnt].push(data[n]); 
							//shfArr[cnt].push([tools.timeConverter(data[n][0],false),data[n][0],data[n][1]]); //TO DO: remove firts item (full date) 
					}
					//console.log('shfArr[0]',shfArr[0])

					var shifts = {arr: shfArr, order: orderShifts};
					shifts.start = shifts.arr[0][0];
					shifts.end = shifts.arr[2][shifts.arr[2].length-1];
					shifts.items = [0,0,0];
					shifts.speed = [0,0,0];  

					if (shifts.end!==undefined) {

					// console.log(tools.timeConverter(shifts.arr[0][0][0]),shifts.arr[0][0][1]);
					// console.log(tools.timeConverter(shifts.arr[1][0][0]),shifts.arr[1][0][1]);
					// console.log(tools.timeConverter(shifts.arr[2][0][0]),shifts.arr[2][0][1]);
					// console.log('end',tools.timeConverter(shifts.end[0]),shifts.end[1]);

						//console.log('shifts.start ',tools.timeConverter(shifts.start[0]));
						//console.log('shifts.end ',tools.timeConverter(shifts.end[0]));
						if (shfArr[2][0]!==undefined) shifts.items[2] = shifts.end[1] - shifts.arr[2][0][1];
						if (shfArr[1][0]!==undefined) shifts.items[1] = shifts.arr[2][0][1] - shifts.arr[1][0][1];
						if (shfArr[0][0]!==undefined) shifts.items[0] = shifts.arr[1][0][1] - shifts.arr[0][0][1]; 
					
						// console.log('shfArr[0]',shfArr[0])
						// console.log('shfArr[0][0]',shfArr[0][0])
						// console.log('shfArr[0][0]',shfArr[0][0])

						shifts.speed[2] = parseInt(shifts.items[2] / ((shifts.end[0] - shifts.arr[2][0][0])/6e4));
						shifts.speed[1] = parseInt(shifts.items[1] / 480);
						shifts.speed[0] = parseInt(shifts.items[0] / 480);


						for(var s=0;s<3;s++){
							if (shifts.order[s]==2 || shifts.order[s]==3) $("#sf"+s).addClass('moon');
							//$("#sf"+s + " .title").text(turno[s] +' '+shifts.order[s]);
							$("#sf"+s + " .title").text(turno[shifts.order[s]-1]);
							$("#sf"+s + " h1").text(shifts.speed[s] || 0);
							//$("#sf"+s).text(shifts.speed[s]);
							var unds = (shifts.items[s]!=1) ? 'unds' : 'unidad';
							$("#sf"+s+" h4").html(shifts.items[s] + '<span class="micround">'+unds+'</span>');
						//	$("#bsf"+s).html(shifts.items[s] + '<span class="micround">'+unds+'</span>');
						}
					}  
					//console.log('shifts',shifts);
					shfArr = [];  
					delete data.dataset;
					// monit
					//console.log(shifts.arr[0]); //console.log(tools.coreDataProcess(shifts.arr[0]),false);
					return shifts;
			} 	
		}
 
		cache = getStorage(unit) || undefined;

		console.log(`CACHE -----${unit} `,cache)
		let time_passed = cache ? (Date.now() - cache.time) : 0;

		if (cache===undefined || time_passed > CACHE_TIME) {

			$.get(HOST+"/apigraph?idDevice=" + unit +"&param="+ param +"&a="+ (tools.objectIdFromEpoch(a)).substring(0,8) +"&b="+(tools.objectIdFromEpoch(b)).substring(0,8) +"&limit=5000", function(data) {
				console.log('::---------------              :::::::::::');
				console.log('::--------------- NO CACHE for :::::::::::',unit);
				console.log('::---------------              :::::::::::\n');
				setStorage(unit, { time: Date.now(), data: data } )
				handleApigraph(data)
			})

		} else {
			console.log('::: from cache data :::::::::::',cache);
			handleApigraph(cache.data)
		}
	}
}

// orders https://api.keebus.com/readOrders/?unit=110100003&limit=3


// function endTask(){
// 		console.log('End of task!');
// 	 //var sap = core.getAPIorder(tools.epochAthisHMtime(beginHour));  //ex: 1541754360
	 
// }
  
const graphs = {
	drawCircle: function drawCircle(value,txtplaceholder){
		var color = '#fdb313'; //'#1dbe2f';
		$('#circle').html('<svg height="100%" viewBox="0 0 42 42" class="donut"><circle class="donut-ring" cx="21" cy="21" r="15.91549430918954" fill="transparent" stroke="#FFF" stroke-width="7"></circle><circle class="donut-segment" cx="21" cy="21" r="15.91549430918954" fill="transparent" stroke="'+color+'" stroke-width="7" stroke-dasharray="'+ 
		value +' '+ (100-value) +'" stroke-dashoffset="25"></circle></svg>')
		$(txtplaceholder).animateNumber({ number: value }, function (){
			$(txtplaceholder).html((value<10) ? '&nbsp;' + parseInt(value) : parseInt(value));
		});
	},
	drawDoughnut: function drawDoughnut(value,id,txtplaceholder){
		// Doughnut chart
		if ($('#'+id).length && !isNaN(value) && value>=0 && value < 101){ 
			$(txtplaceholder).animateNumber({ number: value }, function (){
				$(txtplaceholder).html((value<10) ? '&nbsp;' + parseInt(value) : parseInt(value));
			});
			
			var ctx = document.getElementById(id);
			var data = {
			labels: [
				"Worl",
				"Idle",
				"Gray Color",
				"Green Color"
			],
			datasets: [{
				data: [value, 100-value],
				borderWidth:'1',
				backgroundColor: [
				"#1dbe2f",
				"#CCCCCC",
				"#26B99A",
				"#9B59B6",
				],
				hoverBackgroundColor: [
				"#1dbe00",
				"#DDDDDD",
				"#36CAAB",
				"#B370CF",
				]
			}]
			};
			var canvasDoughnut = new Chart(ctx, {
			type: 'doughnut',
			tooltipFillColor: "rgba(51, 51, 51, 0.55)",
			data: data,
			options: {cutoutPercentage:60}
			})
		}
	},  
	drawSparklines: function drawSparklines(array) {	
		if(typeof (jQuery.fn.sparkline) === 'undefined'){ return; }
	//	console.log('init_sparklines'); 
			$(".sparkline_one").sparkline(array, {
				type: 'bar',
				chartRangeMin:0, //important 
				height: 100,
				barWidth: 24,
				colorMap: {
					'7': '#a1a1a1'
				},
				barSpacing: 6,
				barColor: '#27bcff'
			})
	},
	init_echarts: function init_echarts(value,reference) {

		if( typeof (reference) === 'undefined') var reference = 100;
		if( typeof (echarts) === 'undefined'){ return; }
	
		var theme = {
			color: [
				'#26B99A', '#34495E', '#BDC3C7', '#3498DB',
				'#9B59B6', '#8abb6f', '#759c6a', '#bfd3b7'
			],
	
			title: {
				itemGap: 8,
				textStyle: {
					fontWeight: 'normal',
					color: '#408829'
				}
			},
	
			dataRange: {
				color: ['#1f610a', '#97b58d']
			},
	
			toolbox: {
				color: ['#408829', '#408829', '#408829', '#408829']
			},
	
			tooltip: {
				backgroundColor: 'rgba(0,0,0,0.5)',
				axisPointer: {
					type: 'line',
					lineStyle: {
						color: '#408829',
						type: 'dashed'
					},
					crossStyle: {
						color: '#408829'
					},
					shadowStyle: {
						color: 'rgba(200,200,200,0.3)'
					}
				}
			},
	
			dataZoom: {
				dataBackgroundColor: '#eee',
				fillerColor: 'rgba(64,136,41,0.2)',
				handleColor: '#408829'
			},
			grid: {
				borderWidth: 0
			},
	
			categoryAxis: {
				axisLine: {
					lineStyle: {
						color: '#408829'
					}
				},
				splitLine: {
					lineStyle: {
						color: ['#eee']
					}
				}
			},
	
			valueAxis: {
				axisLine: {
					lineStyle: {
						color: '#408829'
					}
				},
				splitArea: {
					show: true,
					areaStyle: {
						color: ['rgba(250,250,250,0.1)', 'rgba(200,200,200,0.1)']
					}
				},
				splitLine: {
					lineStyle: {
						color: ['#eee']
					}
				}
			},
			timeline: {
				lineStyle: {
					color: '#408829'
				},
				controlStyle: {
					normal: {color: '#408829'},
					emphasis: {color: '#408829'}
				}
			},
	
			k: {
				itemStyle: {
					normal: {
						color: '#68a54a',
						color0: '#a9cba2',
						lineStyle: {
							width: 1,
							color: '#408829',
							color0: '#86b379'
						}
					}
				}
			},
			map: {
				itemStyle: {
					normal: {
						areaStyle: {
							color: '#ddd'
						},
						label: {
							textStyle: {
								color: '#c12e34'
							}
						}
					},
					emphasis: {
						areaStyle: {
							color: '#99d2dd'
						},
						label: {
							textStyle: {
								color: '#c12e34'
							}
						}
					}
				}
			},
			force: {
				itemStyle: {
					normal: {
						linkStyle: {
							strokeColor: '#408829'
						}
					}
				}
			},
			chord: {
				padding: 4,
				itemStyle: {
					normal: {
						lineStyle: {
							width: 1,
							color: 'rgba(128, 128, 128, 0.5)'
						},
						chordStyle: {
							lineStyle: {
								width: 1,
								color: 'rgba(128, 128, 128, 0.5)'
							}
						}
					},
					emphasis: {
						lineStyle: {
							width: 1,
							color: 'rgba(128, 128, 128, 0.5)'
						},
						chordStyle: {
							lineStyle: {
								width: 1,
								color: 'rgba(128, 128, 128, 0.5)'
							}
						}
					}
				}
			},
			gauge: {
				startAngle: 225,
				endAngle: -45,
				axisLine: {
					show: true,
					lineStyle: {
						color: [[0.2, '#86b379'], [0.8, '#68a54a'], [1, '#408829']],
						width: 8
					}
				},
				axisTick: {
					splitNumber: 10,
					length: 12,
					lineStyle: {
						color: 'auto'
					}
				},
				axisLabel: {
					textStyle: {
						color: 'auto'
					}
				},
				splitLine: {
					length: 18,
					lineStyle: {
						color: 'auto'
					}
				},
				pointer: {
					length: '90%',
					color: 'auto'
				},
				title: {
					textStyle: {
						color: '#333'
					}
				},
				detail: {
					textStyle: {
						color: 'auto'
					}
				}
			},
			textStyle: {
				fontFamily: 'Arial, Verdana, sans-serif'
			}
		};
	
		if ($('#echart_gauge').length ){ 
			var echartGauge = echarts.init(document.getElementById('echart_gauge'), theme);
			//console.log('init_echarts',value+' '+reference);
			var pctvalue = parseInt(value/reference * 100);
			echartGauge.setOption({
			tooltip: {
				formatter: "{a} <br/>{b} : {c}%"
			},
			toolbox: {
				show: false,
				feature: {
				restore: {
					show: true,
					title: "Restore"
				},
				saveAsImage: {
					show: true,
					title: "Save Image"
				}
				}
			},
			series: [{
				data: [{
					value: pctvalue,
					name: ''
					}],
				name: '',
				type: 'gauge',
				center: ['50%', '50%'],
				startAngle: 225,
				endAngle: -45,
				min: 0,
				max: 100,
				precision: 0,
				splitNumber: 10,
				axisLine: {
				show: true,
				lineStyle: {
					color: [
					// [0.1, 'lightgreen'],
					// [0.1, 'orange'],ff4500
					[pctvalue/100, '#296dfd'],
					[1, '#fb0b78'] //skyblue
					],
					width: 20
				}
				},
				axisTick: {
				show: true,
				splitNumber: 1,
				length: 8,
				lineStyle: {
					color: '#eee',
					width: 1,
					type: 'solid'
				}
				},
				axisLabel: {
				show: false,
				formatter: function(v) {
					switch (v + '') {
					case '10':
						return 'a';
					case '30':
						return 'b';
					case '60':
						return 'c';
					case '90':
						return 'd';
					default:
						return '';
					}
				},
				textStyle: {
					color: '#333'
				}
				},
				splitLine: {
				show: false,
				length: 30,
				lineStyle: {
					color: '#eee',
					width: 2,
					type: 'solid'
				}
				},
				pointer: {
				length: '80%',
				width: 5,
				color: 'auto'
				},
				title: {
				show: false,
				offsetCenter: ['-65%', -10],
				textStyle: {
					color: '#333',
					fontSize: 15
				}
				},
				detail: {
				show: true,
				backgroundColor: 'rgba(0,0,0,0)',
				borderWidth: 0,
				borderColor: '#ccc',
				width: 100,
				height: 40,
				offsetCenter: ['0%', 42],
				formatter: '{value}%',
				textStyle: {
					color: '#777777',
					fontSize: 24
				}
				}
			}]
			});

		} 
	}	
}
	
function init_charts() {
	//console.log('run_charts  typeof [' + typeof (Chart) + ']');
	if( typeof (Chart) === 'undefined'){ return; }
	//console.log('init_charts');
	Chart.defaults.global.legend = {
		enabled: false
	};
if ($('#canvas_line').length ){
	var canvas_line_00 = new Chart(document.getElementById("canvas_line"), {
		type: 'line',
		data: {
		labels: ["January", "February", "March", "April", "May", "June", "July"],
		datasets: [{
			label: "My First dataset",
			backgroundColor: "rgba(38, 185, 154, 0.31)",
			borderColor: "rgba(38, 185, 154, 0.7)",
			pointBorderColor: "rgba(38, 185, 154, 0.7)",
			pointBackgroundColor: "rgba(38, 185, 154, 0.7)",
			pointHoverBackgroundColor: "#fff",
			pointHoverBorderColor: "rgba(220,220,220,1)",
			pointBorderWidth: 1,
			data: [31, 74, 6, 39, 20, 85, 7]
		}, {
			label: "My Second dataset",
			backgroundColor: "rgba(3, 88, 106, 0.3)",
			borderColor: "rgba(3, 88, 106, 0.70)",
			pointBorderColor: "rgba(3, 88, 106, 0.70)",
			pointBackgroundColor: "rgba(3, 88, 106, 0.70)",
			pointHoverBackgroundColor: "#fff",
			pointHoverBorderColor: "rgba(151,187,205,1)",
			pointBorderWidth: 1,
			data: [82, 23, 66, 9, 99, 4, 2]
		}]
		},
	});
	
	}
}

/**
 * Resize function without multiple trigger
 * 
 * Usage:
 * $(window).smartresize(function(){  
 *     // code here
 * });
 */

(function () { 'use strict';

// to suit your point format, run search/replace for '[0]' and '[1]';
// for 3D version, see 3d branch (configurability would draw significant performance overhead)

// square distance between 2 points
function getSqDist(p1, p2) {
    var dx = p1[0] - p2[0],
        dy = p1[1] - p2[1];
    return dx * dx + dy * dy;
}

// square distance from a point to a segment
function getSqSegDist(p, p1, p2) {
    var x = p1[0],
        y = p1[1],
        dx = p2[0] - x,
        dy = p2[1] - y;

    if (dx !== 0 || dy !== 0) {

        var t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);

        if (t > 1) {
            x = p2[0];
            y = p2[1];

        } else if (t > 0) {
            x += dx * t;
            y += dy * t;
        }
    }

    dx = p[0] - x;
    dy = p[1] - y;

    return dx * dx + dy * dy;
}
// rest of the code doesn't care about point format

// basic distance-based simplification
function simplifyRadialDist(points, sqTolerance) {
    var prevPoint = points[0],
        newPoints = [prevPoint],
        point;

    for (var i = 1, len = points.length; i < len; i++) {   
        point = points[i];
        if (getSqDist(point, prevPoint) > sqTolerance) {
            newPoints.push(point);
            prevPoint = point;
        }
    }

    if (prevPoint !== point) newPoints.push(point);

    return newPoints;
}

function simplifyDPStep(points, first, last, sqTolerance, simplified) {
    var maxSqDist = sqTolerance,
        index;

    for (var i = first + 1; i < last; i++) {
        var sqDist = getSqSegDist(points[i], points[first], points[last]);

        if (sqDist > maxSqDist) {
            index = i;
            maxSqDist = sqDist;
        }
    }

    if (maxSqDist > sqTolerance) {
        if (index - first > 1) simplifyDPStep(points, first, index, sqTolerance, simplified);
        simplified.push(points[index]);
        if (last - index > 1) simplifyDPStep(points, index, last, sqTolerance, simplified);
    }
}

// simplification using Ramer-Douglas-Peucker algorithm
function simplifyDouglasPeucker(points, sqTolerance) {
    var last = points.length - 1;

    var simplified = [points[0]];
    simplifyDPStep(points, 0, last, sqTolerance, simplified);
    simplified.push(points[last]);

    return simplified;
}

// both algorithms combined for awesome performance
function simplify(points, tolerance, highestQuality) {
    console.log('points IN',points.length); 
    if (points.length <= 2) return points;
    var sqTolerance = tolerance !== undefined ? tolerance * tolerance : 1;
    points = highestQuality ? points : simplifyRadialDist(points, sqTolerance);
    points = simplifyDouglasPeucker(points, sqTolerance);
    console.log('points OUT',points.length)
    return points;
}

// export as AMD module / Node module / browser or worker variable
if (typeof define === 'function' && define.amd) define(function() { return simplify; });
else if (typeof module !== 'undefined') {
    module.exports = simplify;
    module.exports.default = simplify;
} else if (typeof self !== 'undefined') self.simplify = simplify;
else window.simplify = simplify;

})();
// http://www.chartjs.org/docs/latest/charts/doughnut.html

/*
 (c) 2017, Vladimir Agafonkin 
 Simplify.js, a high-performance JS polyline simplification library
 mourner.github.io/simplify-js
*/


function setStorage(keyName, obj) {
	sessionStorage.setItem(keyName,JSON.stringify(obj));
}
function getStorage(keyName) {
	return JSON.parse(sessionStorage.getItem(keyName))
}

function timerGet() {  
	timerGetLoader();
	var id = tools.getUrl('id');
	tools.displayTime();
	if (typeof(id)!='undefined' && id!==null) unit = id;
	core.getfromAPI(unit, param, function (){
		console.log(unit + ' OK!');
		//evalPast();
	})
}

function timerGetLoader() {  
	if (PRODUCTION) {	
		if (helpers.expiredCookie('id')) {
			if (!helpers.expiredCookie('comp')) {
				console.table(helpers.expiredCookie('comp'))
				$.get(HOST + "/ssl/?ssl="+helpers.getCookie('comp'), function(data) {
					console.table(data)
					if (data.check===false || data.error == true) window.location.href = "/webapps/login.html";
				})
			} else {
				window.location.href = "/webapps/login.html";
			}
		}
	}
}

function gup(name, url) {
	if (!url) url = location.href;
	name = name.replace(/[\[]/,"\\\[").replace(/[\]]/,"\\\]");
	var regexS = "[\\?&]"+name+"=([^&#]*)";
	var regex = new RegExp( regexS );
	var results = regex.exec( url );
	return results === null ? null : results[1];
}