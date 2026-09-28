var auth_role = '100';

$(document).ready(function(){

    removeCookies();

    var oru = gup('u');

    // var ref = document.referrer;
    // ref = ref.split('/kb/');
    // ref = ref[1].replace("/", "");
    //console.log(ref);   

    if (window.location.href.indexOf('user_lock')!=-1 && oru.length > 24) {
       var us = window.atob(oru);
       us = us.split('_');
       $('.page-lock-info h1').text(us[0].capitalize());
       $('.login-form #name').val(us[0]);
       $('.page-lock-img').attr('src','../assets/pages/media/profile/' + us[3]);
       $('.relogin a').text('Not ' + us[0].capitalize() + '?');
     }
     else {
        if (window.location.href.indexOf('login')==-1)  window.location.href = "/login";
     }

    $('#name,#password').keypress(function (e) {
     var key = e.which;
     if(key == 13) {
        $('#logincheck').click();
        return false;
      }
    });

    $('#logincheck').click(function (){

        var log = {name:$('.login-form #name').val(), pass: $('.login-form #password').val()};
        if (log.name.length > 2 && log.pass.length > 2) {
          //  $('#name,#password,button').fadeOut('slow');
            $('.content').hide();
            $('#loading').show();
            $.ajax({
                url: "/authlogin?ssl=true",
                type: "POST",
                dataType: "json",
                data: JSON.stringify({name:log.name,password:log.pass}),
                contentType: "application/json",
                success: function(data) {
                    //console.log('data ---- ',data);
                    console.log('process succeded');
                    if (data.auth)  {
                        setCookie('id',data.ssl,data.keepalive);
                        setCookie('comp', data.comp,10080); // 7 days
                        window.location.href = "/webapps/oeepanel.html?ssl=" + data.ssl + "&op=" + data.role;
                    }
                   // else{ if (window.location.href.indexOf('user_lock')!=-1)  window.location.href = "/user_lock.html?u=" + oru; else window.location.href = "/login";}
                },error: function() {
                    console.log('process error');
                }
            })
        }
     });

});


String.prototype.capitalize = function() {
    return this.charAt(0).toUpperCase() + this.slice(1);
};

function setCookie(name,value, ka=1) {
    var expire=new Date();
    expire=new Date(expire.getTime()+(ka * 60000)); 
    document.cookie=name + "=" + value +"; expires="+expire.toUTCString()+";"
}

function removeCookies() {
    var res = document.cookie;
    var multiple = res.split(";");
    for(var i = 0; i < multiple.length; i++) {
       var key = multiple[i].split("=");
       document.cookie = key[0]+" =; expires = Thu, 01 Jan 1970 00:00:00 UTC";
    }
 }

function gup( name, url ) {
    if (!url) url = location.href;
    name = name.replace(/[\[]/,"\\\[").replace(/[\]]/,"\\\]");
    var regexS = "[\\?&]"+name+"=([^&#]*)";
    var regex = new RegExp( regexS );
    var results = regex.exec( url );
    return results === null ? null : results[1];
}