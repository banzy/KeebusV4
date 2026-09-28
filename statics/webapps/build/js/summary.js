async function timerGet() {  
	core.simulatePast = 0;
	if (helpers.expiredCookie('id') && controlExp) {
		if (!helpers.expiredCookie('comp')) {
			$.get("https://keebus.com/ssl/?ssl="+helpers.getCookie('comp'), function(data) {
				if (data.check===false || data.error == true) window.location.href = "/webapps/login.html";
			})
		} else {
			window.location.href = "/webapps/login.html";
		}
	}
	var id = tools.getUrl(); 
	//console.log(id); 
	tools.displayTime(); 
	if (typeof(id)!='undefined' && id!==null) unit = id;
	await core.getfromAPI('110100001', param, function (){console.log('110100001 OK!')});  
	await core.getfromAPI('110100002', param, function (){console.log('110100002 OK!')}); 
	await core.getfromAPI('110100003', param, function (){console.log('110100003 OK!')}); 
	await core.getfromAPI('110100004', param, function (){console.log('110100004 OK!')});
}