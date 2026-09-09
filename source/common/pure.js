const pure = {
      getAvgOfArray(numArray=[],index=1) {
        let sum = 0;
        for( let i = 0; i < numArray.length; i++) sum += numArray[i][index];
        if (numArray.length>0 && numArray[0]!==undefined) return Math.round(sum/numArray.length*100)/100; else return 0;
      },
      getMaxOfArray(numArray=[0],index=0) {
        let vector = [];
        if(numArray[0]!==undefined) {
            if (numArray[0].length >1) {
              vector = numArray.map(a=> a[index]);
              return Math.max.apply(null, vector)
            } else {
              return Math.max.apply(null, numArray)
            }     
        } else {
            return 0
        }
      },
      countersToSpeed(dset, showdataset=false) {
            //console.log(dset)
            if (dset[0]===undefined || dset.length<4) return [[0,0],[1,0],[2,0]]; 
            const avgCheckSecs = 60, intervalSecs = 20, microStopThr = 5, thersholdtoBin = 1;
            const res = {};
            let work = [];
            let ct = 0; 
            let diff = 0; 
            let yBin = 0; 
            const stepControl = avgCheckSecs / intervalSecs; 
            res.startnum = dset[0][1];
            res.endnum = dset[dset.length-1][1];
            res.increment = res.endnum - res.startnum;
            res.start = dset[0][0];
            res.end =  dset[dset.length-1][0];
            // res.first = dset[0];
            // res.last = dset[dset.length-1];
            for(let n=1;n<dset.length;n++){	
                    diff = diff + (dset[n][1] - dset[n-1][1]);
                    if (diff>200) diff = 100; // warning temp 
                    ct++;
                    if (ct>(stepControl-1)) { 
                        work.push([dset[n-1][0],60 * diff / avgCheckSecs]);
                        ct = 0;
                        diff = 0;
                    }
            } 
            res.total = work.length;
            const avg = this.getAvgOfArray(work,1);
            res.current = work[work.length-1][1];
            let arrlines = [];
            let idleTime = [[0,0]]; 
            let onWorkonly = [];
            let cntIdle = 0;
            let started = false;
            let refstart = 0;
            let nmcrStops = 0;
            let rangemcstops = microStopThr;
            let yBinforced = null;
            let flag = null;
        
            if (avg>0) {
                for(let n=0;n<work.length;n++){	//work.length-1
                    yBin = Math.round(Math.round(work[n][1] / (avg*thersholdtoBin) ));
                    if (yBin > 1) yBin = 1;  
                    if (yBin===0) {
                            if (!started) {
                                if ((idleTime[cntIdle][1]) > (microStopThr * 60000)) { 
                                        cntIdle++; 
                                        idleTime[cntIdle]=[[null,null]];
                                        yBinforced = null;
                                        rangemcstops = microStopThr;
                                } else {
                                        if (cntIdle!==flag) {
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
                    } else {
                            started = false;
                            onWorkonly.push([work[n][0],work[n][1]]);
                    }
                    if (yBinforced!==null && rangemcstops>0 && cntIdle!==0) {
                            yBinforced = 2;  // using this pattern this has the color control 
                            rangemcstops--;
                    }else{
                            yBinforced = yBin; 
                    }	
                    //workbinary.push([work[n][0], yBin]);  
                    arrlines.push(yBinforced);
                } 
            } else {
                for(let n=0;n<work.length;n++) arrlines.push(0);
            }
    
        //	idleTime = idleTime.filter(Boolean); //remove empty items
        //	res.arrlines = arrlines;
            if (showdataset===true || showdataset==='object') res.dataset = work;
        //	res.idleTime = idleTime; //for use with the order information
        //	res.tm_microStops = nmcrStops * this.microStopThr;
        	res.nmcrStops = nmcrStops;
        //	res.onWorkonly = onWorkonly;
            res.maxSpeed = this.getMaxOfArray(onWorkonly,1)
            res.avgSpeed = this.getAvgOfArray(onWorkonly,1)
            res.avgSpeedAbs = avg;
            res.onwork = onWorkonly.length;
            res.workratio = Math.round(res.onwork/res.total * 100) / 100;
            work = arrlines = idleTime = null;
            return res;
        }
};

export default pure;