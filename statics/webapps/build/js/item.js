function timerGet() {  
	if (helpers.expiredCookie('id') && controlExp) {
		if (!helpers.expiredCookie('comp')) {
			$.get("https://keebus.pro/ssl/?ssl="+helpers.getCookie('comp'), function(data) {
				if (data.check===false || data.error == true) window.location.href = "/webapps/login.html";
			})
		} else {
			window.location.href = "/webapps/login.html";
		}
	}
	var id = tools.getUrl('id');
	tools.displayTime();
	if (typeof(id)!='undefined' && id!==null) unit = id;
	core.getfromAPI(unit, param, function (){
		console.log(unit + ' OK!');
		evalPast();
	}) 
}

function evalPast(){
	if (core.simulatePast>0) {
		var tstr = tools.timeConverter( Date.now() - core.simulatePast*86400000);
		var addstr = (core.simulatePast==1) ? " (ayer)" : "";
		$('span.ref').html('&nbsp;&nbsp;&nbsp;<span class="glyphicon glyphicon-time"></span>'+ tstr.substring(0, tstr.length-3) + ' ' + addstr).addClass('blink');
		$('.fulldate,.htime,.alias').hide();
		$('.timemachine span.forward').removeClass('disabled');
	} else {
		$('span.ref').removeClass('blink');
		$('.fulldate,.htime,.alias').show(); 
		$('.timemachine span.forward').addClass('disabled');
	}
}

function actionTime(){
	console.log(core.simulatePast);
	if (core.simulatePast>0) {
		$('h2#timenow').addClass('blink'); 	
	}else{ 
		$('h2#timenow').removeClass('blink'); ;
	}
	
	core.getfromAPI(unit, param, function (){
		evalPast();
	})
}

$('.timemachine span.forward').click(function (){
	if (core.simulatePast>0) core.simulatePast--; 
	actionTime();
})

$('.timemachine span.back').click(function (){
	core.simulatePast++; 
	actionTime();
})


$('h2#timenow').click(function(){
	core.simulatePast=0;
	actionTime();
})