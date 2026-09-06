import LocalizedStrings from 'react-localization';

const strings = new LocalizedStrings({
  en:{
    Jan: 'Jan',Feb:'Feb',Mar:'Mar',Apr:'Apr',May:'May',Jun:'Jun',Jul:'Jul',Aug:'Aug',Sep:'Sep',Oct:'Oct',Nov:'Nov',Dec:'Dec', 
    sunday: "Sunday",
    monday: "Monday",
    tuesday: "Tuesday",
    wednesday: "Wednesday",
    thursday: "Thursday",
    friday: "Friday",
    saturday: "Saturday",
  },
  es: {
    Jan: 'Ene',Feb:'Feb',Mar:'Mar',Apr:'Abr',May:'May',Jun:'Jun',Jul:'Jul',Aug:'Ago',Sep:'Sep',Oct:'Oct',Nov:'Nov',Dec:'Dec', 
    sunday: "domingo",
    monday: "lunes",
    tuesday: "martes",
    wednesday: "miércoles",
    thursday: "jueves",
    friday: "viernes",
    saturday: "sábado"
  },
  fr: {
    Jan: 'Jan',Feb:'Fév',Mar:'Mar',Apr:'Avr',May:'Mai',Jun:'Jun',Jul:'Jul',Aug:'Aoû',Sep:'Sep',Oct:'Oct',Nov:'Nov',Dec:'Déc', 
    sunday: "dimanche",
    monday: "lundi",
    tuesday: "mardi",
    wednesday: "mercredi",
    thursday: "jeudi",
    friday: "vendredi",
    saturday: "samedi"
  }
 })
 
export default strings;