import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode.react';
import axios from 'axios';
import tools from '../modules/tools';
import Config from '../components/config';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

export default (props) => {
  
  const [objQR] = useState({
                        value: `https://keebus.pro/setup?${props.id}${props.tm}${props.lang==='en' ? '' : props.lang}`,
                        size: 160,
                        fgColor: '#00074f',
                        bgColor: '#FFFFFF',
                        level: 'L',
                        renderAs: 'canvas',
                        includeMargin: false
                      });

      useEffect(() => {
          callAction()
      }, [props.cn]); // eslint-disable-line react-hooks/exhaustive-deps


  const callAction = () => {

      if (props.token && tools.isValidEmail(props.email)) { 
        //console.log( this.state.QR.value)
        const canvas = document.getElementById("qr");
        //console.log(canvas);
        const axiosConfig = {
          headers: {
              'Content-Type': 'application/json',
              "Access-Control-Allow-Origin": "*",
              "Authorization": props.token
          }
        }
        const pngUrl = canvas.toDataURL("image/png")  // .replace("image/png", "image/octet-stream");
        axios.post(`${Config.serverURL}/sendEmail`, {
          to: props.email,
          subject: `QR validation email, unit: ${props.id}`,
          img: pngUrl.toString('base64'),
          id: props.id,
          text: 'Keebus QR setup code',
          html: `<html><body><div style='text-align:center; margin: 6px auto 8px auto'><span style="font-size: 22px">Keebus QR Unit Setup</span><br/>
          <a href=${objQR.value}>click here to check the unit</a></div></body></html>`
         },
          axiosConfig
        )
        .then(function (response) {
          if (response.data) toast.success(<div><span className="titletoast">Email </span>with QR Code has been sent.</div>);
        })
        .catch(function (error) {
          console.log(error);
        })
      }

  }  

  return (
    <div className='qr' style={{display:'block'}} onClick={callAction}>
        <ToastContainer closeButton={false} hideProgressBar={true} />
        <QRCode
            id='qr'
            value={objQR.value}
            size={objQR.size}
            fgColor={objQR.fgColor}
            bgColor={objQR.bgColor}
            level={objQR.level}
            renderAs={objQR.renderAs}
            includeMargin={objQR.includeMargin}
          /> 
    </div>
  )
}

  
//        // const imglink = `https://keebus.pro/QRs/QR_${this.props.id}.png`;
//           // html: `<html><body><div style='text-align:center; margin: 10px auto 0 auto'><span style="font-size: 24px">Keebus QR Unit Setup</span><br/><br/>
//           //         <a href=${this.state.QR.value}><img src=${imglink} alt="qr" width="140" height="140">
//           //         <br/><br/>click QR Code to setup unit ${this.props.id}</a>
//           //         </div></body></html>` // not working in all email clients