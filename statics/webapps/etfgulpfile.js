// gulp --gulpfile etfgulpfile.js

var gulp = require('gulp'),
    concat = require('gulp-concat'),
   // uglify = require('gulp-uglify'),
//    rename = require('gulp-rename'),
    sass = require('gulp-ruby-sass'),
    minify = require('gulp-minify'),
    autoprefixer = require('gulp-autoprefixer'),
    browserSync = require('browser-sync').create();

var DEST = 'build/';

gulp.task('scripts', function() {
    return gulp.src([
        'src/js/helpers/*.js',
        'src/js/etf.js'
       // 'src/js/summary.js' 
      ]) 
      .pipe(concat('etf.js'))
      .pipe(gulp.dest(DEST+'/js'))
    //  .pipe(rename({suffix: '.min'}))
   //   .pipe(uglify()) 
      .pipe(minify())
      .pipe(gulp.dest(DEST+'/js'))
      .pipe(browserSync.stream());
});

// TODO: Maybe we can simplify how sass compile the minify and unminify version
var compileSASS = function (filename, options) {
    //return sass('src/scss/*.scss', options)
    return sass('src/scss/etf.scss', options)
        .pipe(autoprefixer('last 2 versions', '> 5%'))
        .pipe(concat(filename)) 
        .pipe(gulp.dest(DEST+'/css'))  
        .pipe(browserSync.stream());
};

gulp.task('sass', function() {
    return compileSASS('etfcomp.css', {sourcemap: false});
});

gulp.task('sass-minify', function() {
    return compileSASS('etfcomp.min.css', {style: 'compressed'});
});

gulp.task('browser-sync', function() {
    browserSync.init({
        server: {
            baseDir: './'
        },
        startPath: './etfpanel.html'
    });
});

gulp.task('watch', function() {
  // Watch .html files
  gulp.watch('*.html', browserSync.reload);
  // Watch .js files
  gulp.watch('src/js/*.js', ['scripts']);
 // gulp.watch('build/js/*.js', ['scripts']);  
  // Watch .scss files
  gulp.watch('src/scss/*.scss', ['sass', 'sass-minify']);
});

// Default Task
gulp.task('default', ['browser-sync', 'watch']);