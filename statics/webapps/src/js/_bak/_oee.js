/**
 * Resize function without multiple trigger
 * 
 * Usage:
 * $(window).smartresize(function(){  
 *     // code here
 * });
 */

(function($,sr){
    // debouncing function from John Hann
    // http://unscriptable.com/index.php/2009/03/20/debouncing-javascript-methods/
    var debounce = function (func, threshold, execAsap) {
      var timeout;

        return function debounced () {
            var obj = this, args = arguments;
            function delayed () {
                if (!execAsap)
                    func.apply(obj, args); 
                timeout = null; 
            }
            if (timeout)
                clearTimeout(timeout);
            else if (execAsap)
                func.apply(obj, args);
            timeout = setTimeout(delayed, threshold || 100); 
        };
    };

    // smartresize 
    jQuery.fn[sr] = function(fn){  return fn ? this.bind('resize', debounce(fn)) : this.trigger(sr); };

})(jQuery,'smartresize'); 
/**
 * To change this license header, choose License Headers in Project Properties.
 * To change this template file, choose Tools | Templates
 * and open the template in the editor.
 */

var CURRENT_URL = window.location.href.split('#')[0].split('?')[0],
    $BODY = $('body'),
    $MENU_TOGGLE = $('#menu_toggle'),
    $SIDEBAR_MENU = $('#sidebar-menu'),
    $SIDEBAR_FOOTER = $('.sidebar-footer'),
    $LEFT_COL = $('.left_col'),
    $RIGHT_COL = $('.right_col'),
    $NAV_MENU = $('.nav_menu'),
    $FOOTER = $('footer');

	
	
// Sidebar
function init_sidebar() {
// TODO: This is some kind of easy fix, maybe we can improve this
var setContentHeight = function () {
	// reset height
	$RIGHT_COL.css('min-height', $(window).height());

	var bodyHeight = $BODY.outerHeight(),
		footerHeight = $BODY.hasClass('footer_fixed') ? -10 : $FOOTER.height(),
		leftColHeight = $LEFT_COL.eq(1).height() + $SIDEBAR_FOOTER.height(),
		contentHeight = bodyHeight < leftColHeight ? leftColHeight : bodyHeight;

	// normalize content
	contentHeight -= $NAV_MENU.height() + footerHeight;

	$RIGHT_COL.css('min-height', contentHeight);
};

  $SIDEBAR_MENU.find('a').on('click', function(ev) {
	  console.log('clicked - sidebar_menu');
        var $li = $(this).parent();

        if ($li.is('.active')) {
            $li.removeClass('active active-sm');
            $('ul:first', $li).slideUp(function() {
                setContentHeight();
            });
        } else {
            // prevent closing menu if we are on child menu
            if (!$li.parent().is('.child_menu')) {
                $SIDEBAR_MENU.find('li').removeClass('active active-sm');
                $SIDEBAR_MENU.find('li ul').slideUp();
            }else
            {
				if ( $BODY.is( ".nav-sm" ) )
				{
					$li.parent().find( "li" ).removeClass( "active active-sm" );
					$li.parent().find( "li ul" ).slideUp();
				}
			}
            $li.addClass('active');

            $('ul:first', $li).slideDown(function() {
                setContentHeight();
            });
        }
    });

// toggle small or large menu 
$MENU_TOGGLE.on('click', function() {
		console.log('clicked - menu toggle');
		
		if ($BODY.hasClass('nav-md')) {
			$SIDEBAR_MENU.find('li.active ul').hide();
			$SIDEBAR_MENU.find('li.active').addClass('active-sm').removeClass('active');
		} else {
			$SIDEBAR_MENU.find('li.active-sm ul').show();
			$SIDEBAR_MENU.find('li.active-sm').addClass('active').removeClass('active-sm');
		}

	$BODY.toggleClass('nav-md nav-sm');

	setContentHeight();

	$('.dataTable').each ( function () { $(this).dataTable().fnDraw(); });
});

	// check active menu
	$SIDEBAR_MENU.find('a[href="' + CURRENT_URL + '"]').parent('li').addClass('current-page');

	$SIDEBAR_MENU.find('a').filter(function () {
		return this.href == CURRENT_URL;
	}).parent('li').addClass('current-page').parents('ul').slideDown(function() {
		setContentHeight();
	}).parent().addClass('active');

	// recompute content when resizing
	$(window).smartresize(function(){  
		setContentHeight();
	});

	setContentHeight();

	// fixed sidebar
	if ($.fn.mCustomScrollbar) {
		$('.menu_fixed').mCustomScrollbar({
			autoHideScrollbar: true,
			theme: 'minimal',
			mouseWheel:{ preventDefault: true }
		});
	}
};
// /Sidebar

	var randNum = function() {
	  return (Math.floor(Math.random() * (1 + 40 - 20))) + 20;
	}; 

// Panel toolbox
$(document).ready(function() {
    $('.collapse-link').on('click', function() {
        var $BOX_PANEL = $(this).closest('.x_panel'),
            $ICON = $(this).find('i'),
            $BOX_CONTENT = $BOX_PANEL.find('.x_content');
        
        // fix for some div with hardcoded fix class
        if ($BOX_PANEL.attr('style')) {
            $BOX_CONTENT.slideToggle(200, function(){
                $BOX_PANEL.removeAttr('style');
            });
        } else {
            $BOX_CONTENT.slideToggle(200); 
            $BOX_PANEL.css('height', 'auto');  
        }

        $ICON.toggleClass('fa-chevron-up fa-chevron-down');
    });

    $('.close-link').click(function () {
        var $BOX_PANEL = $(this).closest('.x_panel');

        $BOX_PANEL.remove();
    });
});
// /Panel toolbox

// Tooltip
$(document).ready(function() {
    $('[data-toggle="tooltip"]').tooltip({
        container: 'body'
    });
});
// /Tooltip

// Progressbar
// if ($(".progress .progress-bar")[0]) {
//     $('.progress .progress-bar').progressbar();
// }
// /Progressbar

// Switchery
$(document).ready(function() {
    if ($(".js-switch")[0]) {
        var elems = Array.prototype.slice.call(document.querySelectorAll('.js-switch'));
        elems.forEach(function (html) {
            var switchery = new Switchery(html, {
                color: '#26B99A'
            });
        });
    }
});
// /Switchery


// iCheck
$(document).ready(function() {
    if ($("input.flat")[0]) {
        $(document).ready(function () {
            $('input.flat').iCheck({
                checkboxClass: 'icheckbox_flat-green',
                radioClass: 'iradio_flat-green'
            });
        });
    }
});
// /iCheck

// Table
$('table input').on('ifChecked', function () {
    checkState = '';
    $(this).parent().parent().parent().addClass('selected');
    countChecked();
});
$('table input').on('ifUnchecked', function () {
    checkState = '';
    $(this).parent().parent().parent().removeClass('selected');
    countChecked();
});

var checkState = '';

$('.bulk_action input').on('ifChecked', function () {
    checkState = '';
    $(this).parent().parent().parent().addClass('selected');
    countChecked();
});
$('.bulk_action input').on('ifUnchecked', function () {
    checkState = '';
    $(this).parent().parent().parent().removeClass('selected');
    countChecked();
});
$('.bulk_action input#check-all').on('ifChecked', function () {
    checkState = 'all';
    countChecked();
});
$('.bulk_action input#check-all').on('ifUnchecked', function () {
    checkState = 'none';
    countChecked();
});

function countChecked() {
    if (checkState === 'all') {
        $(".bulk_action input[name='table_records']").iCheck('check');
    }
    if (checkState === 'none') {
        $(".bulk_action input[name='table_records']").iCheck('uncheck');
    }

    var checkCount = $(".bulk_action input[name='table_records']:checked").length;

    if (checkCount) {
        $('.column-title').hide();
        $('.bulk-actions').show();
        $('.action-cnt').html(checkCount + ' Records Selected');
    } else {
        $('.column-title').show();
        $('.bulk-actions').hide();
    }
}



// Accordion
$(document).ready(function() {
    $(".expand").on("click", function () {
        $(this).next().slideToggle(200);
        $expand = $(this).find(">:first-child");

        if ($expand.text() == "+") {
            $expand.text("-");
        } else {
            $expand.text("+");
        }
    });
});

// NProgress
if (typeof NProgress != 'undefined') {
    $(document).ready(function () {
        NProgress.start();
    });

    $(window).load(function () {
        NProgress.done();
    });
}

	
	  //hover and retain popover when on popover content
        var originalLeave = $.fn.popover.Constructor.prototype.leave;
        $.fn.popover.Constructor.prototype.leave = function(obj) {
          var self = obj instanceof this.constructor ?
            obj : $(obj.currentTarget)[this.type](this.getDelegateOptions()).data('bs.' + this.type);
          var container, timeout;

          originalLeave.call(this, obj);

          if (obj.currentTarget) {
            container = $(obj.currentTarget).siblings('.popover');
            timeout = self.timeout;
            container.one('mouseenter', function() {
              //We entered the actual popover – call off the dogs
              clearTimeout(timeout);
              //Let's monitor popover content instead
              container.one('mouseleave', function() {
                $.fn.popover.Constructor.prototype.leave.call(self, self);
              });
            });
          }
        };

        $('body').popover({
          selector: '[data-popover]',
          trigger: 'click hover',
          delay: {
            show: 50,
            hide: 400
          }
        });


	function gd(year, month, day) {
		return new Date(year, month - 1, day).getTime();
	}
	  
	
	function init_flot_chart(){
		
		if( typeof ($.plot) === 'undefined'){ return; }
		
		console.log('init_flot_chart');
		
		
		
		var arr_data1 = [
			[gd(2012, 1, 1), 17],
			[gd(2012, 1, 2), 74],
			[gd(2012, 1, 3), 6],
			[gd(2012, 1, 4), 39],
			[gd(2012, 1, 5), 20],
			[gd(2012, 1, 6), 85],
			[gd(2012, 1, 7), 7]
		];

		var arr_data2 = [
		  [gd(2012, 1, 1), 82],
		  [gd(2012, 1, 2), 23],
		  [gd(2012, 1, 3), 66],
		  [gd(2012, 1, 4), 9],
		  [gd(2012, 1, 5), 119],
		  [gd(2012, 1, 6), 6],
		  [gd(2012, 1, 7), 9]
		];
		
		var arr_data3 = [
			[0, 1],
			[1, 9],
			[2, 6],
			[3, 10],
			[4, 5],
			[5, 17],
			[6, 6],
			[7, 10],
			[8, 7],
			[9, 11],
			[10, 35],
			[11, 9],
			[12, 12],
			[13, 5],
			[14, 3],
			[15, 4],
			[16, 9]
		];
		
		var chart_plot_02_data = [];		
		
		for (var i = 0; i < 30; i++) {
		  chart_plot_02_data.push([new Date(Date.today().add(i).days()).getTime(), randNum() + i + i + 10]);
		}
		
		
		var chart_plot_01_settings = {
          series: {
            lines: {
              show: false,
              fill: true
            },
            splines: {
              show: true,
              tension: 0.4,
              lineWidth: 1,
              fill: 0.4
            },
            points: {
              radius: 0,
              show: true
            },
            shadowSize: 2
          },
          grid: {
            verticalLines: true,
            hoverable: true,
            clickable: true,
            tickColor: "#d5d5d5",
            borderWidth: 1,
            color: '#fff'
          },
          colors: ["rgba(38, 185, 154, 0.38)", "rgba(3, 88, 106, 0.38)"],
          xaxis: {
            tickColor: "rgba(51, 51, 51, 0.06)",
            mode: "time",
            tickSize: [1, "day"],
            //tickLength: 10,
            axisLabel: "Date",
            axisLabelUseCanvas: true,
            axisLabelFontSizePixels: 12,
            axisLabelFontFamily: 'Verdana, Arial',
            axisLabelPadding: 10
          },
          yaxis: {
            ticks: 8,
            tickColor: "rgba(51, 51, 51, 0.06)",
          },
          tooltip: false
        }
		
		var chart_plot_02_settings = {
			grid: {
				show: true,
				aboveData: true,
				color: "#3f3f3f",
				labelMargin: 10,
				axisMargin: 0,
				borderWidth: 0,
				borderColor: null,
				minBorderMargin: 5,
				clickable: true,
				hoverable: true,
				autoHighlight: true,
				mouseActiveRadius: 100
			},
			series: {
				lines: {
					show: true,
					fill: true,
					lineWidth: 2,
					steps: false
				},
				points: {
					show: true,
					radius: 4.5,
					symbol: "circle",
					lineWidth: 3.0
				}
			},
			legend: {
				position: "ne",
				margin: [0, -25],
				noColumns: 0,
				labelBoxBorderColor: null,
				labelFormatter: function(label, series) {
					return label + '&nbsp;&nbsp;';
				},
				width: 40,
				height: 1
			},
			colors: ['#96CA59', '#3F97EB', '#72c380', '#6f7a8a', '#f7cb38', '#5a8022', '#2c7282'],
			shadowSize: 0,
			tooltip: true,
			tooltipOpts: {
				content: "%s: %y.0",
				xDateFormat: "%d/%m",
			shifts: {
				x: -30,
				y: -50
			},
			defaultTheme: false
			},
			yaxis: {
				min: 0
			},
			xaxis: {
				mode: "time",
				minTickSize: [1, "day"],
				timeformat: "%d/%m/%y",
				min: chart_plot_02_data[0][0],
				max: chart_plot_02_data[20][0]
			}
		}
        
		
        if ($("#chart_plot_01").length){
			console.log('Plot1');
			
			$.plot( $("#chart_plot_01"), [ arr_data1, arr_data2 ],  chart_plot_01_settings );
		}
		
		
		if ($("#chart_plot_02").length){
			console.log('Plot2');
			
			$.plot( $("#chart_plot_02"), 
			[{ 
				label: "Email Sent", 
				data: chart_plot_02_data, 
				lines: { 
					fillColor: "rgba(150, 202, 89, 0.12)" 
				}, 
				points: { 
					fillColor: "#fff" } 
			}], chart_plot_02_settings);
			
		}
		
	  
	} 
	
		
	/* STARRR */
			
	function init_starrr() {
		
		if( typeof (starrr) === 'undefined'){ return; }
		console.log('init_starrr');
		
		$(".stars").starrr();

		$('.stars-existing').starrr({
		  rating: 4
		});

		$('.stars').on('starrr:change', function (e, value) {
		  $('.stars-count').html(value);
		});

		$('.stars-existing').on('starrr:change', function (e, value) {
		  $('.stars-count-existing').html(value);
		});
		
	  };
	
	
	function init_JQVmap(){

		//console.log('check init_JQVmap [' + typeof (VectorCanvas) + '][' + typeof (jQuery.fn.vectorMap) + ']' );	
		
		if(typeof (jQuery.fn.vectorMap) === 'undefined'){ return; }
		
		console.log('init_JQVmap');
	     
			if ($('#world-map-gdp').length ){
		 
				$('#world-map-gdp').vectorMap({
					map: 'world_en',
					backgroundColor: null,
					color: '#ffffff',
					hoverOpacity: 0.7,
					selectedColor: '#666666',
					enableZoom: true,
					showTooltip: true,
					values: sample_data,
					scaleColors: ['#E6F2F0', '#149B7E'],
					normalizeFunction: 'polynomial'
				});
			
			}
			
			if ($('#usa_map').length ){
			
				$('#usa_map').vectorMap({
					map: 'usa_en',
					backgroundColor: null,
					color: '#ffffff',
					hoverOpacity: 0.7,
					selectedColor: '#666666',
					enableZoom: true,
					showTooltip: true,
					values: sample_data,
					scaleColors: ['#E6F2F0', '#149B7E'],
					normalizeFunction: 'polynomial'
				});
			
			}
			
	};
			
	    
	function init_skycons(){
				
			if( typeof (Skycons) === 'undefined'){ return; }
			console.log('init_skycons');
		
			var icons = new Skycons({
				"color": "#73879C"
			  }),
			  list = [
				"clear-day", "clear-night", "",
				"partly-cloudy-night", "cloudy", "rain", "sleet", "snow", "wind",
				"fog"
			  ],
			  i;

			for (i = list.length; i--;)
			  icons.set(list[i], list[i]);
			icons.play();
	}  
	   
	function init_chart_doughnut(value){
		if( typeof (Chart) === 'undefined'){ return; }
		console.log('init_chart_doughnut');
		if ($('.canvasDoughnut').length){	
			var chart_doughnut_settings = {
					type: 'doughnut',
					tooltipFillColor: "rgba(51, 51, 51, 0.55)",
					data: {
						labels: [
							"A",
							""
						],
						datasets: [{
							data: [value, 100-value],
							backgroundColor: [
								"orange",
								"#DDDDDD"
							],
							hoverBackgroundColor: [
								"#B370CF",
								"#CFD4D8"							
							]
						}]
					},
					options: { 
						legend: false, 
						responsive: false 
					}
				}
	
				$('.canvasDoughnut').each(function(){
					var chart_element = $(this);
					var chart_doughnut = new Chart( chart_element, chart_doughnut_settings);
				})			
			
			}  
	   
	}
	   
	function init_gauge(current) {
			
		if( typeof (Gauge) === 'undefined'){ return; }
		// console.log('init_gauge [' + $('.gauge-chart').length + ']');
		// console.log('init_gauge');
		  var chart_gauge_settings = {
		  lines: 12,
		  angle: 0,
          lineWidth: 0.38,
		  pointer: {
			  length: 0.75,
			  strokeWidth: 0.042,
			  color: '#1D212A'
		  },
		  limitMax: 'false',
		  colorStart: '#3a99d8',
		  colorStop: '#3a99d8',
		  strokeColor: 'lightgray',
		  generateGradient: true
	  };

		if ($('#chart_gauge_05').length){ 
			var chart_gauge_05_elem = document.getElementById('chart_gauge_05');
			chart_gauge_settings.colorStart = 'orange';
			chart_gauge_settings.colorStop = 'orange';
			var chart_gauge_05 = new Gauge(chart_gauge_05_elem).setOptions(chart_gauge_settings);
		}	
		
		if ($('#gauge-text').length){ 
			chart_gauge_05.maxValue = 100;
			chart_gauge_05.animationSpeed = 24;
			chart_gauge_05.set(current);
			chart_gauge_05.setTextField(document.getElementById("gauge-text"));
		}
		
		if ($('#chart_gauge_02').length){
			var chart_gauge_02_elem = document.getElementById('chart_gauge_02');
			var chart_gauge_02 = new Gauge(chart_gauge_02_elem).setOptions(chart_gauge_settings);
		}
		
		if ($('#gauge-text2').length){
			chart_gauge_02.maxValue = 9000;
			chart_gauge_02.animationSpeed = 32;
			chart_gauge_02.set(2400);
			chart_gauge_02.setTextField(document.getElementById("gauge-text2"));
		}
	
	}   
   
	   /* AUTOCOMPLETE */
			
		function init_autocomplete() {
			
			if( typeof ($.fn.autocomplete) === 'undefined'){ return; }
			console.log('init_autocomplete');
			
			var countries = { AD:"Andorra",A2:"Andorra Test",AE:"United Arab Emirates",AF:"Afghanistan",AG:"Antigua and Barbuda",AI:"Anguilla",AL:"Albania",AM:"Armenia",AN:"Netherlands Antilles",AO:"Angola",AQ:"Antarctica",AR:"Argentina",AS:"American Samoa",AT:"Austria",AU:"Australia",AW:"Aruba",AX:"Åland Islands",AZ:"Azerbaijan",BA:"Bosnia and Herzegovina",BB:"Barbados",BD:"Bangladesh",BE:"Belgium",BF:"Burkina Faso",BG:"Bulgaria",BH:"Bahrain",BI:"Burundi",BJ:"Benin",BL:"Saint Barthélemy",BM:"Bermuda",BN:"Brunei",BO:"Bolivia",BQ:"British Antarctic Territory",BR:"Brazil",BS:"Bahamas",BT:"Bhutan",BV:"Bouvet Island",BW:"Botswana",BY:"Belarus",BZ:"Belize",CA:"Canada",CC:"Cocos [Keeling] Islands",CD:"Congo - Kinshasa",CF:"Central African Republic",CG:"Congo - Brazzaville",CH:"Switzerland",CI:"Côte d’Ivoire",CK:"Cook Islands",CL:"Chile",CM:"Cameroon",CN:"China",CO:"Colombia",CR:"Costa Rica",CS:"Serbia and Montenegro",CT:"Canton and Enderbury Islands",CU:"Cuba",CV:"Cape Verde",CX:"Christmas Island",CY:"Cyprus",CZ:"Czech Republic",DD:"East Germany",DE:"Germany",DJ:"Djibouti",DK:"Denmark",DM:"Dominica",DO:"Dominican Republic",DZ:"Algeria",EC:"Ecuador",EE:"Estonia",EG:"Egypt",EH:"Western Sahara",ER:"Eritrea",ES:"Spain",ET:"Ethiopia",FI:"Finland",FJ:"Fiji",FK:"Falkland Islands",FM:"Micronesia",FO:"Faroe Islands",FQ:"French Southern and Antarctic Territories",FR:"France",FX:"Metropolitan France",GA:"Gabon",GB:"United Kingdom",GD:"Grenada",GE:"Georgia",GF:"French Guiana",GG:"Guernsey",GH:"Ghana",GI:"Gibraltar",GL:"Greenland",GM:"Gambia",GN:"Guinea",GP:"Guadeloupe",GQ:"Equatorial Guinea",GR:"Greece",GS:"South Georgia and the South Sandwich Islands",GT:"Guatemala",GU:"Guam",GW:"Guinea-Bissau",GY:"Guyana",HK:"Hong Kong SAR China",HM:"Heard Island and McDonald Islands",HN:"Honduras",HR:"Croatia",HT:"Haiti",HU:"Hungary",ID:"Indonesia",IE:"Ireland",IL:"Israel",IM:"Isle of Man",IN:"India",IO:"British Indian Ocean Territory",IQ:"Iraq",IR:"Iran",IS:"Iceland",IT:"Italy",JE:"Jersey",JM:"Jamaica",JO:"Jordan",JP:"Japan",JT:"Johnston Island",KE:"Kenya",KG:"Kyrgyzstan",KH:"Cambodia",KI:"Kiribati",KM:"Comoros",KN:"Saint Kitts and Nevis",KP:"North Korea",KR:"South Korea",KW:"Kuwait",KY:"Cayman Islands",KZ:"Kazakhstan",LA:"Laos",LB:"Lebanon",LC:"Saint Lucia",LI:"Liechtenstein",LK:"Sri Lanka",LR:"Liberia",LS:"Lesotho",LT:"Lithuania",LU:"Luxembourg",LV:"Latvia",LY:"Libya",MA:"Morocco",MC:"Monaco",MD:"Moldova",ME:"Montenegro",MF:"Saint Martin",MG:"Madagascar",MH:"Marshall Islands",MI:"Midway Islands",MK:"Macedonia",ML:"Mali",MM:"Myanmar [Burma]",MN:"Mongolia",MO:"Macau SAR China",MP:"Northern Mariana Islands",MQ:"Martinique",MR:"Mauritania",MS:"Montserrat",MT:"Malta",MU:"Mauritius",MV:"Maldives",MW:"Malawi",MX:"Mexico",MY:"Malaysia",MZ:"Mozambique",NA:"Namibia",NC:"New Caledonia",NE:"Niger",NF:"Norfolk Island",NG:"Nigeria",NI:"Nicaragua",NL:"Netherlands",NO:"Norway",NP:"Nepal",NQ:"Dronning Maud Land",NR:"Nauru",NT:"Neutral Zone",NU:"Niue",NZ:"New Zealand",OM:"Oman",PA:"Panama",PC:"Pacific Islands Trust Territory",PE:"Peru",PF:"French Polynesia",PG:"Papua New Guinea",PH:"Philippines",PK:"Pakistan",PL:"Poland",PM:"Saint Pierre and Miquelon",PN:"Pitcairn Islands",PR:"Puerto Rico",PS:"Palestinian Territories",PT:"Portugal",PU:"U.S. Miscellaneous Pacific Islands",PW:"Palau",PY:"Paraguay",PZ:"Panama Canal Zone",QA:"Qatar",RE:"Réunion",RO:"Romania",RS:"Serbia",RU:"Russia",RW:"Rwanda",SA:"Saudi Arabia",SB:"Solomon Islands",SC:"Seychelles",SD:"Sudan",SE:"Sweden",SG:"Singapore",SH:"Saint Helena",SI:"Slovenia",SJ:"Svalbard and Jan Mayen",SK:"Slovakia",SL:"Sierra Leone",SM:"San Marino",SN:"Senegal",SO:"Somalia",SR:"Suriname",ST:"São Tomé and Príncipe",SU:"Union of Soviet Socialist Republics",SV:"El Salvador",SY:"Syria",SZ:"Swaziland",TC:"Turks and Caicos Islands",TD:"Chad",TF:"French Southern Territories",TG:"Togo",TH:"Thailand",TJ:"Tajikistan",TK:"Tokelau",TL:"Timor-Leste",TM:"Turkmenistan",TN:"Tunisia",TO:"Tonga",TR:"Turkey",TT:"Trinidad and Tobago",TV:"Tuvalu",TW:"Taiwan",TZ:"Tanzania",UA:"Ukraine",UG:"Uganda",UM:"U.S. Minor Outlying Islands",US:"United States",UY:"Uruguay",UZ:"Uzbekistan",VA:"Vatican City",VC:"Saint Vincent and the Grenadines",VD:"North Vietnam",VE:"Venezuela",VG:"British Virgin Islands",VI:"U.S. Virgin Islands",VN:"Vietnam",VU:"Vanuatu",WF:"Wallis and Futuna",WK:"Wake Island",WS:"Samoa",YD:"People's Democratic Republic of Yemen",YE:"Yemen",YT:"Mayotte",ZA:"South Africa",ZM:"Zambia",ZW:"Zimbabwe",ZZ:"Unknown or Invalid Region" };

			var countriesArray = $.map(countries, function(value, key) {
			  return {
				value: value,
				data: key
			  };
			});

			// initialize autocomplete with custom appendTo
			$('#autocomplete-custom-append').autocomplete({
			  lookup: countriesArray
			});
			
		};
	   
	 /* AUTOSIZE */
			
		function init_autosize() {
			
			if(typeof $.fn.autosize !== 'undefined'){
			
			autosize($('.resizable_textarea'));
			
			}
			
		};  
	   
	   /* PARSLEY */
			
		function init_parsley() {
			
			if( typeof (parsley) === 'undefined'){ return; }
			console.log('init_parsley');
			
			$/*.listen*/('parsley:field:validate', function() {
			  validateFront();
			});
			$('#demo-form .btn').on('click', function() {
			  $('#demo-form').parsley().validate();
			  validateFront();
			});
			var validateFront = function() {
			  if (true === $('#demo-form').parsley().isValid()) {
				$('.bs-callout-info').removeClass('hidden');
				$('.bs-callout-warning').addClass('hidden');
			  } else {
				$('.bs-callout-info').addClass('hidden');
				$('.bs-callout-warning').removeClass('hidden');
			  }
			};
		  
			$/*.listen*/('parsley:field:validate', function() {
			  validateFront();
			});
			$('#demo-form2 .btn').on('click', function() {
			  $('#demo-form2').parsley().validate();
			  validateFront();
			});
			var validateFront = function() {
			  if (true === $('#demo-form2').parsley().isValid()) {
				$('.bs-callout-info').removeClass('hidden');
				$('.bs-callout-warning').addClass('hidden');
			  } else {
				$('.bs-callout-info').addClass('hidden');
				$('.bs-callout-warning').removeClass('hidden');
			  }
			};
			
			  try {
				hljs.initHighlightingOnLoad();
			  } catch (err) {}
			
		};
	   
		
		  /* INPUTS */
		  
			function onAddTag(tag) {
				alert("Added a tag: " + tag);
			  }

			  function onRemoveTag(tag) {
				alert("Removed a tag: " + tag);
			  }

			  function onChangeTag(input, tag) {
				alert("Changed a tag: " + tag);
			  }

			  //tags input
			function init_TagsInput() {
				  
				if(typeof $.fn.tagsInput !== 'undefined'){	
				 
				$('#tags_1').tagsInput({
				  width: 'auto'
				});
				
				}
				
		    };
	   
		/* SELECT2 */
	  
		function init_select2() {
			 
			if( typeof (select2) === 'undefined'){ return; }
			console.log('init_toolbox');
			 
			$(".select2_single").select2({
			  placeholder: "Select a state",
			  allowClear: true
			});
			$(".select2_group").select2({});
			$(".select2_multiple").select2({
			  maximumSelectionLength: 4,
			  placeholder: "With Max Selection limit 4",
			  allowClear: true
			});
			
		};
	   
	   /* WYSIWYG EDITOR */

		function init_wysiwyg() {
			
		if( typeof ($.fn.wysiwyg) === 'undefined'){ return; }
		console.log('init_wysiwyg');	
			
        function init_ToolbarBootstrapBindings() {
          var fonts = ['Serif', 'Sans', 'Arial', 'Arial Black', 'Courier',
              'Courier New', 'Comic Sans MS', 'Helvetica', 'Impact', 'Lucida Grande', 'Lucida Sans', 'Tahoma', 'Times',
              'Times New Roman', 'Verdana'
            ],
            fontTarget = $('[title=Font]').siblings('.dropdown-menu');
          $.each(fonts, function(idx, fontName) {
            fontTarget.append($('<li><a data-edit="fontName ' + fontName + '" style="font-family:\'' + fontName + '\'">' + fontName + '</a></li>'));
          });
          $('a[title]').tooltip({
            container: 'body'
          });
          $('.dropdown-menu input').click(function() {
              return false;
            })
            .change(function() {
              $(this).parent('.dropdown-menu').siblings('.dropdown-toggle').dropdown('toggle');
            })
            .keydown('esc', function() {
              this.value = '';
              $(this).change();
            });

          $('[data-role=magic-overlay]').each(function() {
            var overlay = $(this),
              target = $(overlay.data('target'));
            overlay.css('opacity', 0).css('position', 'absolute').offset(target.offset()).width(target.outerWidth()).height(target.outerHeight());
          });

          if ("onwebkitspeechchange" in document.createElement("input")) {
            var editorOffset = $('#editor').offset();

            $('.voiceBtn').css('position', 'absolute').offset({
              top: editorOffset.top,
              left: editorOffset.left + $('#editor').innerWidth() - 35
            });
          } else {
            $('.voiceBtn').hide();
          }
        }

        function showErrorAlert(reason, detail) {
          var msg = '';
          if (reason === 'unsupported-file-type') {
            msg = "Unsupported format " + detail;
          } else {
            console.log("error uploading file", reason, detail);
          }
          $('<div class="alert"> <button type="button" class="close" data-dismiss="alert">&times;</button>' +
            '<strong>File upload error</strong> ' + msg + ' </div>').prependTo('#alerts');
        }

       $('.editor-wrapper').each(function(){
			var id = $(this).attr('id');	//editor-one
			
			$(this).wysiwyg({
				toolbarSelector: '[data-target="#' + id + '"]',
				fileUploadError: showErrorAlert
			});	
		});
 
		
        window.prettyPrint;
        prettyPrint();
	
    };
	  
	/* CROPPER */
		
		function init_cropper() {
			
			
			if( typeof ($.fn.cropper) === 'undefined'){ return; }
			console.log('init_cropper');
			
			var $image = $('#image');
			var $download = $('#download');
			var $dataX = $('#dataX');
			var $dataY = $('#dataY');
			var $dataHeight = $('#dataHeight');
			var $dataWidth = $('#dataWidth');
			var $dataRotate = $('#dataRotate');
			var $dataScaleX = $('#dataScaleX');
			var $dataScaleY = $('#dataScaleY');
			var options = {
				  aspectRatio: 16 / 9,
				  preview: '.img-preview',
				  crop: function (e) {
					$dataX.val(Math.round(e.x));
					$dataY.val(Math.round(e.y));
					$dataHeight.val(Math.round(e.height));
					$dataWidth.val(Math.round(e.width));
					$dataRotate.val(e.rotate);
					$dataScaleX.val(e.scaleX);
					$dataScaleY.val(e.scaleY);
				  }
				};


			// Tooltip
			$('[data-toggle="tooltip"]').tooltip();


			// Cropper
			$image.on({
			  'build.cropper': function (e) {
				console.log(e.type);
			  },
			  'built.cropper': function (e) {
				console.log(e.type);
			  },
			  'cropstart.cropper': function (e) {
				console.log(e.type, e.action);
			  },
			  'cropmove.cropper': function (e) {
				console.log(e.type, e.action);
			  },
			  'cropend.cropper': function (e) {
				console.log(e.type, e.action);
			  },
			  'crop.cropper': function (e) {
				console.log(e.type, e.x, e.y, e.width, e.height, e.rotate, e.scaleX, e.scaleY);
			  },
			  'zoom.cropper': function (e) {
				console.log(e.type, e.ratio);
			  }
			}).cropper(options);


			// Buttons
			if (!$.isFunction(document.createElement('canvas').getContext)) {
			  $('button[data-method="getCroppedCanvas"]').prop('disabled', true);
			}

			if (typeof document.createElement('cropper').style.transition === 'undefined') {
			  $('button[data-method="rotate"]').prop('disabled', true);
			  $('button[data-method="scale"]').prop('disabled', true);
			}


			// Download
			if (typeof $download[0].download === 'undefined') {
			  $download.addClass('disabled');
			}


			// Options
			$('.docs-toggles').on('change', 'input', function () {
			  var $this = $(this);
			  var name = $this.attr('name');
			  var type = $this.prop('type');
			  var cropBoxData;
			  var canvasData;

			  if (!$image.data('cropper')) {
				return;
			  }

			  if (type === 'checkbox') {
				options[name] = $this.prop('checked');
				cropBoxData = $image.cropper('getCropBoxData');
				canvasData = $image.cropper('getCanvasData');

				options.built = function () {
				  $image.cropper('setCropBoxData', cropBoxData);
				  $image.cropper('setCanvasData', canvasData);
				};
			  } else if (type === 'radio') {
				options[name] = $this.val();
			  }

			  $image.cropper('destroy').cropper(options);
			});


			// Methods
			$('.docs-buttons').on('click', '[data-method]', function () {
			  var $this = $(this);
			  var data = $this.data();
			  var $target;
			  var result;

			  if ($this.prop('disabled') || $this.hasClass('disabled')) {
				return;
			  }

			  if ($image.data('cropper') && data.method) {
				data = $.extend({}, data); // Clone a new one

				if (typeof data.target !== 'undefined') {
				  $target = $(data.target);

				  if (typeof data.option === 'undefined') {
					try {
					  data.option = JSON.parse($target.val());
					} catch (e) {
					  console.log(e.message);
					}
				  }
				}

				result = $image.cropper(data.method, data.option, data.secondOption);

				switch (data.method) {
				  case 'scaleX':
				  case 'scaleY':
					$(this).data('option', -data.option);
					break;

				  case 'getCroppedCanvas':
					if (result) {

					  // Bootstrap's Modal
					  $('#getCroppedCanvasModal').modal().find('.modal-body').html(result);

					  if (!$download.hasClass('disabled')) {
						$download.attr('href', result.toDataURL());
					  }
					}

					break;
				}

				if ($.isPlainObject(result) && $target) {
				  try {
					$target.val(JSON.stringify(result));
				  } catch (e) {
					console.log(e.message);
				  }
				}

			  }
			});

			// Keyboard
			$(document.body).on('keydown', function (e) {
			  if (!$image.data('cropper') || this.scrollTop > 300) {
				return;
			  }

			  switch (e.which) {
				case 37:
				  e.preventDefault();
				  $image.cropper('move', -1, 0);
				  break;

				case 38:
				  e.preventDefault();
				  $image.cropper('move', 0, -1);
				  break;

				case 39:
				  e.preventDefault();
				  $image.cropper('move', 1, 0);
				  break;

				case 40:
				  e.preventDefault();
				  $image.cropper('move', 0, 1);
				  break;
			  }
			});

			// Import image
			var $inputImage = $('#inputImage');
			var URL = window.URL || window.webkitURL;
			var blobURL;

			if (URL) {
			  $inputImage.change(function () {
				var files = this.files;
				var file;

				if (!$image.data('cropper')) {
				  return;
				}

				if (files && files.length) {
				  file = files[0];

				  if (/^image\/\w+$/.test(file.type)) {
					blobURL = URL.createObjectURL(file);
					$image.one('built.cropper', function () {

					  // Revoke when load complete
					  URL.revokeObjectURL(blobURL);
					}).cropper('reset').cropper('replace', blobURL);
					$inputImage.val('');
				  } else {
					window.alert('Please choose an image file.');
				  }
				}
			  });
			} else {
			  $inputImage.prop('disabled', true).parent().addClass('disabled');
			}
			
			
		};
		
		/* CROPPER --- end */  
	  
		/* KNOB */
	  
		function init_knob() {
		
				if( typeof ($.fn.knob) === 'undefined'){ return; }
				console.log('init_knob');
	
				$(".knob").knob({
				  change: function(value) {
					//console.log("change : " + value);
				  },
				  release: function(value) {
					//console.log(this.$.attr('value'));
					console.log("release : " + value);
				  },
				  cancel: function() {
					console.log("cancel : ", this);
				  },
				  /*format : function (value) {
				   return value + '%';
				   },*/
				  draw: function() {

					// "tron" case
					if (this.$.data('skin') == 'tron') {

					  this.cursorExt = 0.3;

					  var a = this.arc(this.cv) // Arc
						,
						pa // Previous arc
						, r = 1;

					  this.g.lineWidth = this.lineWidth;

					  if (this.o.displayPrevious) {
						pa = this.arc(this.v);
						this.g.beginPath();
						this.g.strokeStyle = this.pColor;
						this.g.arc(this.xy, this.xy, this.radius - this.lineWidth, pa.s, pa.e, pa.d);
						this.g.stroke();
					  }

					  this.g.beginPath();
					  this.g.strokeStyle = r ? this.o.fgColor : this.fgColor;
					  this.g.arc(this.xy, this.xy, this.radius - this.lineWidth, a.s, a.e, a.d);
					  this.g.stroke();

					  this.g.lineWidth = 2;
					  this.g.beginPath();
					  this.g.strokeStyle = this.o.fgColor;
					  this.g.arc(this.xy, this.xy, this.radius - this.lineWidth + 1 + this.lineWidth * 2 / 3, 0, 2 * Math.PI, false);
					  this.g.stroke();

					  return false;
					}
				  }
				  
				});

				// Example of infinite knob, iPod click wheel
				var v, up = 0,
				  down = 0,
				  i = 0,
				  $idir = $("div.idir"),
				  $ival = $("div.ival"),
				  incr = function() {
					i++;
					$idir.show().html("+").fadeOut();
					$ival.html(i);
				  },
				  decr = function() {
					i--;
					$idir.show().html("-").fadeOut();
					$ival.html(i);
				  };
				$("input.infinite").knob({
				  min: 0,
				  max: 20,
				  stopper: false,
				  change: function() {
					if (v > this.cv) {
					  if (up) {
						decr();
						up = 0;
					  } else {
						up = 1;
						down = 0;
					  }
					} else {
					  if (v < this.cv) {
						if (down) {
						  incr();
						  down = 0;
						} else {
						  down = 1;
						  up = 0;
						}
					  }
					}
					v = this.cv;
				  }
				});
				
		};
	 
		/* INPUT MASK */
			
		function init_InputMask() {
			
			if( typeof ($.fn.inputmask) === 'undefined'){ return; }
			console.log('init_InputMask');
			
				$(":input").inputmask();
				
		};
	  
		/* COLOR PICKER */
			 
		function init_ColorPicker() {
			
			if( typeof ($.fn.colorpicker) === 'undefined'){ return; }
			console.log('init_ColorPicker');
			
				$('.demo1').colorpicker();
				$('.demo2').colorpicker();

				$('#demo_forceformat').colorpicker({
					format: 'rgba',
					horizontal: true
				});

				$('#demo_forceformat3').colorpicker({
					format: 'rgba',
				});

				$('.demo-auto').colorpicker();
			
		}; 
	   
	   
		/* ION RANGE SLIDER */
			
		function init_IonRangeSlider() {
			
			if( typeof ($.fn.ionRangeSlider) === 'undefined'){ return; }
			console.log('init_IonRangeSlider');
			
			$("#range_27").ionRangeSlider({
			  type: "double",
			  min: 1000000,
			  max: 2000000,
			  grid: true,
			  force_edges: true
			});
			$("#range").ionRangeSlider({
			  hide_min_max: true,
			  keyboard: true,
			  min: 0,
			  max: 5000,
			  from: 1000,
			  to: 4000,
			  type: 'double',
			  step: 1,
			  prefix: "$",
			  grid: true
			});
			$("#range_25").ionRangeSlider({
			  type: "double",
			  min: 1000000,
			  max: 2000000,
			  grid: true
			});
			$("#range_26").ionRangeSlider({
			  type: "double",
			  min: 0,
			  max: 10000,
			  step: 500,
			  grid: true,
			  grid_snap: true
			});
			$("#range_31").ionRangeSlider({
			  type: "double",
			  min: 0,
			  max: 100,
			  from: 30,
			  to: 70,
			  from_fixed: true
			});
			$(".range_min_max").ionRangeSlider({
			  type: "double",
			  min: 0,
			  max: 100,
			  from: 30,
			  to: 70,
			  max_interval: 50
			});
			$(".range_time24").ionRangeSlider({
			  min: +moment().subtract(12, "hours").format("X"),
			  max: +moment().format("X"),
			  from: +moment().subtract(6, "hours").format("X"),
			  grid: true,
			  force_edges: true,
			  prettify: function(num) {
				var m = moment(num, "X");
				return m.format("Do MMMM, HH:mm");
			  }
			});
			
		};
	   
	   
	   /* DATERANGEPICKER */
	   
		function init_daterangepicker() {

			if( typeof ($.fn.daterangepicker) === 'undefined'){ return; }
			console.log('init_daterangepicker');
		
			var cb = function(start, end, label) {
			  console.log(start.toISOString(), end.toISOString(), label);
			  $('#reportrange span').html(start.format('MMMM D, YYYY') + ' - ' + end.format('MMMM D, YYYY'));
			};

			var optionSet1 = {
			  startDate: moment().subtract(29, 'days'),
			  endDate: moment(),
			  minDate: '01/01/2012',
			  maxDate: '12/31/2015',
			  dateLimit: {
				days: 60
			  },
			  showDropdowns: true,
			  showWeekNumbers: true,
			  timePicker: false,
			  timePickerIncrement: 1,
			  timePicker12Hour: true,
			  ranges: {
				'Today': [moment(), moment()],
				'Yesterday': [moment().subtract(1, 'days'), moment().subtract(1, 'days')],
				'Last 7 Days': [moment().subtract(6, 'days'), moment()],
				'Last 30 Days': [moment().subtract(29, 'days'), moment()],
				'This Month': [moment().startOf('month'), moment().endOf('month')],
				'Last Month': [moment().subtract(1, 'month').startOf('month'), moment().subtract(1, 'month').endOf('month')]
			  },
			  opens: 'left',
			  buttonClasses: ['btn btn-default'],
			  applyClass: 'btn-small btn-primary',
			  cancelClass: 'btn-small',
			  format: 'MM/DD/YYYY',
			  separator: ' to ',
			  locale: {
				applyLabel: 'Submit',
				cancelLabel: 'Clear',
				fromLabel: 'From',
				toLabel: 'To',
				customRangeLabel: 'Custom',
				daysOfWeek: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
				monthNames: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
				firstDay: 1
			  }
			};
			
			$('#reportrange span').html(moment().subtract(29, 'days').format('MMMM D, YYYY') + ' - ' + moment().format('MMMM D, YYYY'));
			$('#reportrange').daterangepicker(optionSet1, cb);
			$('#reportrange').on('show.daterangepicker', function() {
			  console.log("show event fired");
			});
			$('#reportrange').on('hide.daterangepicker', function() {
			  console.log("hide event fired");
			});
			$('#reportrange').on('apply.daterangepicker', function(ev, picker) {
			  console.log("apply event fired, start/end dates are " + picker.startDate.format('MMMM D, YYYY') + " to " + picker.endDate.format('MMMM D, YYYY'));
			});
			$('#reportrange').on('cancel.daterangepicker', function(ev, picker) {
			  console.log("cancel event fired");
			});
			$('#options1').click(function() {
			  $('#reportrange').data('daterangepicker').setOptions(optionSet1, cb);
			});
			$('#options2').click(function() {
			  $('#reportrange').data('daterangepicker').setOptions(optionSet2, cb);
			});
			$('#destroy').click(function() {
			  $('#reportrange').data('daterangepicker').remove();
			});
   
		}
   	   
	   function init_daterangepicker_right() {
	      
				if( typeof ($.fn.daterangepicker) === 'undefined'){ return; }
				console.log('init_daterangepicker_right');
		  
				var cb = function(start, end, label) {
				  console.log(start.toISOString(), end.toISOString(), label);
				  $('#reportrange_right span').html(start.format('MMMM D, YYYY') + ' - ' + end.format('MMMM D, YYYY'));
				};

				var optionSet1 = {
				  startDate: moment().subtract(29, 'days'),
				  endDate: moment(),
				  minDate: '01/01/2012',
				  maxDate: '12/31/2020',
				  dateLimit: {
					days: 60
				  },
				  showDropdowns: true,
				  showWeekNumbers: true,
				  timePicker: false,
				  timePickerIncrement: 1,
				  timePicker12Hour: true,
				  ranges: {
					'Today': [moment(), moment()],
					'Yesterday': [moment().subtract(1, 'days'), moment().subtract(1, 'days')],
					'Last 7 Days': [moment().subtract(6, 'days'), moment()],
					'Last 30 Days': [moment().subtract(29, 'days'), moment()],
					'This Month': [moment().startOf('month'), moment().endOf('month')],
					'Last Month': [moment().subtract(1, 'month').startOf('month'), moment().subtract(1, 'month').endOf('month')]
				  },
				  opens: 'right',
				  buttonClasses: ['btn btn-default'],
				  applyClass: 'btn-small btn-primary',
				  cancelClass: 'btn-small',
				  format: 'MM/DD/YYYY',
				  separator: ' to ',
				  locale: {
					applyLabel: 'Submit',
					cancelLabel: 'Clear',
					fromLabel: 'From',
					toLabel: 'To',
					customRangeLabel: 'Custom',
					daysOfWeek: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
					monthNames: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
					firstDay: 1
				  }
				};

				$('#reportrange_right span').html(moment().subtract(29, 'days').format('MMMM D, YYYY') + ' - ' + moment().format('MMMM D, YYYY'));

				$('#reportrange_right').daterangepicker(optionSet1, cb);

				$('#reportrange_right').on('show.daterangepicker', function() {
				  console.log("show event fired");
				});
				$('#reportrange_right').on('hide.daterangepicker', function() {
				  console.log("hide event fired");
				});
				$('#reportrange_right').on('apply.daterangepicker', function(ev, picker) {
				  console.log("apply event fired, start/end dates are " + picker.startDate.format('MMMM D, YYYY') + " to " + picker.endDate.format('MMMM D, YYYY'));
				});
				$('#reportrange_right').on('cancel.daterangepicker', function(ev, picker) {
				  console.log("cancel event fired");
				});

				$('#options1').click(function() {
				  $('#reportrange_right').data('daterangepicker').setOptions(optionSet1, cb);
				});

				$('#options2').click(function() {
				  $('#reportrange_right').data('daterangepicker').setOptions(optionSet2, cb);
				});

				$('#destroy').click(function() {
				  $('#reportrange_right').data('daterangepicker').remove();
				});

	   }
	   
	    function init_daterangepicker_single_call() {
	      
			if( typeof ($.fn.daterangepicker) === 'undefined'){ return; }
			console.log('init_daterangepicker_single_call');
		   
			$('#single_cal1').daterangepicker({
			  singleDatePicker: true,
			  singleClasses: "picker_1"
			}, function(start, end, label) {
			  console.log(start.toISOString(), end.toISOString(), label);
			});
			$('#single_cal2').daterangepicker({
			  singleDatePicker: true,
			  singleClasses: "picker_2"
			}, function(start, end, label) {
			  console.log(start.toISOString(), end.toISOString(), label);
			});
			$('#single_cal3').daterangepicker({
			  singleDatePicker: true,
			  singleClasses: "picker_3"
			}, function(start, end, label) {
			  console.log(start.toISOString(), end.toISOString(), label);
			});
			$('#single_cal4').daterangepicker({
			  singleDatePicker: true,
			  singleClasses: "picker_4"
			}, function(start, end, label) {
			  console.log(start.toISOString(), end.toISOString(), label);
			});
  
  
		}
		
		 
		function init_daterangepicker_reservation() {
	      
			if( typeof ($.fn.daterangepicker) === 'undefined'){ return; }
			console.log('init_daterangepicker_reservation');
		 
			$('#reservation').daterangepicker(null, function(start, end, label) {
			  console.log(start.toISOString(), end.toISOString(), label);
			});

			$('#reservation-time').daterangepicker({
			  timePicker: true,
			  timePickerIncrement: 30,
			  locale: {
				format: 'MM/DD/YYYY h:mm A'
			  }
			});
	
		}
	   
	   /* SMART WIZARD */
		
		function init_SmartWizard() {
			
			if( typeof ($.fn.smartWizard) === 'undefined'){ return; }
			console.log('init_SmartWizard');
			
			$('#wizard').smartWizard();

			$('#wizard_verticle').smartWizard({
			  transitionEffect: 'slide'
			});

			$('.buttonNext').addClass('btn btn-success');
			$('.buttonPrevious').addClass('btn btn-primary');
			$('.buttonFinish').addClass('btn btn-default');
			
		};
	   
	   
	  /* VALIDATOR */

	  function init_validator () {
		 
		if( typeof (validator) === 'undefined'){ return; }
		console.log('init_validator'); 
	  
	  // initialize the validator function
      validator.message.date = 'not a real date';

      // validate a field on "blur" event, a 'select' on 'change' event & a '.reuired' classed multifield on 'keyup':
      $('form')
        .on('blur', 'input[required], input.optional, select.required', validator.checkField)
        .on('change', 'select.required', validator.checkField)
        .on('keypress', 'input[required][pattern]', validator.keypress);

      $('.multi.required').on('keyup blur', 'input', function() {
        validator.checkField.apply($(this).siblings().last()[0]);
      });

      $('form').submit(function(e) {
        e.preventDefault();
        var submit = true;

        // evaluate the form using generic validaing
        if (!validator.checkAll($(this))) {
          submit = false;
        }

        if (submit)
          this.submit();

        return false;
		});
	  
	  };
	   
	  	/* PNotify */
			
		function init_PNotify() {
			
			if( typeof (PNotify) === 'undefined'){ return; }
			console.log('init_PNotify');
		}; 
	   
	   
	   /* CUSTOM NOTIFICATION */
			
		function init_CustomNotification() {
			
			console.log('run_customtabs');
			
			if( typeof (CustomTabs) === 'undefined'){ return; }
			console.log('init_CustomTabs');
			
			var cnt = 10;

			TabbedNotification = function(options) {
			  var message = "<div id='ntf" + cnt + "' class='text alert-" + options.type + "' style='display:none'><h2><i class='fa fa-bell'></i> " + options.title +
				"</h2><div class='close'><a href='javascript:;' class='notification_close'><i class='fa fa-close'></i></a></div><p>" + options.text + "</p></div>";

			  if (!document.getElementById('custom_notifications')) {
				alert('doesnt exists');
			  } else {
				$('#custom_notifications ul.notifications').append("<li><a id='ntlink" + cnt + "' class='alert-" + options.type + "' href='#ntf" + cnt + "'><i class='fa fa-bell animated shake'></i></a></li>");
				$('#custom_notifications #notif-group').append(message);
				cnt++;
				CustomTabs(options);
			  }
			};

			CustomTabs = function(options) {
			  $('.tabbed_notifications > div').hide();
			  $('.tabbed_notifications > div:first-of-type').show();
			  $('#custom_notifications').removeClass('dsp_none');
			  $('.notifications a').click(function(e) {
				e.preventDefault();
				var $this = $(this),
				  tabbed_notifications = '#' + $this.parents('.notifications').data('tabbed_notifications'),
				  others = $this.closest('li').siblings().children('a'),
				  target = $this.attr('href');
				others.removeClass('active');
				$this.addClass('active');
				$(tabbed_notifications).children('div').hide();
				$(target).show();
			  });
			};
			CustomTabs();
			var tabid = idname = '';
			$(document).on('click', '.notification_close', function(e) {
			  idname = $(this).parent().parent().attr("id");
			  tabid = idname.substr(-2);
			  $('#ntf' + tabid).remove();
			  $('#ntlink' + tabid).parent().remove();
			  $('.notifications a').first().addClass('active');
			  $('#notif-group div').first().css('display', 'block');
			});
			
		};
		
			/* EASYPIECHART */
			function init_EasyPieChart() {
				if( typeof ($.fn.easyPieChart) === 'undefined'){ return; }
				console.log('init_EasyPieChart');
				$('.chart').easyPieChart({
				  easing: 'easeOutElastic',
				  delay: 3000,
				  barColor: '#26B99A',
				  trackColor: '#fff',
				  scaleColor: false,
				  lineWidth: 20,
				  trackWidth: 16,
				  lineCap: 'butt',
				  onStep: function(from, to, percent) {
					$(this.el).find('.percent').text(Math.round(percent));
				  }
				});
				var chart = window.chart = $('.chart').data('easyPieChart');
				$('.js_update').on('click', function() {
				  chart.update(Math.random() * 200 - 100);
				});

				//hover and retain popover when on popover content
				var originalLeave = $.fn.popover.Constructor.prototype.leave;
				$.fn.popover.Constructor.prototype.leave = function(obj) {
				  var self = obj instanceof this.constructor ?
					obj : $(obj.currentTarget)[this.type](this.getDelegateOptions()).data('bs.' + this.type);
				  var container, timeout;

				  originalLeave.call(this, obj);

				  if (obj.currentTarget) {
					container = $(obj.currentTarget).siblings('.popover');
					timeout = self.timeout;
					container.one('mouseenter', function() {
					  //We entered the actual popover – call off the dogs
					  clearTimeout(timeout);
					  //Let's monitor popover content instead
					  container.one('mouseleave', function() {
						$.fn.popover.Constructor.prototype.leave.call(self, self);
					  });
					});
				  }
				};

				$('body').popover({
				  selector: '[data-popover]',
				  trigger: 'click hover',
				  delay: {
					show: 50,
					hide: 400
				  }
				});
				
			};
	   
		
		function init_charts() {
				//console.log('run_charts  typeof [' + typeof (Chart) + ']');
				if( typeof (Chart) === 'undefined'){ return; }
				//console.log('init_charts');
				Chart.defaults.global.legend = {
					enabled: false
				};
			if ($('#canvas_line').length ){
				var canvas_line_00 = new Chart(document.getElementById("canvas_line"), {
				  type: 'line',
				  data: {
					labels: ["January", "February", "March", "April", "May", "June", "July"],
					datasets: [{
					  label: "My First dataset",
					  backgroundColor: "rgba(38, 185, 154, 0.31)",
					  borderColor: "rgba(38, 185, 154, 0.7)",
					  pointBorderColor: "rgba(38, 185, 154, 0.7)",
					  pointBackgroundColor: "rgba(38, 185, 154, 0.7)",
					  pointHoverBackgroundColor: "#fff",
					  pointHoverBorderColor: "rgba(220,220,220,1)",
					  pointBorderWidth: 1,
					  data: [31, 74, 6, 39, 20, 85, 7]
					}, {
					  label: "My Second dataset",
					  backgroundColor: "rgba(3, 88, 106, 0.3)",
					  borderColor: "rgba(3, 88, 106, 0.70)",
					  pointBorderColor: "rgba(3, 88, 106, 0.70)",
					  pointBackgroundColor: "rgba(3, 88, 106, 0.70)",
					  pointHoverBackgroundColor: "#fff",
					  pointHoverBorderColor: "rgba(151,187,205,1)",
					  pointBorderWidth: 1,
					  data: [82, 23, 66, 9, 99, 4, 2]
					}]
				  },
				});
				
			}

			
			if ($('#canvas_line1').length ){
			
				var canvas_line_01 = new Chart(document.getElementById("canvas_line1"), {
				  type: 'line',
				  data: {
					labels: ["January", "February", "March", "April", "May", "June", "July"],
					datasets: [{
					  label: "My First dataset",
					  backgroundColor: "rgba(38, 185, 154, 0.31)",
					  borderColor: "rgba(38, 185, 154, 0.7)",
					  pointBorderColor: "rgba(38, 185, 154, 0.7)",
					  pointBackgroundColor: "rgba(38, 185, 154, 0.7)",
					  pointHoverBackgroundColor: "#fff",
					  pointHoverBorderColor: "rgba(220,220,220,1)",
					  pointBorderWidth: 1,
					  data: [31, 74, 6, 39, 20, 85, 7]
					}, {
					  label: "My Second dataset",
					  backgroundColor: "rgba(3, 88, 106, 0.3)",
					  borderColor: "rgba(3, 88, 106, 0.70)",
					  pointBorderColor: "rgba(3, 88, 106, 0.70)",
					  pointBackgroundColor: "rgba(3, 88, 106, 0.70)",
					  pointHoverBackgroundColor: "#fff",
					  pointHoverBorderColor: "rgba(151,187,205,1)",
					  pointBorderWidth: 1,
					  data: [82, 23, 66, 9, 99, 4, 2]
					}]
				  },
				});
			
			}
				
				
			if ($('#canvas_line2').length ){		
			
				var canvas_line_02 = new Chart(document.getElementById("canvas_line2"), {
				  type: 'line',
				  data: {
					labels: ["January", "February", "March", "April", "May", "June", "July"],
					datasets: [{
					  label: "My First dataset",
					  backgroundColor: "rgba(38, 185, 154, 0.31)",
					  borderColor: "rgba(38, 185, 154, 0.7)",
					  pointBorderColor: "rgba(38, 185, 154, 0.7)",
					  pointBackgroundColor: "rgba(38, 185, 154, 0.7)",
					  pointHoverBackgroundColor: "#fff",
					  pointHoverBorderColor: "rgba(220,220,220,1)",
					  pointBorderWidth: 1,
					  data: [31, 74, 6, 39, 20, 85, 7]
					}, {
					  label: "My Second dataset",
					  backgroundColor: "rgba(3, 88, 106, 0.3)",
					  borderColor: "rgba(3, 88, 106, 0.70)",
					  pointBorderColor: "rgba(3, 88, 106, 0.70)",
					  pointBackgroundColor: "rgba(3, 88, 106, 0.70)",
					  pointHoverBackgroundColor: "#fff",
					  pointHoverBorderColor: "rgba(151,187,205,1)",
					  pointBorderWidth: 1,
					  data: [82, 23, 66, 9, 99, 4, 2]
					}]
				  },
				});

			}
			
					

			  // Line chart
			 
			// if ($('#lineChart').length ){	
			
			//   var ctx = document.getElementById("lineChart");
			//   var lineChart = new Chart(ctx, {
			// 	type: 'line',
			// 	data: {
			// 	  labels: ["January", "February", "March", "April", "May", "June", "July"],
			// 	  datasets: [{
			// 		label: "My First dataset",
			// 		backgroundColor: "rgba(38, 185, 154, 0.31)",
			// 		borderColor: "rgba(38, 185, 154, 0.7)",
			// 		pointBorderColor: "rgba(38, 185, 154, 0.7)",
			// 		pointBackgroundColor: "rgba(38, 185, 154, 0.7)",
			// 		pointHoverBackgroundColor: "#fff",
			// 		pointHoverBorderColor: "rgba(220,220,220,1)",
			// 		pointBorderWidth: 1,
			// 		data: [31, 74, 6, 39, 20, 85, 7]
			// 	  }, {
			// 		label: "My Second dataset",
			// 		backgroundColor: "rgba(3, 88, 106, 0.3)",
			// 		borderColor: "rgba(3, 88, 106, 0.70)",
			// 		pointBorderColor: "rgba(3, 88, 106, 0.70)",
			// 		pointBackgroundColor: "rgba(3, 88, 106, 0.70)",
			// 		pointHoverBackgroundColor: "#fff",
			// 		pointHoverBorderColor: "rgba(151,187,205,1)",
			// 		pointBorderWidth: 1,
			// 		data: [82, 23, 66, 9, 99, 4, 2]
			// 	  }]
			// 	},
			//   });
			
			// }
				
			  // Bar chart
			  
			if ($('#stackedChart').length ){ 
						var barOptions_stacked = {
							tooltips: {
									enabled: false
							},
							hover :{
									animationDuration:0
							},
							scales: {
									xAxes: [
										 {
											ticks: {
													beginAtZero:true,
													fontFamily: "'Open Sans Bold', sans-serif",
													fontSize:11
											},
											scaleLabel:{
													display:false
											},
											gridLines: {display:false
											}, 
											stacked: true
									}],
									yAxes: [{
											gridLines: {
													display:false,
													color: "#fff",
													zeroLineColor: "#fff",
													zeroLineWidth: 0
											},
											ticks: {
													fontFamily: "'Open Sans Bold', sans-serif",
													fontSize:11
											},
											stacked: true
									}]
							},
							legend:{
									display:false
							},
							animation: {
									onComplete: function () {
											// var chartInstance = this.chart;
											// var ctx = chartInstance.ctx;
											// ctx.textAlign = "left";
											// ctx.font = "9px Open Sans";
											// ctx.fillStyle = "#fff";					
											// Chart.helpers.each(this.data.datasets.forEach(function (dataset, i) {
											// 		var meta = chartInstance.controller.getDatasetMeta(i);
											// 		Chart.helpers.each(meta.data.forEach(function (bar, index) {
											// 				data = dataset.data[index];
											// 				if(i==0){
											// 						ctx.fillText(data, 50, bar._model.y+4);
											// 				} else {
											// 						ctx.fillText(data, bar._model.x-25, bar._model.y+4);
											// 				}
											// 		}),this)
											// }),this);
									}
							},
							// pointLabelFontFamily : "Quadon Extra Bold",
							// scaleFontFamily : "Quadon Extra Bold",
					};
					
					var ctx = document.getElementById("stackedChart");
					var myChart = new Chart(ctx, {
							type: 'horizontalBar',
							data: {
									labels: [""],
									datasets: [{
										  //multiple bars data: [727, 589, 537, 839, ...],
											data: [727], 
											backgroundColor: "rgba(63,103,126,1)",
											hoverBackgroundColor: "rgba(50,90,100,1)"
									},{
											data: [1238],
											backgroundColor: "rgba(163,103,126,1)",
											hoverBackgroundColor: "rgba(140,85,100,1)"
									},{
										data: [988],
										backgroundColor: "rgba(103,83,126,1)",
										hoverBackgroundColor: "rgba(140,85,100,1)"
									},{
										data: [588],
										backgroundColor: "rgba(33,83,12,1)",
										hoverBackgroundColor: "rgba(140,85,100,1)"
									},{
											data: [1838],
											backgroundColor: "rgba(63,203,226,1)",
											hoverBackgroundColor: "rgba(46,185,235,1)"
									}]
							},
						options: barOptions_stacked,
					})
	    } 	
		}

		/* COMPOSE */
		function init_compose() {
			if( typeof ($.fn.slideToggle) === 'undefined'){ return; }
			console.log('init_compose');
			$('#compose, .compose-close').click(function(){
				$('.compose').slideToggle();
			})
		};
	   
	   	/* CALENDAR */
		  function  init_calendar() {
					
				if( typeof ($.fn.fullCalendar) === 'undefined'){ return; }
				console.log('init_calendar');
					
				var date = new Date(),
					d = date.getDate(),
					m = date.getMonth(),
					y = date.getFullYear(),
					started,
					categoryClass;

				var calendar = $('#calendar').fullCalendar({
				  header: {
					left: 'prev,next today',
					center: 'title',
					right: 'month,agendaWeek,agendaDay,listMonth'
				  },
				  selectable: true,
				  selectHelper: true,
				  select: function(start, end, allDay) {
					$('#fc_create').click();

					started = start;
					ended = end;

					$(".antosubmit").on("click", function() {
					  var title = $("#title").val();
					  if (end) {
						ended = end;
					  }

					  categoryClass = $("#event_type").val();

					  if (title) {
						calendar.fullCalendar('renderEvent', {
							title: title,
							start: started,
							end: end,
							allDay: allDay
						  },
						  true // make the event "stick"
						);
					  }

					  $('#title').val('');

					  calendar.fullCalendar('unselect');

					  $('.antoclose').click();

					  return false;
					});
				  },
				  eventClick: function(calEvent, jsEvent, view) {
					$('#fc_edit').click();
					$('#title2').val(calEvent.title);

					categoryClass = $("#event_type").val();

					$(".antosubmit2").on("click", function() {
					  calEvent.title = $("#title2").val();

					  calendar.fullCalendar('updateEvent', calEvent);
					  $('.antoclose2').click();
					});

					calendar.fullCalendar('unselect');
				  },
				  editable: true,
				  events: [{
					title: 'All Day Event',
					start: new Date(y, m, 1)
				  }, {
					title: 'Long Event',
					start: new Date(y, m, d - 5),
					end: new Date(y, m, d - 2)
				  }, {
					title: 'Meeting',
					start: new Date(y, m, d, 10, 30),
					allDay: false
				  }, {
					title: 'Lunch',
					start: new Date(y, m, d + 14, 12, 0),
					end: new Date(y, m, d, 14, 0),
					allDay: false
				  }, {
					title: 'Birthday Party',
					start: new Date(y, m, d + 1, 19, 0),
					end: new Date(y, m, d + 1, 22, 30),
					allDay: false
				  }, {
					title: 'Click for Google',
					start: new Date(y, m, 28),
					end: new Date(y, m, 29),
					url: 'http://google.com/'
				  }]
				});
			};

			// http://www.chartjs.org/docs/latest/charts/doughnut.html

//init --------------------------------------------------------------------------------------

var hzdim = 0;
var beginHour = '2:00';
var unit = 110100002;
var param = 'CN1';
var lines = {110100001: 'B84',110100002: 'B12',110100003: 'B83',110100004: 'B13'};

function timerGet() { 
	var id = tools.getUrl(); 
	//console.log(id);
	tools.displayTime();
	if (typeof(id)!='undefined' && id!==null) unit = id;
	core.getfromAPI(unit, param, 4320); 
	tools.cnt++ 
} 

var tools = {
	cnt: 0,
	start: true,
	weekArr: ['Dom','Lun','Mar','Mie','Jue','Vie','Sab'], 
  microStopThr: 2, //2 mins default
	thersholdtoBin: 1,
	avgCheckSecs: 60, // for getting the speed average per minutes or less that minute (not recommended) 
	intervalSecs: 30,	// related for the keebus and data time records 30 default
	getUrl: function getUrl(){
		var url_string = window.location.href;
		var url = new URL(url_string);
		var c = url.searchParams.get("id");
		return c;
	},
	horizontalBarLines: function horizontalBarLines(arr){
		var dimtoPixel = Math.round( hzdim/1440 * 100 ) / 100;
		var progressBar = hzdim - 30;
		if (dimtoPixel>1) { dimtoPixel = 1; progressBar = 1440 } 
		//console.log('dimtoPixel',dimtoPixel);
		console.log('hzdim',hzdim);
		$('#oeebars,.timebar').css('width',progressBar+'px');
		var bt = '';
		var cnt = 0;
		var color = ['idle','work','mcstop','failure','cleanning'];
		arr.map(function(bar){
			 // bar = (bar==0) ? 'idle' : 'work';
			  bt += '<div id="'+ cnt +'" class="progress-bar '+ color[bar] +'" style="width:'+ dimtoPixel +'px;"></div>';
				cnt++;
		})
	   //$('#oeebars').html(bt).animate({width: "100%"}, 1200);
		 $('#oeebars').html(bt);
  },
	horizontalBlocks: function horizontalBlocks(arr, placeholder){
		var bt = '';
		arr.map(function(bar){
				bar[0] = 1440 * (bar[0]/100);
				bt += '<div class="progress-bar bg-'+ bar[1] +'" style="width: '+ bar[0] +'px;"></div>';
		});
		$(placeholder).html(bt);
		//$(placeholder).html(bt).animate({width: "100%"}, 1200);  
	},
	horizontalbiBlock: function horizontalbiBlock(arr, placeholder){
		var anim = false;	
		if (!anim) {
			var bt = '<div class="progress-bar bg-'+ arr[1] +'" style="width: '+arr[0]+'%"></div>'; // here the value to remove animation
			$(placeholder).html(bt);
		}else{
			var bt = '<div class="progress-bar bg-'+ arr[1] +'" style="width: 0"></div>'; 
			$(placeholder).html(bt);
			$('.bg-'+ arr[1]).animate({width: arr[0] + "%"}, 1000);
		}
	},
	arrToVector: function arrToVector(arr,index){
		var vector = [];
		arr.map(function(vec)	{vector.push(vec[1])});
		return vector;
	},
	getMaxOfArray: function getMaxOfArray(numArray) {
		return Math.max.apply(null, numArray);
	},
	getAvgOfArray: function getAvgOfArray(numArray,index) {
		var sum = 0;
		if (typeof(index)=='undefined' || isNaN(index)) index = 1;
		for( var i = 0; i < numArray.length; i++) sum += numArray[i][index];
		if (numArray.length>0) return Math.round(sum/numArray.length*100)/100; else return 0;
	},
	objectIdFromEpoch: function objectIdFromEpoch(timestamp) {  
		if (timestamp>1e12) timestamp /= 1000;
		return parseInt(timestamp).toString(16) + "0000000000000000";
	},
	getUnixTimeObjectId: function getUnixTimeObjectId(_id) {
		tm = _id.toString().substring(0,8);
		return parseInt(tm,16);
	},
	itemsthisValue: function itemsthisValue(arr,value) { 
		var n=0;
		arr.map(function(item){ 
				if (item==value) n++;	
		})
		return {items: n, total: arr.length, perc:  Math.round( n/arr.length * 100 ) / 100  }
	},
	grahphSmoother: function grahphSmoother(arr,thr){
		var thr = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : 5; //ES5 
		if (thr<2) return arr;
		var smoothed = [];
		var sum = 0; 
		var ctrl = 0;
		arr.map(function (item) {
				if (ctrl<(thr-1)) { sum += item[1]; ctrl++ } else { smoothed.push([item[0],sum/thr]); sum = 0; ctrl = 0 }
			  // console.log(item[ind]);
		})
		//console.log(smoothed.length);
		return smoothed;
	},
	timetoZeroSecs: function timetoZeroSecs(time){
		var tfsec = tools.timeConverter(time,true);
		return Date.parse(tfsec.date+'-'+tfsec.month+'-'+tfsec.year+' '+tfsec.hour+':'+tfsec.min)*1;
	},
	epochAthisHMtime: function epochAthisHMtime(hm, daydiff){ // '10:00' 
  		var hm = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : "00:00";
		  var daydiff = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : 0;
			var now = new Date();		
			var h = hm.split(':');
			if (typeof(h[0])==undefined || isNaN(h[0])) h[0] = '00';
			var tsmd = Date.parse(now.getFullYear()+"-"+(now.getMonth()+1)+"-"+now.getDate()+ " " +h[0]+":"+ h[1])/1;
			if (parseInt(now.getHours()) < h[0] && daydiff==0) daydiff = -1;
			tsmd = tsmd + 86400000 * daydiff;
			//console.log(tsmd,(now-tsmd)/1000 / 3600);
			return tsmd;
		},
		timeConverter: function timeConverter(UNIX_timestamp, returnObj){
			if (typeof(returnObj)=='undefined') returnObj = false;
			var a = (UNIX_timestamp>1e12) ? new Date(UNIX_timestamp) : new Date(UNIX_timestamp * 1000);
			var months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
			var year = a.getFullYear();
			var month = months[a.getMonth()];
			var date = a.getDate();
			var hour = a.getHours();
			var min = (a.getMinutes()<10) ? "0" + a.getMinutes() : a.getMinutes();
			var sec = (a.getSeconds()<10) ? "0" + a.getSeconds() : a.getSeconds();
			if (!returnObj) return date + ' ' + month + ' ' + year + ' ' + hour + ':' + min + ':' + sec; else return {date:date,month:month,year:year,hour:hour,min:min,sec:sec}; 
		},
		mmsecsToTime:  function mmsecsToTime(ms){
			var x = (ms>1e12) ?  ms / 1000 : ms;
			seconds = Math.round(x % 60);
			x /= 60;
			minutes = Math.round(x % 60);
			x /= 60;
			hours = Math.round(x % 24);
			x /= 24;
			days = Math.round(x);
			return {"Days" : days, "Hours" : hours, "Minutes" : minutes, "Seconds" : seconds};
		},
		minsToTime:  function minsToTime(x){
			var days = parseInt(x/1440);
			var hours = parseInt((x - days*1440)/60);
		  var minutes = parseInt(x - days*1440 - hours*60);
			return {"Days" : days, "Hours" : hours, "Minutes" : minutes };
		},
		checkTime: function checkTime(i) {
			return (i < 10) ? "0" + i : i;
	  },
		displayTime: function displayTime() {
			var now = new Date(),
					h = this.checkTime(now.getHours()),
					m = this.checkTime(now.getMinutes());
					$("#timenow").text(h + ":" + m);
		},	
		normalizeData: function normalizeData(data,start,end,intervalSeconds){
			//console.log('normalizeData data ---> ',data);
			if (typeof(start)=='undefined' || isNaN(start)) var start = this.epochAthisHMtime(beginHour);
			if (typeof(end)=='undefined' || isNaN(end)) var end = Math.floor(Date.now());
		//	console.log('normalizeData start end ',tools.timeConverter(start) + ' : '+ tools.timeConverter(end));
			var intervalmilliSecs = (typeof(intervalSeconds)=='undefined') ? this.intervalSecs*1000 : intervalSeconds*1000;
			var res = [];
			var nr = 0;
			// console.log('length',data.length);
			// end = start + (10*intervalmilliSecs);     //debug
			var _unica = [];
			for(var a=0;a<data.length-1;a++){	
				if ((data[a][0]-data[a+1][0])>=intervalmilliSecs) _unica.push(data[a]); //_unica.push([data[a][0],data[a][1]]);
			}
			//console.log('_unica',_unica);
		  //console.log('data',data);
		  //console.log('start 1',start);
			//console.log('start 5',this.timetoZeroSecs(start));

			for(var n=this.timetoZeroSecs(start) + intervalmilliSecs;n<end;n+=intervalmilliSecs){
					//console.log(tools.timeConverter(n)+' : '+tools.timeConverter(data[nr][0])+' '+n+' | '+data[nr][0]+' - '+(data[nr][0] - n)+'  '+data[nr][1]+' - '+(data[nr+1][0] - data[nr][0]));
					if ((data[nr][0] - n) < intervalmilliSecs * 1.2) nr++; 
					res.push([n,data[nr][1]]);
					if (data.length - nr < 2) break;
			}
			data = _unica = null;
			return res;
		},
		coreDataProcess: function coreDataProcess(dset, normalize) {
			var normalize = (typeof(normalize)=='undefined') ? true : normalize; 
			var res = {};
			var work = [];
			var workbinary = []; 
			var ct = 0; 
			var diff = 0; 
			var yBin = 0; 
			var stepControl = this.avgCheckSecs / this.intervalSecs; 
			//console.log('dset',dset);
			//normalize data to fill gaps
			if (normalize) dset = this.normalizeData(dset);
			//main checker
			console.log('-> start ',this.timeConverter(dset[0][0]));
			console.log('-> end ',this.timeConverter(dset[dset.length-1][0]));
			for(var n=1;n<dset.length;n++){	
					diff = diff + (dset[n][1] - dset[n-1][1]);
					if (diff>200) diff = 100; // warning temp 
					// console.log(n + ' : ' + dset[n][0] + ' - ' + (dset[n][0] - dset[n-1][0]) + ' => '+ dset[n][1] + '  ' +dset[n-1][1] + '  -> ' +(dset[n][1] - dset[n-1][1]));
					ct++;
					if (ct>(stepControl-1)) { 
						work.push([dset[n-1][0],60 * diff / this.avgCheckSecs]);
						ct = 0;
						diff = 0;
					}
			} 
			var avg = tools.getAvgOfArray(work,1);
			console.log('avg',avg);
			var arrlines = [];
			var idleTime = [[0,0]]; 
			var onWorkonly = [];
			var cntIdle = 0;
			var started = false;
			var refstart = 0;
			var nmcrStops = 0;
			var rangemcstops = this.microStopThr;
			var yBinforced = null;
			var flag = null;
		
			for(var n=0;n<work.length;n++){	//work.length-1
				yBin = Math.round(Math.round(work[n][1] / (avg*this.thersholdtoBin) ));
				if (yBin > 1) yBin = 1;  
				 //console.log('n:' +n + ' ybin:' + yBin + ' st:' + started);
				if (yBin==0) {
						if (!started) {
							if ((idleTime[cntIdle][1]) > (this.microStopThr * 60000)) { 
									cntIdle++; 
									idleTime[cntIdle]=[[null,null]];
									yBinforced = null;
									rangemcstops = this.microStopThr;
							} else {
									if (cntIdle!=flag) {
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
				}	else {
						started = false;
					//	console.log(work[n][0],work[n][1]);
						onWorkonly.push([work[n][0],work[n][1]]);
				}
				if (yBinforced!==null && rangemcstops>0 && cntIdle!=0) {
						yBinforced = 2;  // using this pattern this has the color control 
						rangemcstops--;
				}else{
						yBinforced = yBin;
				}	
				//console.log('::: ' +work[n][0], idleTime[cntIdle][1]);
				//workbinary.push([work[n][0], yBin]);
				arrlines.push(yBinforced);
			} 
			console.log('arrlines.length',arrlines.length);
			idleTime = idleTime.filter(Boolean); //remove empty items

			res.arrlines = arrlines;
			res.work = work;
			res.idleTime = idleTime; //for use with the order information
			res.tm_microStops = nmcrStops * this.microStopThr;
			res.onWorkonly = onWorkonly;
			res.avgSpeed = this.getAvgOfArray(onWorkonly,1);
			res.avgSpeedAbs = avg;
			work = arrlines = idleTime = vector = null;
			return res;
		},
		basicGraph: function basicGraph(placeholder,data,label,color){
			var settings = {
				xaxis: {
					color: '#324b62',
					mode: 'time',
					timezone: "browser"
				},
				legend:false,
					series: {
						curvedLines: {
							apply: true,
							active: true,
							monotonicFit: true
										},
										shadowSize: 0
					},  
				colors: [color],
					grid: {
						//backgroundColor: { colors: ["#171717", "#4F4F4F"] },
						borderWidth: {
							top: 0,
							right: 0,
							bottom: 1,
							left: 1
						}, 
						borderColor: {
							bottom: "#7F8790",
							left: "#7F8790"
						}
					}
				};
				if ($(placeholder).length){
					$.plot($(placeholder), [{
						label: label,
						data: data,
						lines: {
							fillColor: "rgba(150, 202, 89, 0.12)"
						}, 
						points: {
							fillColor: "#fff"
						}
					}], settings);
				};
	}
}

var core = {
	simulatePast: 0,  //0 realtime
	checkHistorics: false,
	counters: {},
	itemsToday: 0,
	dataOrder: {},
	ts: Math.floor(Date.now()),
	getInfoMainAPI: function getInfoMainAPI(unit,param,sap){
			_this = this;
			//console.log('sap',sap);
			if (sap===undefined || sap==null || sap==[] || typeof(sap)!='object') sap = [];
			//console.log(tools.epochAthisHMtime(beginHour,-2),tools.timeConverter(tools.epochAthisHMtime(beginHour,-2)));
			var b = (this.simulatePast>0) ? tools.objectIdFromEpoch( tools.epochAthisHMtime(beginHour,-this.simulatePast)) : tools.objectIdFromEpoch( tools.epochAthisHMtime(beginHour,0));
			//console.log('ts',this.ts);
			//console.log(tools.epochAthisHMtime(beginHour), tools.getUnixTimeObjectId(b));
			$.get("https://keebus.com/apigraph?idDevice="+unit+"&param="+ param +"&b="+ b, function (data) { 
					// data.dataset = simplify(data.dataset, 4, false);
				if (data.dataset[0]!==undefined && data.dataset.length>10) {
						var dset = data.dataset;		
						//console.log('dset 0',tools.timeConverter(dset[0][0])); 
						//console.log('dset final',tools.timeConverter(dset[dset.length-1][0]));
					//	tools.basicGraph('#chart_plot_03',dset,'A', '#ba4aff');
						var ob = tools.coreDataProcess(dset,true); // <------------- important -----------------------
						var oee = tools.itemsthisValue(ob.arrlines,1); // 1 -> working
						oee.microstops = ob.tm_microStops;
						oee.stops = oee.total - oee.items - ob.tm_microStops;
						oee.cleanning = 0; oee.failure = 0; 
					//	{items: 377, total: 868, perc: 0.43, microstops: 38, perc: 0.43 ,stops: 453 ,total: 868 }
						console.log('ob',ob);

						graphs.init_echarts(parseInt(ob.avgSpeedAbs));
				
						if (_this.dataOrder['num_items']!==undefined) {
							var minstogo = (_this.dataOrder.num_items - _this.dataOrder.RCN1)/ob.avgSpeedAbs;
							$('#timetogo').html(tools.minsToTime(minstogo).Days + 'd '+ tools.minsToTime(minstogo).Hours 
							+ 'h '+ tools.minsToTime(minstogo).Minutes + 'm ' + '<span class="medium glyphicon glyphicon-time" aria-hidden="true"></span>');
						}
						// console.log('sap',sap);			
						// console.log('arrlines',ob.arrlines);			
						for(var n=0;n<oee.total-1;n++){	
								//console.log(n+' : '+ ob.arrlines[n] +' -> '+ tools.timeConverter(sap[n][0],false) + ' -> ' + sap[n][1]);
								if (ob.arrlines[n]==0) { 
									if (typeof(sap[n])!='undefined' && sap[n][1]==3) { ob.arrlines[n] = 3; oee.failure++; }
									if (typeof(sap[n])!='undefined' && sap[n][1]==4) { ob.arrlines[n] = 4; oee.cleanning++; }
								} 
						}
						console.log('oee',oee);
						var wa = [oee.items/oee.total,oee.stops/oee.total,oee.microstops/oee.total,oee.failure/oee.total,oee.cleanning/oee.total];
 
						for(var w=0;w<wa.length;w++) {
							var value = parseInt(100*wa[w]);
							console.log(value);
							//if (w==3) value = 23;
							$('.widget_summary.w_'+w+' h1.workingpctext').text(value+'%');
							$('.widget_summary.w_'+w+' .progress-bar').css("width",value+'%');
						}
						tools.horizontalBarLines(ob.arrlines);
						$('#speed_2').animateNumber({ number: ob.avgSpeed });
						// tools.horizontalbiBlock([29,'orange'], '#oeebarperc');
						// basicGraph('#chart_speed',tools.grahphSmoother(ob.onWorkonly,3),'w', '#1ea6eb');
						// console.log('onWorkonly',tools.getAvgOfArray(ob.onWorkonly,1));
						console.log(ob.work[ob.work.length-1]);
						$('#speed_1').animateNumber({ number: ob.work[ob.work.length-1][1] });
						
						tools.basicGraph('#chart_speed',tools.grahphSmoother(ob.work,4),'w','cyan');// '#1ea6eb');
						//basicGraph('#chart_plot_05',workbinary,'w', '#EA112F'); 	
						//console.log('counter ------ > ',tools.cnt + ' - ' + tools.start);
						if (tools.cnt > 1440) { tools.cnt = 0; tools.start = true };
						graphs.drawDoughnut(oee.perc * 100,'canvasDoughnut_0','#txtdval_0');
						//	tools.drawDoughnut(81,'canvasDoughnut_1','#txtdval_1'); //temp

						//[20, 8, 32, 38, 28, 29, 32] //temp
						// var arrb = [20, 18, 32, 38, 28, 29, 32].reverse();
						// $('#labelbars').text('');
						// graphs.drawSparklines(arrb); 

				 }

				 if (_this.checkHistorics && tools.start) { _this.getHistoricDataset(unit,param); tools.start = false};
			})
	},
	getHistoricDataset: function getHistoricDataset(unit,param){
			var days = 7;
			//console.log('less than:',tools.timeConverter(tools.epochAthisHMtime("00:00")));
			var requests = [];
			var adpYesd = (this.simulatePast>0) ? -1*this.simulatePast : 0;  
			for(var d=0;d<days+1;d++){
					console.log('request ',tools.timeConverter(tools.epochAthisHMtime("00:00",-d+adpYesd)));
					requests.push($.get("https://keebus.com/apigraph?idDevice="+unit+"&param="+param+"&a="+tools.objectIdFromEpoch(tools.epochAthisHMtime("00:00",-d+adpYesd))+"&limit=1"));
					// === tools.objectIdFromEpoch(tools.epochAthisHMtime("00:00") - (d*86400000))
			}
			//https://keebus.com/delay?t=50
			var unitsDay = [];
			var speedDay = [];
			var histdays = '';
			
			$.when.apply($,requests).done(function(){
				//console.log(arguments)
				for(var n=0;n<arguments.length-1;n++){
					//	console.log('arguments',arguments[n][0]);
				//		console.log(tools.timeConverter(arguments[n][0][0]), arguments[n][0][1]);
						unitsDay[n] = arguments[n][0][1] - arguments[n+1][0][1];
						speedDay[n] = parseInt(unitsDay[n]/1440);
						//console.log(tools.timeConverter(arguments[arguments.length-2 - n][0][0]), arguments.length-2 - n);
						var hite = tools.timeConverter(arguments[arguments.length-2 - n][0][0],true).date;
						if (hite<10) histdays += '&nbsp;' + hite + "&nbsp;&nbsp;&nbsp;"; else histdays += hite + "&nbsp;&nbsp;&nbsp;";
				}
		//		histdays = histdays.reverse();
		//		console.log(histdays); 
				speedDay.reverse(); 
				var speedstr = '';
				for(var s=0;s<speedDay.length;s++) {
						if (speedDay[s]<10) speedstr += "&nbsp;" + speedDay[s] + "&nbsp;&nbsp;&nbsp;"; else speedstr += speedDay[s] + "&nbsp;&nbsp;&nbsp;"
				};

				this.itemsToday = core.counters['CN1'] - arguments[0][0][1];

				$('#labelspeed').html(speedstr);
				$('#labelbars').html(histdays);
				$('#todayunits').text(this.itemsToday);
				//console.log('counters',core.counters);
			
				//speedDay.push();
			
				//console.log('speedDay',speedDay);		
				//[0, 8, 32, 28, 29, 32]
				$('.loading').hide();	

				graphs.drawSparklines(speedDay);
				//console.log('core.dataOrder',core.dataOrder);
				console.log('time',core.ts - tools.epochAthisHMtime("00:00",adpYesd));
				var minstoday = (core.ts - tools.epochAthisHMtime("00:00",adpYesd)) / 60000;
				console.log('unitsDay',unitsDay);
				var speedToday = this.itemsToday / minstoday;
				console.log('speedToday',speedToday); 
				//speedToday = 100*speedDay/core.dataOrder['tops_2'];
				//var speedYesterday = 100*speedDay[0]/core.dataOrder['tops_2'];
				//moved
				//init_echarts(parseInt(speedToday));
			})
			
	},
	getDatasetShifts: function getDatasetShifts(unit,param){ 
			var shifts = [2,10,18];
			var hour = tools.timeConverter(this.ts,true).hour;
			var min = tools.timeConverter(this.ts,true).min;
			// console.table({hour:hour,min: min});
			//hour = 2;
			var g = 18; 
			var difh = 6 + hour;
			if (hour >= 2) {  
				for(var g=hour;g>-10;g--) {
					if (shifts.indexOf(g)!=-1) break;
				}; 
				difh = hour - g;
			}	
			console.table({hour:hour,g:g,difh:difh});
			// https://api.keebus.com/read/
			var a = tools.epochAthisHMtime(hour + ':' + min) + 6e4
			var b = tools.epochAthisHMtime(hour + ':00') - (3600000 * (16 + difh)); //- 28800000;
		
			//warning! checking for yesterday
			if (this.simulatePast > 0) { a -= 86400000*this.simulatePast; b -= 86400000*this.simulatePast};	
			 
			console.log(tools.timeConverter(a),tools.timeConverter(b));

			$.get("https://keebus.com/apigraph?idDevice=" + unit +"&param="+ param +"&a="+ tools.objectIdFromEpoch(a) +"&b="+tools.objectIdFromEpoch(b) +"&limit=5000", 
			function(data) {
				//console.log(data.dataset[0]);
				if (data.dataset[0]!==undefined) {
						data = data.dataset;
						// for(var n=0;n<data.length;n++) arr.push([Date.parse(data[n].idTime)*1, data[n].reads[0].v]); //make bidimensional array 
						data = tools.normalizeData(data,b,a);
						var timetArr = [];
						var cnt = 0;
						var shfArr = [[],[],[]];
						var hc1 = 10; var hc2 = 18; var orderShifts = [3,1,2];  //g:18  0->3 1->1 2->2   g:10  0->2 1->3 2->1  g:2  0->1 1->2 2->3  
						if (g==10) { hc1 = 2; hc2 = 10; orderShifts = [2,3,1] } else if (g==2) { hc1 = 18; hc2 = 2; orderShifts = [1,2,3] };
						for(var n=0;n<data.length;n++){	
								timetArr = tools.timeConverter(data[n][0],true);			
								if (timetArr.hour == hc1 && cnt==0) cnt++; 
								if (timetArr.hour == hc2 && cnt==1) cnt++;
								//shfArr[cnt].push([data[n][0],data[n][1]]);
								shfArr[cnt].push(data[n]); 
								//shfArr[cnt].push([tools.timeConverter(data[n][0],false),data[n][0],data[n][1]]); //TO DO: remove firts item (full date) 
						}
						var shifts = {arr: shfArr, order: orderShifts};
						shifts.start = shifts.arr[0][0];
						shifts.end = shifts.arr[2][shifts.arr[2].length-1];
						shifts.items = [];
						shifts.speed = [];
						console.log('shifts.start ',tools.timeConverter(shifts.start[0]));
						console.log('shifts.end ',tools.timeConverter(shifts.end[0]));
						// console.log(tools.timeConverter(shifts.arr[0][0][0]),shifts.arr[0][0][1]);
						// console.log(tools.timeConverter(shifts.arr[1][0][0]),shifts.arr[1][0][1]);
						// console.log(tools.timeConverter(shifts.arr[2][0][0]),shifts.arr[2][0][1]);
						// console.log('end',tools.timeConverter(shifts.end[0]),shifts.end[1]);
						shifts.items[2] = shifts.end[1] - shifts.arr[2][0][1];
						shifts.items[1] = shifts.arr[2][0][1] - shifts.arr[1][0][1];
						shifts.items[0] = shifts.arr[1][0][1] - shifts.arr[0][0][1];
						shifts.speed[2] = parseInt(shifts.items[2] / ((shifts.end[0] - shifts.arr[2][0][0])/6e4));
						shifts.speed[1] = parseInt(shifts.items[1] / 480);
						shifts.speed[0] = parseInt(shifts.items[0] / 480);
						for(var s=0;s<3;s++){
							$("#sf"+s).text(shifts.speed[s]);
							$("#bsf"+s).text(shifts.items[s]);
						}
						//console.log('shifts',shifts.speed);
						data = shfArr = [];
						// monit
						//console.log(shifts.arr[0]); //console.log(tools.coreDataProcess(shifts.arr[0]),false);
						return shifts;
				} 
		}) 
	},
	getfromAPI: function getfromAPI(unit,param,limit){ 
		  var _this = this;
			$.get( "https://api.keebus.com/read/?unit=" + unit, function(data) { 
					//every 20 secs day: 4320 = 86400 / 20
					var reads = data.reads;
					console.log("data",data);
					var tm = tools.timeConverter(new Date().getTime()/1000,true);
					$('#lasttime').text('last: ' + tm.hour + ':' + tm.min + ':' + tm.sec);
					var wanted = ['IL0','CN1','CN2','CN3'];	
				// horizontalBlocks([[75,'green'],[15,'blue'],[25,'red'],[75,'orange'],[8,'green'],[35,'red'],[85,'blue']]);
					for (var key in reads) { 
						if (reads.hasOwnProperty(key)) {
								if (wanted.indexOf(reads[key].k)!=-1) {
										//console.log(reads[key].k,reads[key].v);
									//	if (reads[key].k=='VL0') reads[key].v = (reads[key].v /10).toFixed(1);
										if (reads[key].k=='IL0') reads[key].v = reads[key].v / 1000;
										if (reads[key].k.indexOf('CN')!=-1) _this.counters[reads[key].k] = reads[key].v;
										//$('#' + reads[key].k).animateNumber({ number: reads[key].v });
										$('#' + reads[key].k).html(reads[key].v + 'A<span class="minig glyphicon glyphicon-flash" aria-hidden="true"></span>');
								}
						}
						
					}
					core.getAPIorder(tools.epochAthisHMtime(beginHour), function(data){
							// console.log('sapInfo',data);
							 //console.log(' =======> ',core.dataOrder);
							 console.log('-> today ',core.itemsToday);
							_this.getInfoMainAPI(unit,param,data); 
							_this.getDatasetShifts(unit,param); 
					});	
		}) 
	},
	getAPIorder: function getAPIorder(gte, callback){ 
			var _this = this;
			if (typeof(gte)=='undefined' || isNaN(gte)) var gte = 0; //get all
			var simpOrd = [];
			var statusObj = { 'pause': 'parada', 'processing': 'activa', 'mcstop':'mcparada', 'failure': 'fallo', 
				'cleanning': 'limpieza','ended':'finalizada' };
			$.get("https://api.keebus.com/readOrders/?unit=" + unit + "&gte=" + gte, function(data) { 
					console.log("data orders",data[0]);
					if (data[0]!==undefined) {
						_this.dataOrder = data[0];
						_this.dataOrder['secsToNow'] = parseInt(_this.ts/1000) - _this.dataOrder['time_start'];
						if (data[0].status===undefined) data[0].status = "processing";
						$('#livestatus').html('<div class="'+data[0].status+'"><h3>'+statusObj[data[0].status].toUpperCase()+'</h3></div>');

						//console.log('core.ts',_this.ts);
						//console.log(data[data.length-1].idTime + ' -> '+  data[0].idTime);
						$('#speed_3').text(data[0].tops_2);
						var statusrr = {pause: 0,processing:1, mcstop: 2, failure:3, cleanning: 4,  ended: 7};
						// var color = ['idle','work','mcstop','error']; above 
						//basic array date/status
						for (var e=0;e<data.length;e++){
							if (data[e].status===undefined) data[e].status = "processing";
							//console.log(Date.parse(data[e].idTime)*1,data[e].status);
							if (data[e].ref==data[0].ref) simpOrd.push([Date.parse(data[e].idTime)*1,statusrr[data[e].status]]);
						}
						//console.log('simpOrd',simpOrd);
						//console.log('simpOrd start end ',tools.timeConverter(simpOrd[simpOrd.length-1][0]) + ' : '+ tools.timeConverter(simpOrd[0][0]));
						//tools.basicGraph('#chart_plot_02',simpOrd,'', '#ba4aff'); //temp
						simpOrd.reverse(); 
						var norma = tools.normalizeData(simpOrd,simpOrd[0][0],simpOrd[simpOrd.length-1][0],60);		
						//:::::: 
						//	for (e=0;e<10;e++) console.log(norma[e][0]+' '+tools.timeConverter(norma[e][0]));
						//::::::
						$('#ref h2').text(data.ref);
						var time = tools.mmsecsToTime(parseInt(_this.ts/1000) - data[0].time_start);

						$('.header').html('orden <span>' + data[0].ref +'</span> linea<span>'+ lines[unit] +'</span><span class="fulldate">'+tools.timeConverter(data[0].time_start)
						+'</span><span class="big glyphicon glyphicon-off" aria-hidden="true"></span><span class="htime">'+time.Days+'d '+time.Hours+'h '+time.Minutes+'m</span>');
					
						data[0].num_items += 100000; //temp Warning!!!!! 

						var pct = parseInt(data[0].RCN1/data[0].num_items*100);
						tools.horizontalbiBlock([pct,'blue'], '#oeebarperc'); 
						$('.hzbar h2.center').text(data[0].RCN1);
						$('.hzbar h2.right').text(data[0].num_items);

					
						$('#fullpct').html('<span class="big"><b>'+pct+'</b>%</span>');
						data = simpOrd = null;
						console.log('norma',norma.length); 
						callback(norma);
				} else {
						callback(null)
				} 
			}) 
	}
}

// orders https://api.keebus.com/readOrders/?unit=110100003&limit=3


function endTask(){
		console.log('End of task!');
	 //var sap = core.getAPIorder(tools.epochAthisHMtime(beginHour));  //ex: 1541754360
	 
}
function gethzDimension(){
	hzdim = window.innerWidth || document.documentElement.clientWidth || document.body.clientWidth;
	console.log('hzdim',hzdim)
	return hzdim; 
}
var timer = setInterval(timerGet, 3e5);
//window.onresize = function(){gethzDimension()};
var resizeTimer;

$(window).on('resize', function(e) {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(function() {
			// function on end of resizing
			gethzDimension();
			timerGet();
  }, 250);
});

  
var graphs = {
	drawDoughnut: function drawDoughnut(value,id,txtplaceholder){
		// Doughnut chart
		if ($('#'+id).length && !isNaN(value) && value>=0 && value < 101){ 
			$(txtplaceholder).animateNumber({ number: value }, function (){
				$(txtplaceholder).html((value<10) ? '&nbsp;' + parseInt(value) : parseInt(value));
			});
			
			var ctx = document.getElementById(id);
			var data = {
			labels: [
				"Worl",
				"Idle",
				"Gray Color",
				"Green Color"
			],
			datasets: [{
				data: [value, 100-value],
				borderWidth:'1',
				backgroundColor: [
				"#1dbe2f",
				"#CCCCCC",
				"#26B99A",
				"#9B59B6",
				],
				hoverBackgroundColor: [
				"#1dbe00",
				"#DDDDDD",
				"#36CAAB",
				"#B370CF",
				]
			}]
			};
			var canvasDoughnut = new Chart(ctx, {
			type: 'doughnut',
			tooltipFillColor: "rgba(51, 51, 51, 0.55)",
			data: data,
			options: {cutoutPercentage:60}
			})
		}
	},  
	drawSparklines: function drawSparklines(array) {	
		if(typeof (jQuery.fn.sparkline) === 'undefined'){ return; }
		console.log('init_sparklines'); 
			$(".sparkline_one").sparkline(array, {
				type: 'bar',
				chartRangeMin:0, //important 
				height: 100,
				barWidth: 24,
				colorMap: {
					'7': '#a1a1a1'
				},
				barSpacing: 5,
				barColor: '#27bcff'
			})
	},
	init_echarts: function init_echarts(value,reference) {

		if( typeof (reference) === 'undefined') var reference = 100;
		if( typeof (echarts) === 'undefined'){ return; }
	
		var theme = {
			color: [
				'#26B99A', '#34495E', '#BDC3C7', '#3498DB',
				'#9B59B6', '#8abb6f', '#759c6a', '#bfd3b7'
			],
	
			title: {
				itemGap: 8,
				textStyle: {
					fontWeight: 'normal',
					color: '#408829'
				}
			},
	
			dataRange: {
				color: ['#1f610a', '#97b58d']
			},
	
			toolbox: {
				color: ['#408829', '#408829', '#408829', '#408829']
			},
	
			tooltip: {
				backgroundColor: 'rgba(0,0,0,0.5)',
				axisPointer: {
					type: 'line',
					lineStyle: {
						color: '#408829',
						type: 'dashed'
					},
					crossStyle: {
						color: '#408829'
					},
					shadowStyle: {
						color: 'rgba(200,200,200,0.3)'
					}
				}
			},
	
			dataZoom: {
				dataBackgroundColor: '#eee',
				fillerColor: 'rgba(64,136,41,0.2)',
				handleColor: '#408829'
			},
			grid: {
				borderWidth: 0
			},
	
			categoryAxis: {
				axisLine: {
					lineStyle: {
						color: '#408829'
					}
				},
				splitLine: {
					lineStyle: {
						color: ['#eee']
					}
				}
			},
	
			valueAxis: {
				axisLine: {
					lineStyle: {
						color: '#408829'
					}
				},
				splitArea: {
					show: true,
					areaStyle: {
						color: ['rgba(250,250,250,0.1)', 'rgba(200,200,200,0.1)']
					}
				},
				splitLine: {
					lineStyle: {
						color: ['#eee']
					}
				}
			},
			timeline: {
				lineStyle: {
					color: '#408829'
				},
				controlStyle: {
					normal: {color: '#408829'},
					emphasis: {color: '#408829'}
				}
			},
	
			k: {
				itemStyle: {
					normal: {
						color: '#68a54a',
						color0: '#a9cba2',
						lineStyle: {
							width: 1,
							color: '#408829',
							color0: '#86b379'
						}
					}
				}
			},
			map: {
				itemStyle: {
					normal: {
						areaStyle: {
							color: '#ddd'
						},
						label: {
							textStyle: {
								color: '#c12e34'
							}
						}
					},
					emphasis: {
						areaStyle: {
							color: '#99d2dd'
						},
						label: {
							textStyle: {
								color: '#c12e34'
							}
						}
					}
				}
			},
			force: {
				itemStyle: {
					normal: {
						linkStyle: {
							strokeColor: '#408829'
						}
					}
				}
			},
			chord: {
				padding: 4,
				itemStyle: {
					normal: {
						lineStyle: {
							width: 1,
							color: 'rgba(128, 128, 128, 0.5)'
						},
						chordStyle: {
							lineStyle: {
								width: 1,
								color: 'rgba(128, 128, 128, 0.5)'
							}
						}
					},
					emphasis: {
						lineStyle: {
							width: 1,
							color: 'rgba(128, 128, 128, 0.5)'
						},
						chordStyle: {
							lineStyle: {
								width: 1,
								color: 'rgba(128, 128, 128, 0.5)'
							}
						}
					}
				}
			},
			gauge: {
				startAngle: 225,
				endAngle: -45,
				axisLine: {
					show: true,
					lineStyle: {
						color: [[0.2, '#86b379'], [0.8, '#68a54a'], [1, '#408829']],
						width: 8
					}
				},
				axisTick: {
					splitNumber: 10,
					length: 12,
					lineStyle: {
						color: 'auto'
					}
				},
				axisLabel: {
					textStyle: {
						color: 'auto'
					}
				},
				splitLine: {
					length: 18,
					lineStyle: {
						color: 'auto'
					}
				},
				pointer: {
					length: '90%',
					color: 'auto'
				},
				title: {
					textStyle: {
						color: '#333'
					}
				},
				detail: {
					textStyle: {
						color: 'auto'
					}
				}
			},
			textStyle: {
				fontFamily: 'Arial, Verdana, sans-serif'
			}
		};
	
		if ($('#echart_gauge').length ){ 
			var echartGauge = echarts.init(document.getElementById('echart_gauge'), theme);
			console.log('init_echarts',value+' '+reference);
			var pctvalue = parseInt(value/reference * 100);
			echartGauge.setOption({
			tooltip: {
				formatter: "{a} <br/>{b} : {c}%"
			},
			toolbox: {
				show: false,
				feature: {
				restore: {
					show: true,
					title: "Restore"
				},
				saveAsImage: {
					show: true,
					title: "Save Image"
				}
				}
			},
			series: [{
				data: [{
					value: pctvalue,
					name: ''
					}],
				name: '',
				type: 'gauge',
				center: ['50%', '50%'],
				startAngle: 225,
				endAngle: -45,
				min: 0,
				max: 100,
				precision: 0,
				splitNumber: 10,
				axisLine: {
				show: true,
				lineStyle: {
					color: [
					// [0.1, 'lightgreen'],
					// [0.1, 'orange'],ff4500
					[pctvalue/100, '#296dfd'],
					[1, '#fb0b78'] //skyblue
					],
					width: 20
				}
				},
				axisTick: {
				show: true,
				splitNumber: 1,
				length: 8,
				lineStyle: {
					color: '#eee',
					width: 1,
					type: 'solid'
				}
				},
				axisLabel: {
				show: false,
				formatter: function(v) {
					switch (v + '') {
					case '10':
						return 'a';
					case '30':
						return 'b';
					case '60':
						return 'c';
					case '90':
						return 'd';
					default:
						return '';
					}
				},
				textStyle: {
					color: '#333'
				}
				},
				splitLine: {
				show: false,
				length: 30,
				lineStyle: {
					color: '#eee',
					width: 2,
					type: 'solid'
				}
				},
				pointer: {
				length: '80%',
				width: 5,
				color: 'auto'
				},
				title: {
				show: false,
				offsetCenter: ['-65%', -10],
				textStyle: {
					color: '#333',
					fontSize: 15
				}
				},
				detail: {
				show: true,
				backgroundColor: 'rgba(0,0,0,0)',
				borderWidth: 0,
				borderColor: '#ccc',
				width: 100,
				height: 40,
				offsetCenter: ['0%', 42],
				formatter: '{value}',
				textStyle: {
					color: '#777777',
					fontSize: 24
				}
				}
			}]
			});

		} 
	}	
}

$(document).ready(function() {	

	  gethzDimension();
		
		init_flot_chart();
		 timerGet();
		 init_TagsInput();
		 init_parsley();
		 init_knob();
		 init_IonRangeSlider();
		 init_charts();
		 init_autosize();
		
		 //init_chart_doughnut(40);
	//	 getWeather();
	//	init_sidebar();
	//	init_wysiwyg();
	//	init_InputMask(); 
	//	init_JQVmap();
		//init_cropper();
	//	init_ColorPicker();
		//init_daterangepicker();
		//init_daterangepicker_right();
		//init_daterangepicker_single_call();
		//init_daterangepicker_reservation();
		//init_SmartWizard();
	//	init_EasyPieChart();
	//	init_echarts();
		//init_morris_charts();
		//init_skycons();
	//	init_select2();
		//init_validator();
	//init_DataTables();
		//init_PNotify();
		//init_starrr();
		//init_calendar();
		//init_compose();
		//init_CustomNotification();
		//init_autocomplete();

	});	


// function getWeather(){ 
// 	$.get( "https://api.openweathermap.org/data/2.5/weather?q=Sueca,es&appid=043ac9611a77c7244543d87ebc8f5789", function(data) {
// 		var time = timeConverter(new Date().getTime()/1000);
// 		$('#weather .temperature').html('<b>'+weekArr[time.day]+'</b>, '+ time.hour + ':' + time.min);
// 		$('#weather .weather-icon').html('<img src="http://openweathermap.org/img/w/'+ data.weather[0].icon +'.png">');
// 		$('#weather .degrees').html((data.main.temp/10).toFixed(1) +'C');
// 		$.get( "https://api.openweathermap.org/data/2.5/forecast?q=Sueca,es&appid=043ac9611a77c7244543d87ebc8f5789", function( data ) {
// 			var refday = 0;
// 			$.each(data.list, function(i, obj) {
// 				var dObj = timeConverter(obj.dt) 
// 				if (refday!=dObj.date && parseInt(dObj.hour) > 8) {
// 						refday = dObj.date;
// 						//console.log('---->' + dObj.date,obj);
// 						var iconSrc = 'http://openweathermap.org/img/w/'+ obj.weather[0].icon +'.png'
// 						$('.weather-days').append('<div class="col-sm-2"><div class="daily-weather"><h2 class="day">'+weekArr[dObj.day].toUpperCase()+'</h2><h3 class="degrees">'+(obj.main.temp/10).toFixed(1)+'</h3><img src=' + iconSrc + '><h5>'+ (obj.wind.speed * 3.6).toFixed(1) +' <i>km/h</i></h5></div></div>');
// 				}
// 			})
// 		})
//   })
// }
