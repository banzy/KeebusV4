 const baseWidgets = [{
    labels: ['January', 'February', 'March', 'April', 'May', 'June', 'July'],
    datasets: [{
        label: 'Dataset',
        fill: false,
        lineTension: 0.3, //0 straight
        borderColor: 'rgba(75,192,192,1)',
        data: [65, 59, 80, 81, 56, 55, 40]
      }]
  },{ 
      label: "Car A - Speed (mph)",
      data: [0, 59, 75, 20, 20, 55, 40],
      lineTension: 0.3,
      fill: false,
      borderColor: 'red',
      backgroundColor: 'transparent',
      pointBorderColor: 'red',
      pointStyle: 'round'
  }
]

export default baseWidgets;