// Site data blocked (Chrome's "block cookies and site data", some in-app
// browsers): reading window.localStorage throws, and the app's code throws on
// its first read before React has mounted, so the phone showed a blank white
// page with no way out. This runs first in <head>: when reading localStorage
// or sessionStorage throws, the page gets an in-memory one for this visit and
// `window.__tmStorageBlocked` is set, so the app opens and the storage notice
// still tells the athlete nothing will be kept (storageHealth.probeStorage).
// A full storage (a write that throws) is left alone: what is saved stays readable.
export const STORAGE_SHIM = '<script>(function(){function mem(){var m={};return{getItem:function(k){k=String(k);return Object.prototype.hasOwnProperty.call(m,k)?m[k]:null},setItem:function(k,v){m[String(k)]=String(v)},removeItem:function(k){delete m[String(k)]},clear:function(){m={}},key:function(i){var ks=Object.keys(m);return i<ks.length?ks[i]:null},get length(){return Object.keys(m).length}}}["localStorage","sessionStorage"].forEach(function(n){try{var s=window[n];if(s)s.getItem("__tm_probe");}catch(e){window.__tmStorageBlocked=true;try{Object.defineProperty(window,n,{value:mem(),configurable:true,writable:true})}catch(_){}}})})();</script>';
