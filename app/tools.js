
const tools = {
      randomString: function (len, charSet) {
          charSet = charSet || 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
          var randomString = '';
          for (var i = 0; i < len; i++) {
              var randomPoz = Math.floor(Math.random() * charSet.length);
              randomString += charSet.substring(randomPoz,randomPoz+1);
          }
          return randomString;
       },
       IsJsonString: function(str) {
          try {
              JSON.parse(str);
          } catch (e) {
              return false;
          }
          return true;
      },
      getUnixTimeObjectId: function (_id) {
          tm = _id.toString().substring(0,8);
          return parseInt(tm,16);
      },
      getDateObjectId: function(_id) {
          return new Date(this.getUnixTimeObjectId(_id) * 1000);
      },
      objectIdFromDate: function (date) {
          if (typeof(date) == 'string') date = new Date(date);
          var strTime = Math.floor(date.getTime() / 1000).toString(16) + "0000000000000000";
          var consObjectId = ObjectId(strTime);
          return consObjectId; //{ _id: { $gt: objectIdFromDate('2013-11-01') } }
      },
      dateFromObjectId: function (objectId) {
        return new Date(parseInt(objectId.substring(0,8),16)*1000);
      },
      preCheckEntryKey: function(obj,keys){
          var res = 0;
          //console.log(obj);
          for (var i = 0; i < keys.length; i++) {
                var key = keys[i];
                //console.log('key: ' + key);
                if (obj.hasOwnProperty(key)) {
                  if (obj[key].length<2) res++; //minimum lenght for keys should be 3!!!
                } else {
                  res++;
                }
            }
          if (res>0) return false; else return true;
      },
      decodeBase64Image: function(dataString) {
        var matches = dataString.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/),
          response = {};
        if (matches.length !== 3) {
          return new Error('Invalid input string');
        }
        response.type = matches[1];
        response.data = new Buffer(matches[2], 'base64');
        return response;
      },
      lzw_encode: function(s) {
        var dict = {};
        if (Array.isArray(s)) s = s.toString().replace(/,/g, "");
        var data = (s + "").split("");
        var out = [];
        var currChar;
        var phrase = data[0] + "";
        var code = 256;
        for (var i=1; i<data.length; i++) {
            currChar=data[i];
            if (dict[phrase + currChar] != null) {
                phrase += currChar;
            }
            else {
                out.push(phrase.length > 1 ? dict[phrase] : phrase.charCodeAt(0));
                dict[phrase + currChar] = code;
                code++;
                phrase=currChar;
            }
        }
        out.push(phrase.length > 1 ? dict[phrase] : phrase.charCodeAt(0));
        for (var i=0; i<out.length; i++) {
            out[i] = String.fromCharCode(out[i]);
        }
        return out.join("");
    },
    // Decompress an LZW-encoded string
    lzw_decode: function(s,returnString=true) {
        var dict = {};
        var data = (s + "").split("");
        var currChar = data[0];
        var oldPhrase = currChar;
        var out = [currChar];
        var code = 256;
        var phrase;
        for (var i=1; i<data.length; i++) {
            var currCode = data[i].charCodeAt(0);
            if (currCode < 256) {
                phrase = data[i];
            }
            else {
               phrase = dict[currCode] ? dict[currCode] : (oldPhrase + currChar);
            }
            out.push(phrase);
            currChar = phrase.charAt(0);
            dict[code] = oldPhrase + currChar;
            code++;
            oldPhrase = phrase;
        }
        let res = out.join("");
        if (returnString) return res; else return res.split('').map(x => parseInt(x, 10));
    },
      pushMsg: function(str=""){
             var options = {
                 method: 'GET',
                 url :  "http://keebus.com:8000/pusher?title=Service%20alert&msg="+str+"&id=1970",
                 headers : {
                      "Accept" : "text/plain, text/html"
                 },
                 proxy: "http://globalproxy.dhl.com:8080"
               };
               request(options, function(error, response, body) {
                   if (!error && body!=="") {
                       var rs = JSON.parse(body);
                       if (rs!==undefined && rs!=[]) console.log(rs);
                   }else{
                      console.log(error);
                   }
               });
       }
  }


module.exports = tools;
