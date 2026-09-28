var hzdim = 0;
var beginHour = '6:00';
var unit = 110120001;
var param = 'IL0';
var lines = {110120001: 'EFT-1'};
var numberBar = 0;
var timer = setInterval(init, 9e4); // 9

$(document).ready(function() {
	setTimeout(function(){ $('.container').fadeIn(200); }, 200);
	helpers.gethzDimension();
	timerGet();
	init_charts(); 
})
  
function init(){
	core.simulatePast = 0;
	timerGet();
}

//window.onresize = function(){gethzDimension()};
var resizeTimer;  
$(window).on('resize', function(e) {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(function() {
		// function on end of resizing
		numberBar = 0;
		helpers.gethzDimension();
		if (hzdim>544) timerGet(); 
		init_charts();  
  }, 250);
});

var controlExp = true;

var tools = {  
	cnt: 0,
	start: true,
	weekArr: ['Dom','Lun','Mar','Mie','Jue','Vie','Sab'], 
    microStopThr: 2, //2 mins default
	thersholdtoBin: 1,
	avgCheckSecs: 60, // for getting the speed average per minutes or less that minute (not recommended) 
	intervalSecs: 20,	// related for the keebus and data time records 30 default, changed to 20 seconds to avoid problems!
	getUrl: function getUrl(){
		var url_string = window.location.href;
		var url = new URL(url_string); 
		var c = url.searchParams.get("id");
		return c;
	},
	horizontalBarLines: function horizontalBarLines(arr,placeholder){

        console.log('horizontalBarLines',arr);
		var dimtoPixel = Math.round( hzdim/1508 * 100 ) / 100;
		//var progressBar = hzdim - 30;
	//	if (dimtoPixel>1) { dimtoPixel = 1; progressBar = 1440 } 
		if (dimtoPixel>1) { dimtoPixel = 1; }
		//console.log('horizontalBarLines ----------:: dimtoPixel',dimtoPixel);
		//dimtoPixel = .5;
		//console.log('::::::: progressBar',progressBar);
		//console.log('placeholder ======= ',placeholder);
	//	$('.oeebars,.timebar').css('width',progressBar+'px');
		var bt = '';
		var cnt = 0;
		var color = ['idle','work','mcstop','failure','cleanning','undefined','undefined','undefined','setup'];

		arr.map(function(bar){
			// bar = (bar==0) ? 'idle' : 'work';
            bt += '<div id="'+ cnt +'" class="progress-bar '+ color[bar] +'" style="width:'+ dimtoPixel +'px;"></div>';
			cnt++;
		})
	   //$('#oeebars').html(bt).animate({width: "100%"}, 1200);
		//console.log(bt);
		//console.log(placeholder);
		$(placeholder).html(bt);
		bt = '';
		arr = [];
  }, 
	horizontalBlocks: function horizontalBlocks(arr, placeholder){
		var bt = '';
		arr.map(function(bar){
				bar[0] = 1440 * (bar[0]/100);
				bt += '<div class="progress-bar bg-'+ bar[1] +'" style="width: '+ bar[0] +'px;"></div>';
		});
		$(placeholder).html(bt);
		//$(placeholder).html(bt).animate({width: "100%"}, 1200);  
	},
	horizontalbiBlock: function horizontalbiBlock(arr, placeholder){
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
		   //console.log('length',data.length);
			// end = start + (10*intervalmilliSecs);     //debug
			var _unica = [];
			//temp commented
			//  for(var a=0;a<data.length-1;a++){ 	
			//  	if ( ( data[a][0]-data[a+1][0] )>=intervalmilliSecs) _unica.push(data[a]); //_unica.push([data[a][0],data[a][1]]);
			//  }
			// console.log('_unica',_unica);
			console.log('data pre norm',data);
			 console.log('start 1',start);
			 console.log('start this.timetoZeroSecs(start)',this.timetoZeroSecs(start));
			
			for(var n=this.timetoZeroSecs(start) + intervalmilliSecs;n<end;n+=intervalmilliSecs){
				//	if (_tmp<8) console.log(_tmp + '  ' +tools.timeConverter(n)+' : '+tools.timeConverter(data[nr][0])+' '+n+' | '+data[nr][0]+' - '+(data[nr][0] - n)+'  '+data[nr][1]+' - '+(data[nr+1][0] - data[nr][0]));
					if ((data[nr][0] - n) > intervalmilliSecs) {
                         res.push([n,0]);
                    } else {
                        nr++; 
                        res.push([n,data[nr][1]]);
                    }
				//	console.log(n,data[nr][1]);
					if (data.length - nr < 2) break;
			}
			data = _unica = null;
			console.log('res normalize',res);
			return res; 
		},
		coreDataProcess: function coreDataProcess(dset, normalize) {
			var normalize = (typeof(normalize)=='undefined') ? true : normalize; 
			var res = {};
			var work = [];
			//var workbinary = []; 
			var ct = 0; 
			var diff = 0; 
			var yBin = 0; 
			var stepControl = this.avgCheckSecs / this.intervalSecs; 
			//console.log('dset',dset);
			//normalize data to fill gaps
			console.log('----------------- 1',dset);
			if (normalize) dset = this.normalizeData(dset);
			//main checker
			// console.log('-> start ',dset[0][0]);
			// console.log('-> start ',this.timeConverter(dset[0][0]));
            // console.log('-> end ',this.timeConverter(dset[dset.length-1][0]));
            
            // increments to speed 
            if (param=='CN1' || param=='CN2') {
                for(var n=1;n<dset.length;n++){	
                        diff = diff + (dset[n][1] - dset[n-1][1]);
                        if (diff>200) diff = 100; // warning temp 
                        //console.log(n + ' : ' + dset[n][0] + ' - ' + (dset[n][0] - dset[n-1][0]) + ' => '+ dset[n][1] + '  ' +dset[n-1][1] + '  -> ' +(dset[n][1] - dset[n-1][1]));
                        ct++;
                        if (ct>(stepControl-1)) { 
                            work.push([dset[n-1][0],60 * diff / this.avgCheckSecs]);
                            ct = 0;
                            diff = 0;
                        }
                } 
            }
            work = dset;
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
            console.log('length',work.length);
			if (avg>0) {
				for(var n=0;n<work.length;n++){	//work.length-1
                    
                    yBin = Math.floor(work[n][1] / 680 ); //avg
					
                  //  console.log('n:' +n + ' ybin:' + yBin + ' st:' + started +" "+ work[n][1]);
                    if (yBin > 1) yBin = 1;  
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
		},
		basicGraph: function basicGraph(placeholder,data,label,color){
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

var core = {
	simulatePast: 0,  //0 realtime +1 yesterday
	checkHistorics: config.isSingle,
//	checkHistorics: false,
	counters: {},
	itemsToday: 0,
	dataOrder: {},
	ts: Math.floor(Date.now()),
	getInfoMainAPI: function getInfoMainAPI(unit,param,sap){
			// console.log('-------------------:',config)
			_this = this;
			console.log('sap',sap);
			if (sap===undefined || sap==null || sap==[] || typeof(sap)!='object') sap = [];
			//console.log(tools.epochAthisHMtime(beginHour,-2),tools.timeConverter(tools.epochAthisHMtime(beginHour,-2)));
			//warning
			var b = (this.simulatePast>0) ? tools.objectIdFromEpoch( tools.epochAthisHMtime(beginHour,-this.simulatePast)) : tools.objectIdFromEpoch( tools.epochAthisHMtime(beginHour,0));
			//console.log('ts',this.ts);
			console.log('b:::::::::::::::::::',b);
			console.log(tools.epochAthisHMtime(beginHour), tools.getUnixTimeObjectId(b));
			$.get("https://keebus.com/apigraph?idDevice="+unit+"&param="+ param +"&b="+ b, function (data) { 

				if (data.dataset[0]===undefined) data.dataset = [[1543294853000,0],[1543294913000, 1]]; //avoiding zero value

				console.log('getInfoMainAPI > ',data);
				// data.dataset = simplify(data.dataset, 4, false);
				//if (data.dataset[0]!==undefined && data.dataset.length>10) { 
				if (data.dataset[0]!==undefined) {
                        var dset = data.dataset;	
						//console.log('dset 0',tools.timeConverter(dset[0][0])); 
						//console.log('dset final',tools.timeConverter(dset[dset.length-1][0]));
					//	tools.basicGraph('#chart_plot_03',dset,'A', '#ba4aff');
						var ob = tools.coreDataProcess(dset,true);  // <------------- important -----------------------
						var oee = tools.itemsthisValue(ob.arrlines,1); // 1 -> working
						oee.microstops = ob.tm_microStops;
						oee.stops = oee.total - oee.items - ob.tm_microStops;
						oee.cleanning = 0; oee.failure = 0; oee.setup = 0; 
					//	{items: 377, total: 868, perc: 0.43, microstops: 38, perc: 0.43 ,stops: 453 ,total: 868 }
						console.log('ob',ob);
						$('.medtext').html(parseInt(ob.avgSpeedAbs)+'<span class="micro">u/m</span>');
						graphs.init_echarts(parseInt(ob.avgSpeedAbs),_this.dataOrder.tops_2); 
				
						if (_this.dataOrder['num_items']!==undefined) { 
							var minstogo = (ob.avgSpeedAbs!=0) ? (_this.dataOrder.num_items*_this.dataOrder.items_box - _this.dataOrder.RCN2*_this.dataOrder.items_box)/ob.avgSpeedAbs : 0;
							if (tools.minsToTime(minstogo).Minutes > -1) $('#timetogo').html(tools.minsToTime(minstogo).Days + 'd '+ tools.minsToTime(minstogo).Hours + 'h '+ tools.minsToTime(minstogo).Minutes + 'm ');
							// + '<span class="medium glyphicon glyphicon-time" aria-hidden="true"></span>');
						}
						// console.log('sap',sap);
						// console.log('arrlines',ob.arrlines);			
						for(var n=0;n<oee.total-1;n++){	
								//console.log(n+' : '+ ob.arrlines[n] +' -> '+ tools.timeConverter(sap[n][0],false) + ' -> ' + sap[n][1]);
								if (ob.arrlines[n]==0) { 
									if (typeof(sap[n])!='undefined' && sap[n][1]==3) { ob.arrlines[n] = 3; oee.failure++; }
									if (typeof(sap[n])!='undefined' && sap[n][1]==4) { ob.arrlines[n] = 4; oee.cleanning++; }
									if (typeof(sap[n])!='undefined' && sap[n][1]==8) { ob.arrlines[n] = 8; oee.setup++; }
								} 
						}
						console.log('oee',oee);
						console.log(':::::dataOrder',core.dataOrder);
						var wa = [oee.items/oee.total,oee.stops/oee.total,oee.microstops/oee.total,oee.failure/oee.total,oee.cleanning/oee.total,1-((core.dataOrder.items_box * core.dataOrder.RCN2)/core.dataOrder.RCN1)];
						var legs = ['proces.','parada','mcparo','en fallo','limpza.','scrap'];
						for(var w=0;w<wa.length;w++) {
							var value = parseInt(100*wa[w]);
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
						console.log('unit ',unit);
					//	tools.horizontalBarLines(ob.arrlines, '#oeebars_' + numberBar);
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

						tools.basicGraph('#chart_speed',tools.grahphSmoother(ob.work,4),'w','cyan');// '#1ea6eb');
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

				 if (_this.checkHistorics && tools.start) { _this.getHistoricDataset(unit,param); tools.start = false};
			})
	},
	getHistoricDataset: function getHistoricDataset(unit,param){
			var days = 7;
			var startingTime = "06:00";
			//console.log('less than:',tools.timeConverter(tools.epochAthisHMtime("00:00")));
			var requests = [];
			var adpYesd = (this.simulatePast>0) ? -1*this.simulatePast : 0;  
			for(var d=0;d<days+1;d++){
					//console.log('request ',tools.timeConverter(tools.epochAthisHMtime("00:00",-d+adpYesd)));
					requests.push($.get("https://keebus.com/apigraph?idDevice="+unit+"&param="+param+"&a="+tools.objectIdFromEpoch(tools.epochAthisHMtime(startingTime,-d+adpYesd))+"&limit=1"));
					// === tools.objectIdFromEpoch(tools.epochAthisHMtime("00:00") - (d*86400000))
			}
			//https://keebus.com/delay?t=50
			var unitsDay = [];
			var speedDay = [];
			var histdays = '';
			
			$.when.apply($,requests).done(function(){
				//console.log(arguments)
				for(var n=0;n<arguments.length-1;n++){
					//	console.log('arguments',arguments[n][0]);
				//		console.log(tools.timeConverter(arguments[n][0][0]), arguments[n][0][1]);
						unitsDay[n] = arguments[n][0][1] - arguments[n+1][0][1];
						speedDay[n] = parseInt(unitsDay[n]/1440);
						//console.log(tools.timeConverter(arguments[arguments.length-2 - n][0][0]), arguments.length-2 - n);
						var hite = tools.timeConverter(arguments[arguments.length-2 - n][0][0],true).date;
						if (hite<10) histdays += '&nbsp;' + hite + "&nbsp;&nbsp;&nbsp;"; else histdays += hite + "&nbsp;&nbsp;&nbsp;";
				}
		//		histdays = histdays.reverse();
		//		console.log(histdays); 
				speedDay.reverse(); 
				var speedstr = '';
				for(var s=0;s<speedDay.length;s++) {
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
				var minstoday = (core.ts - tools.epochAthisHMtime(startingTime,adpYesd)) / 60000;
				//console.log('unitsDay',unitsDay);
				var speedToday = this.itemsToday / minstoday;
				//console.log('speedToday',speedToday); 
				//speedToday = 100*speedDay/core.dataOrder['tops_2'];
				//var speedYesterday = 100*speedDay[0]/core.dataOrder['tops_2'];
				//moved
				//init_echarts(parseInt(speedToday));
			})
			
	},
	getfromAPI: function getfromAPI(unit,param,callback){ 
		  var _this = this;
			$.get( "https://api.keebus.com/read/?unit=" + unit, function(data) { 
					//every 20 secs day: 4320 = 86400 / 20
					var reads = data.reads;
					//console.log("req ------ https://api.keebus.com/read/?unit=" + unit);
					//console.log("unit ------ ",unit);
					console.log("getfromAPI",data);
					var tm = tools.timeConverter(new Date().getTime()/1000,true);
					$('#lasttime').text('last: ' + tm.hour + ':' + tm.min + ':' + tm.sec);
					var wanted = ['IL0','CN1','CN2','CN3'];	
				// horizontalBlocks([[75,'green'],[15,'blue'],[25,'red'],[75,'orange'],[8,'green'],[35,'red'],[85,'blue']]);

					for (var key in reads) { 
						if (reads.hasOwnProperty(key)) {
								if (wanted.indexOf(reads[key].k)!=-1) {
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
							// console.log('sapInfo',data);
							// console.log(' =======> ',core.dataOrder);
							 //console.log('-> today ',core.itemsToday);
							_this.getInfoMainAPI(unit,param,data); 
							//if (config.isSingle) _this.getDatasetShifts(unit,param); 
							callback(unit);
					})
		}) 
	},
	getAPIorder: function getAPIorder(unit, gte, callback){ 
			var _this = this;
			if (typeof(gte)=='undefined' || isNaN(gte)) var gte = 0; //get all
			var simpOrd = [];
			var statusObj = {'paused':'parada','processing':'activa','mcstop':'mcparada','failure':'fallo','cleanning':'limpieza','ended':'finalizada','setup':'setup'};
			
			if (config.isSingle) $('.header').html('<span id="line">' + lines[unit] +'</span>'); 

			$.get("https://api.keebus.com/readOrders/?unit=" + unit + "&gte=" + gte, function(data) { 
					
					console.log("data orders",data[0]);
				//	console.log("data orders unit",unit);
				//	console.log("data orders numberBar",numberBar);

					if (data[0]!==undefined) {
						_this.dataOrder = data[0];
						_this.dataOrder['secsToNow'] = parseInt(_this.ts/1000) - _this.dataOrder['time_start'];
						if (data[0].status===undefined) data[0].status = "processing";
						//console.log('status',data[0].status);
						$('#livestatus').html('<div class="'+data[0].status+'"><h3>'+statusObj[data[0].status].toUpperCase()+'</h3></div>');

						//console.log('core.ts',_this.ts);
						//console.log(data[data.length-1].idTime + ' -> '+  data[0].idTime);
						$('#speed_3').text(data[0].tops_2);
						var statusrr = {pause: 0,processing:1, mcstop: 2, failure:3, cleanning: 4,  ended: 7, setup: 8};
						// var color = ['idle','work','mcstop','error']; above 
						//basic array date/status
						for (var e=0;e<data.length;e++){
							if (data[e].status===undefined) data[e].status = "processing";
							//console.log(Date.parse(data[e].idTime)*1,data[e].status);
							if (data[e].ref==data[0].ref) simpOrd.push([Date.parse(data[e].idTime)*1,statusrr[data[e].status]]);
						}
						//console.log('simpOrd',simpOrd);
						//console.log('simpOrd start end ',tools.timeConverter(simpOrd[simpOrd.length-1][0]) + ' : '+ tools.timeConverter(simpOrd[0][0]));
						//tools.basicGraph('#chart_plot_02',simpOrd,'', '#ba4aff'); //temp
						simpOrd.reverse(); 
						var norma = tools.normalizeData(simpOrd,simpOrd[0][0],simpOrd[simpOrd.length-1][0],60);		
						//:::::: 
						//	for (e=0;e<10;e++) console.log(norma[e][0]+' '+tools.timeConverter(norma[e][0]));
						//::::::
						$('#ref h2').text(data.ref);
						if (!config.isSingle) $('#'+unit+' .panref').text(_this.dataOrder.aliasref); 
						
						var timestr = time_start = '';
						if (data[0].time_start != '0000-00-00T00:00:00.000Z') {
							var time = tools.mmsecsToTime(parseInt(_this.ts/1000) - data[0].time_start);
							timestr = time.Days+'d '+time.Hours+'h '+time.Minutes+'m';
							time_start = tools.timeConverter(data[0].time_start);
						} 
						// if (config.isSingle) $('.header').html('<span id="line">' + lines[unit] +'</span> orden<span>'+ data[0].ref +'</span><span class="fulldate">'+tools.timeConverter(data[0].time_start)
						// +'</span><span class="big glyphicon glyphicon-off" aria-hidden="true"></span><span class="htime">'+time.Days+'d '+time.Hours+'h '+time.Minutes+'m</span>');			
						var newline = (hzdim<400) ? '<br/>' : '';	
						//console.log('hzdim::::::::::::::::::',hzdim);
						if (config.isSingle) {
							$('.header').html('<span id="line">' + lines[unit] +'</span><span class="ref">'+ data[0].ref +'</span>'+newline+'<span class="alias">'+ data[0].aliasref +
						'</span><span class="fulldate">'+ time_start +'</span><span class="htime">'+timestr+'</span>');
						}		
						//$('.alias').css('font-size','.4em');
						// data[0].num_items += 200000; //temp Warning!!!!! 

						var pct = parseInt(data[0].RCN2/data[0].num_items*100);
						tools.horizontalbiBlock([pct,'blue'], '#oeebarperc'); 
						$('.hzbar h2.center').html('<span class="white">'+data[0].RCN2+'</span> cajas ('+ data[0].items_box + ') <span class="glyphicon glyphicon-arrow-right" aria-hidden="true"></span> ' + data[0].RCN2*data[0].items_box);
						$('.hzbar h2.right').text(data[0].num_items);
						$('#fullpct').html('<span class="big '+((pct>=100) ? 'red' : '')+'"><b>'+pct+'</b>%</span>');
						data = simpOrd = null;
						//console.log('norma',norma.length); 
						callback(norma);
				} else {
						callback(null)
				} 
			}) 
	},
	getDatasetShifts: function getDatasetShifts(unit,param){ 
		var shifts = [2,10,18];
		var hour = tools.timeConverter(this.ts,true).hour;
		var min = tools.timeConverter(this.ts,true).min;
		// console.table({hour:hour,min: min});
		//hour = 2;
		var g = 18; 
		var difh = 6 + hour;
		if (hour >= 2) {  
			for(var g=hour;g>-10;g--) {
				if (shifts.indexOf(g)!=-1) break;
			}; 
			difh = hour - g;
		}	
		//console.table({hour:hour,g:g,difh:difh});
		// https://api.keebus.com/read/
		var a = tools.epochAthisHMtime(hour + ':' + min) + 6e4
		var b = tools.epochAthisHMtime(hour + ':00') - (3600000 * (16 + difh)); //- 28800000;
	
		//warning! checking for yesterday
		if (this.simulatePast > 0) { a -= 86400000*this.simulatePast; b -= 86400000*this.simulatePast};	
		 
		//console.log(tools.timeConverter(a),tools.timeConverter(b));

		$.get("https://keebus.com/apigraph?idDevice=" + unit +"&param="+ param +"&a="+ tools.objectIdFromEpoch(a) +"&b="+tools.objectIdFromEpoch(b) +"&limit=5000", 
		function(data) {
			//console.log(data.dataset[0]);
			if (data.dataset[0]!==undefined) {
					data = data.dataset;
					// for(var n=0;n<data.length;n++) arr.push([Date.parse(data[n].idTime)*1, data[n].reads[0].v]); //make bidimensional array 
					data = tools.normalizeData(data,b,a);
					var timetArr = [];
					var cnt = 0;
					var shfArr = [[],[],[]];
					var hc1 = 10; var hc2 = 18; var orderShifts = [3,1,2];  //g:18  0->3 1->1 2->2   g:10  0->2 1->3 2->1  g:2  0->1 1->2 2->3  
					if (g==10) { hc1 = 2; hc2 = 10; orderShifts = [2,3,1] } else if (g==2) { hc1 = 18; hc2 = 2; orderShifts = [1,2,3] };
					for(var n=0;n<data.length;n++){	
							timetArr = tools.timeConverter(data[n][0],true);			
							if (timetArr.hour == hc1 && cnt==0) cnt++; 
							if (timetArr.hour == hc2 && cnt==1) cnt++;
							//shfArr[cnt].push([data[n][0],data[n][1]]);
							shfArr[cnt].push(data[n]); 
							//shfArr[cnt].push([tools.timeConverter(data[n][0],false),data[n][0],data[n][1]]); //TO DO: remove firts item (full date) 
					}
					var shifts = {arr: shfArr, order: orderShifts};
					shifts.start = shifts.arr[0][0];
					shifts.end = shifts.arr[2][shifts.arr[2].length-1];
					shifts.items = [];
					shifts.speed = [];

					if (shifts.end!==undefined) {
						//console.log('shifts.start ',tools.timeConverter(shifts.start[0]));
						//console.log('shifts.end ',tools.timeConverter(shifts.end[0]));
						shifts.items[2] = shifts.end[1] - shifts.arr[2][0][1];
						shifts.items[1] = shifts.arr[2][0][1] - shifts.arr[1][0][1];
						shifts.items[0] = shifts.arr[1][0][1] - shifts.arr[0][0][1];
						shifts.speed[2] = parseInt(shifts.items[2] / ((shifts.end[0] - shifts.arr[2][0][0])/6e4));
						shifts.speed[1] = parseInt(shifts.items[1] / 480);
						shifts.speed[0] = parseInt(shifts.items[0] / 480);
						for(var s=0;s<3;s++){
							if (shifts.order[s]==2 || shifts.order[s]==3) $("#sf"+s).addClass('moon');
							$("#sf"+s + " .title").text('Turno '+shifts.order[s]);
							$("#sf"+s + " h1").text(shifts.speed[s]);
							//$("#sf"+s).text(shifts.speed[s]);
							var unds = (shifts.items[s]!=1) ? 'unds' : 'unidad';
							$("#sf"+s+" h4").html(shifts.items[s] + '<span class="micround">'+unds+'</span>');
						//	$("#bsf"+s).html(shifts.items[s] + '<span class="micround">'+unds+'</span>');
						}
					}  
					//console.log('shifts',shifts);
					data = shfArr = [];  
					// monit
					//console.log(shifts.arr[0]); //console.log(tools.coreDataProcess(shifts.arr[0]),false);
					return shifts;
			} 
		}) 
	}
}

// orders https://api.keebus.com/readOrders/?unit=110100003&limit=3


function endTask(){
		console.log('End of task!');
	 //var sap = core.getAPIorder(tools.epochAthisHMtime(beginHour));  //ex: 1541754360
	 
}

  
var graphs = {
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
// http://www.chartjs.org/docs/latest/charts/doughnut.html

function gup( name, url ) {
    if (!url) url = location.href;
    name = name.replace(/[\[]/,"\\\[").replace(/[\]]/,"\\\]");
    var regexS = "[\\?&]"+name+"=([^&#]*)";
    var regex = new RegExp( regexS );
    var results = regex.exec( url );
    return results === null ? null : results[1];
}