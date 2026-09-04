const axios = require('axios');
const redis = require('redis');
const { promisify } = require("util");
const chalk = require('chalk');
const fs = require('fs');
const jwt = require("jsonwebtoken")
// const REDISHOST = '127.0.0.1';
// const REDISPORT = 6379; 
// const clientRed = redis.createClient(REDISPORT, REDISHOST);

// clientRed.on('error', (err) => console.error('ERR:REDIS:', err));
// clientRed.on('connect', function() {console.log(`Redis connected at: ${REDISHOST}`)})

class Utils {
    constructor(){
        this.DST = true;
        //this.lastAtmClockupd = Date.now()
    }
    delayPromised = ms => new Promise(resolve => setTimeout(resolve, ms))
    // getAsync = promisify(clientRed.get).bind(clientRed)
    // setAsync = promisify(clientRed.set).bind(clientRed)
    async atomicTimeDST(){
      return axios.get('http://worldtimeapi.org/api/ip')
        .then(res => {
            console.log(chalk.cyan(`Atomic Clock: ${res.data.datetime.split('T')[1]}`));
            //this.lastAtmClockupd = Date.now()
            return res.data
        }).catch(err => err)
    }
    // async checkAtomic(){
    //   const lastAtmClockupd = await this.getAsync('lastAtmClockupd') //change getAsync and setAsync to tools
    //   this.DST = await this.getAsync('DST')
    //   console.log('mins: ' + (Date.now() - lastAtmClockupd)/60000)
    //   if (lastAtmClockupd===null || (Date.now() - lastAtmClockupd)/60000 > 1380) {
    //       this.DST = ((await this.atomicTimeDST()) || {} ).dst || false;
    //       await this.setAsync('lastAtmClockupd', Date.now())
    //       await this.setAsync('DST', this.DST)
    //   }
    // }
    sortObjectbyValue(obj={},asc=true){ 
      const newObj = {};
      Object.keys(obj).sort((a, b) => obj[asc ? a : b] - obj[asc ? b : a]).forEach(s => newObj[s] = obj[s]);
      return newObj
    }
    isDST(d=new Date()){
        const jan = new Date(d.getFullYear(), 0, 1).getTimezoneOffset();
        const jul = new Date(d.getFullYear(), 6, 1).getTimezoneOffset();
        return Math.max(jan, jul) !== d.getTimezoneOffset(); 
    }  
    getUnixTimeObjectId(_id) {
        const tm = (typeof(_id)!='undefined') ? _id.toString().substring(0, 8) : 0;
        return parseInt(tm, 16)
    }
    // timeConverter(tm){
    //   const a = new Date(tm);
    //   let m = a.getMinutes(); var s = a.getSeconds();
    //   //const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    //   if (m<10) m = '0'+m; 
    //   if (s<10) s = '0'+s;
    //   return a.getHours() + ':' + m + ':' + s;
    // }
    timeConverter(tm){
        const a = new Date(tm);
        let m = a.getMinutes(), s = a.getSeconds();
        const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        if (m<10) m = '0'+m;
        if (s<10) s = '0'+s;
        return a.getHours() + ':' + m + ':' + s +' '+ a.getDate() + '-' + months[a.getMonth()] + '-' + a.getFullYear()
    }
    setRedisSync(key,obj){
      if (key!==undefined) clientRed.set(key, JSON.stringify(obj || {}))
    }
    csvStringToArray(strData) {
      const objPattern = new RegExp(
        '(\\,|\\r?\\n|\\r|^)(?:"([^"]*(?:""[^"]*)*)"|([^\\,\\r\\n]*))',"gi"
      );
      let arrMatches = null, arrData = [[]];
      while ((arrMatches = objPattern.exec(strData))) {
        if (arrMatches[1].length && arrMatches[1] !== ",") arrData.push([]);
        arrData[arrData.length - 1].push(
          arrMatches[2] ? arrMatches[2].replace(new RegExp('""', "g"), '"') : arrMatches[3]
        )
      }
      return arrData
    }
      objectIdFromDate(date) {
        if (typeof(date) == 'string') date = new Date(date);
        return Math.floor(date.getTime() / 1000).toString(16) + "0000000000000000";
        //    return strTime; //{ _id: { $gt: objectIdFromDate('2013-11-01') } }
      }
      strToMongoOBJ(str) {
        str = decodeURIComponent(str);
        console.log('strToMongoOBJ ',str);
        str = str.replace("{", "");
        str = str.replace("}", "");
        var chunks = str.split(','),obj = {};
        for(var c=0; c < chunks.length; c++) {
          console.log(chunks)
          var split = chunks[c].split(':', 2);
          obj[split[0]] = split[1];
        }
      return obj;
      }
      objectIdFromEpoch(timestamp) {
        if (timestamp>1e12) timestamp /= 1000;
        return parseInt(timestamp).toString(16) + "0000000000000000";
      }
      isAuthorized(req,cb) {
        // to create keys:  openssl x509 -inform DER -outform PEM -in server.crt -out server.crt.pem
        if (req.headers.authorization !== undefined) {
            // console.log('\n');
            // console.log('req.headers --->',req.headers)
            const token = req.headers.authorization;
            // console.log('token ==> ',token);
            const privateKey = fs.readFileSync('./cert/tokenkey.pem', 'utf8');
            jwt.verify(token, privateKey, { algorithm: "HS256" }, (err, user) => { err ? cb(false) : cb(user) })
        } else {
            cb(false) 
        }
      }
      isAuthorizedPromise(req) {
        return new Promise((resolve, reject)=>{
          if (String(req.headers.authorization) !== "undefined") {
              const token = req.headers.authorization;
              // console.log('token ==> ',token);
              const privateKey = fs.readFileSync('./cert/tokenkey.pem', 'utf8');
              jwt.verify(token, privateKey, { algorithm: "HS256" }, (err, user) => { err ? resolve(err) : resolve(user) })
          } else {
             // return false 
             resolve(false)
          }
        })  
      }
  }

  module.exports = Utils