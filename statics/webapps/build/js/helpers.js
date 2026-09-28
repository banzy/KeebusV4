const helpers = {
	expiredCookie: function(cname) {
		return (this.getCookie(cname)==null) ? true : false;
	},
	getCookie: function(cname) {
		const name = cname + "=";
		const decodedCookie = decodeURIComponent(document.cookie);
		const ca = decodedCookie.split(';');
		for(let i = 0; i <ca.length; i++) {
			let c = ca[i];
			while (c.charAt(0) == ' ') {
				c = c.substring(1);
			}
			if (c.indexOf(name) == 0) {
				return c.substring(name.length, c.length);
			} 
		}
		return null;
	},
	 gethzDimension: function(){
		//console.log('cookies',document.cookie);
		//console.log('getCookie',getCookie('id'));
		//console.log(expiredCookie('id'));
		hzdim = window.innerWidth || document.documentElement.clientWidth || document.body.clientWidth;
		//vertical = window.innerHeight;
		if (parseInt(hzdim)<992) $('.dashboard_graph').css('width',(hzdim+40)+'px');
		$('.blocknumbers').html('');
		console.log('hzdim',hzdim);
		//alert(vertical);
		return hzdim;  
	} 
}