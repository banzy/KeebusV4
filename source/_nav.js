import Config from './views/components/config';
// function browserSize(){
//   const w = window, d = document, e = d.documentElement, g = d.getElementsByTagName('body')[0], x = w.innerWidth || e.clientWidth || g.clientWidth, y = w.innerHeight || e.clientHeight || g.clientHeight;
//   return { x: x, y: y }
// }

const user = JSON.parse(sessionStorage.getItem('user'));

// console.log('user',user);
let items = [{
      name: 'Panel',
      url: '/dashboard/0',
      icon: 'icon-speedometer',
      badge: {
        variant: 'info',
        //text: 'NEW',
      },
  }]
    
const standard = [
    {
      name: 'Historical',
      url: '/historical',
      icon: 'icon-layers',
    },
    {
      name: 'Calendar',
      url: '/calendar',
      icon: 'icon-calendar',
    },
    {
      name: 'Settings',
      url: '/settings',
      icon: 'icon-settings',
    },
    {
      name: 'Unit Setup',
      url: '/setup',
      icon: 'icon-energy',
    },
    {
      name: 'Events',
      url: '/events',
      icon: 'icon-bell',
    }
  ]

  const stops = [{
      name: 'Stops',
      url: '/stops',
      icon: 'icon-clock',
    }]

  if (!user.production_line) {
      items = [...items, ...standard]
  } else {
      items = [...items, ...stops]
  } 


if (JSON.parse(sessionStorage.getItem('electronsExist'))===true) {
  items.push({
      name: 'SIM GPS',
      url: '/sim',
     // icon: 'sim_icon', // fa fa-rss rss singnal wifi 
      icon: 'icon-globe',
    })
}

// if (browserSize().x > 640 && !user.production_line) {
//   items.push({
//       name: 'API',
//       url: '/api',
//       icon: 'icon-feed',
//   })
// }

if (user.token && user.company==='001' && parseInt(user.role)===0) {
  items.push({
      name: 'Units',
      url: '/units',
      icon: 'icon-magnet'
  })
}

if (user.token && user.company==='010' && parseInt(user.role)===0) {
  items.push(stops[0])
}

if (user && user.token && (user.role === 0 || user.role === '0')) {
  items.push({ name: 'Production questions', url: '/intelligence', icon: 'icon-speech' });
}

items.push({ title: true, name: '_________'}, {
    name: 'exit',
    url: Config.localhost + '/login',
    icon: 'icon-logout',
    class: 'logout',
    //  attributes: { target: '_blank', rel: "noopener" },
  })

export default {items}

// https://coreui.io/v1/demo/AngularJS_Demo/#!/icons/simple-line-icons
