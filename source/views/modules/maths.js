
const Maths = {
  regrsLinear(x, coef={a:1,b:0},decimals=1){
    decimals = Math.pow(10, decimals);
    const p = []; 
    let n = 0;
    Object.keys(coef).forEach(key => {
      p[n] = coef[key];
      n++
    })
    return (x>0) ? Math.round((p[0]*x+p[1])*decimals)/decimals : 0
  }
}
export default Maths

// https://mycurvefit.com
