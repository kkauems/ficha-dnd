var ye=()=>{};var Ee=function(t){let e=[],n=0;for(let s=0;s<t.length;s++){let u=t.charCodeAt(s);u<128?e[n++]=u:u<2048?(e[n++]=u>>6|192,e[n++]=u&63|128):(u&64512)===55296&&s+1<t.length&&(t.charCodeAt(s+1)&64512)===56320?(u=65536+((u&1023)<<10)+(t.charCodeAt(++s)&1023),e[n++]=u>>18|240,e[n++]=u>>12&63|128,e[n++]=u>>6&63|128,e[n++]=u&63|128):(e[n++]=u>>12|224,e[n++]=u>>6&63|128,e[n++]=u&63|128)}return e},Je=function(t){let e=[],n=0,s=0;for(;n<t.length;){let u=t[n++];if(u<128)e[s++]=String.fromCharCode(u);else if(u>191&&u<224){let d=t[n++];e[s++]=String.fromCharCode((u&31)<<6|d&63)}else if(u>239&&u<365){let d=t[n++],h=t[n++],g=t[n++],p=((u&7)<<18|(d&63)<<12|(h&63)<<6|g&63)-65536;e[s++]=String.fromCharCode(55296+(p>>10)),e[s++]=String.fromCharCode(56320+(p&1023))}else{let d=t[n++],h=t[n++];e[s++]=String.fromCharCode((u&15)<<12|(d&63)<<6|h&63)}}return e.join("")},ve={byteToCharMap_:null,charToByteMap_:null,byteToCharMapWebSafe_:null,charToByteMapWebSafe_:null,ENCODED_VALS_BASE:"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789",get ENCODED_VALS(){return this.ENCODED_VALS_BASE+"+/="},get ENCODED_VALS_WEBSAFE(){return this.ENCODED_VALS_BASE+"-_."},HAS_NATIVE_SUPPORT:typeof atob=="function",encodeByteArray(t,e){if(!Array.isArray(t))throw Error("encodeByteArray takes an array as a parameter");this.init_();let n=e?this.byteToCharMapWebSafe_:this.byteToCharMap_,s=[];for(let u=0;u<t.length;u+=3){let d=t[u],h=u+1<t.length,g=h?t[u+1]:0,p=u+2<t.length,m=p?t[u+2]:0,P=d>>2,_=(d&3)<<4|g>>4,O=(g&15)<<2|m>>6,D=m&63;p||(D=64,h||(O=64)),s.push(n[P],n[_],n[O],n[D])}return s.join("")},encodeString(t,e){return this.HAS_NATIVE_SUPPORT&&!e?btoa(t):this.encodeByteArray(Ee(t),e)},decodeString(t,e){return this.HAS_NATIVE_SUPPORT&&!e?atob(t):Je(this.decodeStringToByteArray(t,e))},decodeStringToByteArray(t,e){this.init_();let n=e?this.charToByteMapWebSafe_:this.charToByteMap_,s=[];for(let u=0;u<t.length;){let d=n[t.charAt(u++)],g=u<t.length?n[t.charAt(u)]:0;++u;let m=u<t.length?n[t.charAt(u)]:64;++u;let _=u<t.length?n[t.charAt(u)]:64;if(++u,d==null||g==null||m==null||_==null)throw new q;let O=d<<2|g>>4;if(s.push(O),m!==64){let D=g<<4&240|m>>2;if(s.push(D),_!==64){let E=m<<6&192|_;s.push(E)}}}return s},init_(){if(!this.byteToCharMap_){this.byteToCharMap_={},this.charToByteMap_={},this.byteToCharMapWebSafe_={},this.charToByteMapWebSafe_={};for(let t=0;t<this.ENCODED_VALS.length;t++)this.byteToCharMap_[t]=this.ENCODED_VALS.charAt(t),this.charToByteMap_[this.byteToCharMap_[t]]=t,this.byteToCharMapWebSafe_[t]=this.ENCODED_VALS_WEBSAFE.charAt(t),this.charToByteMapWebSafe_[this.byteToCharMapWebSafe_[t]]=t,t>=this.ENCODED_VALS_BASE.length&&(this.charToByteMap_[this.ENCODED_VALS_WEBSAFE.charAt(t)]=t,this.charToByteMapWebSafe_[this.ENCODED_VALS.charAt(t)]=t)}}},q=class extends Error{constructor(){super(...arguments),this.name="DecodeBase64StringError"}},Ke=function(t){let e=Ee(t);return ve.encodeByteArray(e,!0)},N=function(t){return Ke(t).replace(/\./g,"")},Se=function(t){try{return ve.decodeString(t,!0)}catch(e){console.error("base64Decode failed: ",e)}return null};function Ye(){if(typeof self<"u")return self;if(typeof window<"u")return window;if(typeof global<"u")return global;throw new Error("Unable to locate global object.")}var qe=()=>Ye().__FIREBASE_DEFAULTS__,Xe=()=>{if(typeof process>"u"||typeof process.env>"u")return;let t=process.env.__FIREBASE_DEFAULTS__;if(t)return JSON.parse(t)},Ze=/^(?:(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)*localhost|127\.0\.0\.1|\[::1\]|::1)$/i,Qe=/^(?:(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)*localhost|127\.0\.0\.1|\[::1\]):(\d{1,5})$/i,_e=new Set;function K(t){_e.has(t)||(_e.add(t),console.warn(`[@firebase/util] ${t}`))}function et(t){if(typeof t!="string")return!1;let e=Qe.exec(t);if(!e)return!1;let n=Number(e[1]);return n>=1&&n<=65535}function tt(t){if(!t||typeof t!="object"||Array.isArray(t))return;let e=t;if("forceEnvironment"in e&&(K("Ignoring `forceEnvironment` in the __FIREBASE_DEFAULTS__ cookie."),delete e.forceEnvironment),"emulatorHosts"in e){let n=typeof location<"u"&&location?location.hostname:document.location?.hostname;if(!n||!Ze.test(n))K(`Ignoring \`emulatorHosts\` in the __FIREBASE_DEFAULTS__ cookie because '${n||"unknown"}' is not a loopback address, so the SDK will connect to production services. Call connect*Emulator() to use the emulators here.`),delete e.emulatorHosts;else if(!e.emulatorHosts||typeof e.emulatorHosts!="object"||Array.isArray(e.emulatorHosts))delete e.emulatorHosts;else{for(let s of Object.keys(e.emulatorHosts)){let u=e.emulatorHosts[s];et(u)||(K(`Ignoring \`emulatorHosts.${s}\` in the __FIREBASE_DEFAULTS__ cookie because '${String(u)}' is not a loopback host, so '${s}' will connect to production. Call connect*Emulator() to use an emulator on another host.`),delete e.emulatorHosts[s])}Object.keys(e.emulatorHosts).length===0&&delete e.emulatorHosts}}return Object.keys(e).length>0?e:void 0}var nt=()=>{if(typeof document>"u")return;let t;try{t=document.cookie.match(/__FIREBASE_DEFAULTS__=([^;]+)/)}catch{return}let e=t&&Se(t[1]);return e?tt(JSON.parse(e)):void 0},H=()=>{try{return ye()||qe()||Xe()||nt()}catch(t){console.info(`Unable to get __FIREBASE_DEFAULTS__ due to: ${t}`);return}},rt=t=>H()?.emulatorHosts?.[t],yn=t=>{let e=rt(t);if(!e)return;let n=e.lastIndexOf(":");if(n<=0||n+1===e.length)throw new Error(`Invalid host ${e} with no separate hostname and port!`);let s=parseInt(e.substring(n+1),10);return e[0]==="["?[e.substring(1,n-1),s]:[e.substring(0,n),s]},Z=()=>H()?.config,_n=t=>H()?.[`_${t}`];var F=class{constructor(){this.reject=()=>{},this.resolve=()=>{},this.promise=new Promise((e,n)=>{this.resolve=e,this.reject=n})}wrapCallback(e){return(n,s)=>{n?this.reject(n):this.resolve(s),typeof e=="function"&&(this.promise.catch(()=>{}),e.length===1?e(n):e(n,s))}}};function wn(t,e){if(t.uid)throw new Error('The "uid" field is no longer supported by mockUserToken. Please use "sub" instead for Firebase Auth User ID.');let n={alg:"none",type:"JWT"},s=e||"demo-project",u=t.iat||0,d=t.sub||t.user_id;if(!d)throw new Error("mockUserToken must contain 'sub' or 'user_id' field!");let h={iss:`https://securetoken.google.com/${s}`,aud:s,iat:u,exp:u+3600,auth_time:u,sub:d,user_id:d,firebase:{sign_in_provider:"custom",identities:{}},...t};return[N(JSON.stringify(n)),N(JSON.stringify(h)),""].join(".")}function Ae(){return typeof navigator<"u"&&typeof navigator.userAgent=="string"?navigator.userAgent:""}function En(){return typeof window<"u"&&!!(window.cordova||window.phonegap||window.PhoneGap)&&/ios|iphone|ipod|ipad|android|blackberry|iemobile/i.test(Ae())}function ot(){let t=H()?.forceEnvironment;if(t==="node")return!0;if(t==="browser")return!1;try{return Object.prototype.toString.call(global.process)==="[object process]"}catch{return!1}}function vn(){return typeof navigator<"u"&&navigator.userAgent==="Cloudflare-Workers"}function Sn(){let t=typeof chrome=="object"?chrome.runtime:typeof browser=="object"?browser.runtime:void 0;return typeof t=="object"&&t.id!==void 0}function An(){return typeof navigator=="object"&&navigator.product==="ReactNative"}function On(){let t=Ae();return t.indexOf("MSIE ")>=0||t.indexOf("Trident/")>=0}function Dn(){return!ot()&&!!navigator.userAgent&&navigator.userAgent.includes("Safari")&&!navigator.userAgent.includes("Chrome")}function Oe(){try{return typeof indexedDB=="object"}catch{return!1}}function De(){return new Promise((t,e)=>{try{let n=!0,s="validate-browser-context-for-indexeddb-analytics-module",u=self.indexedDB.open(s);u.onsuccess=()=>{u.result.close(),n||self.indexedDB.deleteDatabase(s),t(!0)},u.onupgradeneeded=()=>{n=!1},u.onerror=()=>{e(u.error?.message||"")}}catch(n){e(n)}})}var it="FirebaseError",I=class t extends Error{constructor(e,n,s){super(n),this.code=e,this.customData=s,this.name=it,Object.setPrototypeOf(this,t.prototype),Error.captureStackTrace&&Error.captureStackTrace(this,j.prototype.create)}},j=class{constructor(e,n,s){this.service=e,this.serviceName=n,this.errors=s}create(e,...n){let s=n[0]||{},u=`${this.service}/${e}`,d=this.errors[e],h=d?st(d,s):"Error",g=`${this.serviceName}: ${h} (${u}).`;return new I(u,g,s)}};function st(t,e){try{let n=0,s="";for(;n<t.length;){let u=t.indexOf("{$",n);if(u===-1){s+=t.substring(n);break}let d=t.indexOf("}",u+2);if(d===-1){s+=t.substring(n);break}let h=t.substring(u+2,d),g=e[h];s+=t.substring(n,u)+(g!=null?String(g):`<${h}?>`),n=d+1}return s}catch{return t}}function Cn(t){for(let e in t)if(Object.prototype.hasOwnProperty.call(t,e))return!1;return!0}function z(t,e){if(t===e)return!0;let n=Object.keys(t),s=Object.keys(e);for(let u of n){if(!s.includes(u))return!1;let d=t[u],h=e[u];if(we(d)&&we(h)){if(!z(d,h))return!1}else if(d!==h)return!1}for(let u of s)if(!n.includes(u))return!1;return!0}function we(t){return t!==null&&typeof t=="object"}function In(t){let e=[];for(let[n,s]of Object.entries(t))Array.isArray(s)?s.forEach(u=>{e.push(encodeURIComponent(n)+"="+encodeURIComponent(u))}):e.push(encodeURIComponent(n)+"="+encodeURIComponent(s));return e.length?"&"+e.join("&"):""}function xn(t){let e={};return t.replace(/^\?/,"").split("&").forEach(s=>{if(s){let[u,d]=s.split("=");e[decodeURIComponent(u)]=decodeURIComponent(d)}}),e}function Tn(t){let e=t.indexOf("?");if(!e)return"";let n=t.indexOf("#",e);return t.substring(e,n>0?n:void 0)}function Bn(t,e){let n=new X(t,e);return n.subscribe.bind(n)}var X=class{constructor(e,n){this.observers=[],this.unsubscribes=[],this.observerCount=0,this.task=Promise.resolve(),this.finalized=!1,this.onNoObservers=n,this.task.then(()=>{e(this)}).catch(s=>{this.error(s)})}next(e){this.forEachObserver(n=>{n.next(e)})}error(e){this.forEachObserver(n=>{n.error(e)}),this.close(e)}complete(){this.forEachObserver(e=>{e.complete()}),this.close()}subscribe(e,n,s){let u;if(e===void 0&&n===void 0&&s===void 0)throw new Error("Missing Observer.");at(e,["next","error","complete"])?u=e:u={next:e,error:n,complete:s},u.next===void 0&&(u.next=Y),u.error===void 0&&(u.error=Y),u.complete===void 0&&(u.complete=Y);let d=this.unsubscribeOne.bind(this,this.observers.length);return this.finalized&&this.task.then(()=>{try{this.finalError?u.error(this.finalError):u.complete()}catch{}}),this.observers.push(u),d}unsubscribeOne(e){this.observers===void 0||this.observers[e]===void 0||(delete this.observers[e],this.observerCount-=1,this.observerCount===0&&this.onNoObservers!==void 0&&this.onNoObservers(this))}forEachObserver(e){if(!this.finalized)for(let n=0;n<this.observers.length;n++)this.sendOne(n,e)}sendOne(e,n){this.task.then(()=>{if(this.observers!==void 0&&this.observers[e]!==void 0)try{n(this.observers[e])}catch(s){typeof console<"u"&&console.error&&console.error(s)}})}close(e){this.finalized||(this.finalized=!0,e!==void 0&&(this.finalError=e),this.task.then(()=>{this.observers=void 0,this.onNoObservers=void 0}))}};function at(t,e){if(typeof t!="object"||t===null)return!1;for(let n of e)if(n in t&&typeof t[n]=="function")return!0;return!1}function Y(){}var Pn=14400*1e3;function Rn(t){return t&&t._delegate?t._delegate:t}function Nn(t){try{return(t.startsWith("http://")||t.startsWith("https://")?new URL(t).hostname:t).endsWith(".cloudworkstations.dev")}catch{return!1}}async function jn(t){return(await fetch(t,{credentials:"include"})).ok}var T=class{constructor(e,n,s){this.name=e,this.instanceFactory=n,this.type=s,this.multipleInstances=!1,this.serviceProps={},this.instantiationMode="LAZY",this.onInstanceCreated=null}setInstantiationMode(e){return this.instantiationMode=e,this}setMultipleInstances(e){return this.multipleInstances=e,this}setServiceProps(e){return this.serviceProps=e,this}setInstanceCreatedCallback(e){return this.onInstanceCreated=e,this}};var x="[DEFAULT]";var Q=class{constructor(e,n){this.name=e,this.container=n,this.component=null,this.instances=new Map,this.instancesDeferred=new Map,this.instancesOptions=new Map,this.onInitCallbacks=new Map}get(e){let n=this.normalizeInstanceIdentifier(e);if(!this.instancesDeferred.has(n)){let s=new F;if(this.instancesDeferred.set(n,s),this.isInitialized(n)||this.shouldAutoInitialize())try{let u=this.getOrInitializeService({instanceIdentifier:n});u&&s.resolve(u)}catch{}}return this.instancesDeferred.get(n).promise}getImmediate(e){let n=this.normalizeInstanceIdentifier(e?.identifier),s=e?.optional??!1;if(this.isInitialized(n)||this.shouldAutoInitialize())try{return this.getOrInitializeService({instanceIdentifier:n})}catch(u){if(s)return null;throw u}else{if(s)return null;throw Error(`Service ${this.name} is not available`)}}getComponent(){return this.component}setComponent(e){if(e.name!==this.name)throw Error(`Mismatching Component ${e.name} for Provider ${this.name}.`);if(this.component)throw Error(`Component for ${this.name} has already been provided`);if(this.component=e,!!this.shouldAutoInitialize()){if(ft(e))try{this.getOrInitializeService({instanceIdentifier:x})}catch{}for(let[n,s]of this.instancesDeferred.entries()){let u=this.normalizeInstanceIdentifier(n);try{let d=this.getOrInitializeService({instanceIdentifier:u});s.resolve(d)}catch{}}}}clearInstance(e=x){this.instancesDeferred.delete(e),this.instancesOptions.delete(e),this.instances.delete(e)}async delete(){let e=Array.from(this.instances.values());await Promise.all([...e.filter(n=>"INTERNAL"in n).map(n=>n.INTERNAL.delete()),...e.filter(n=>"_delete"in n).map(n=>n._delete())])}isComponentSet(){return this.component!=null}isInitialized(e=x){return this.instances.has(e)}getOptions(e=x){return this.instancesOptions.get(e)||{}}initialize(e={}){let{options:n={}}=e,s=this.normalizeInstanceIdentifier(e.instanceIdentifier);if(this.isInitialized(s))throw Error(`${this.name}(${s}) has already been initialized`);if(!this.isComponentSet())throw Error(`Component ${this.name} has not been registered yet`);let u=this.getOrInitializeService({instanceIdentifier:s,options:n});for(let[d,h]of this.instancesDeferred.entries()){let g=this.normalizeInstanceIdentifier(d);s===g&&h.resolve(u)}return u}onInit(e,n){let s=this.normalizeInstanceIdentifier(n),u=this.onInitCallbacks.get(s)??new Set;u.add(e),this.onInitCallbacks.set(s,u);let d=this.instances.get(s);return d&&e(d,s),()=>{u.delete(e)}}invokeOnInitCallbacks(e,n){let s=this.onInitCallbacks.get(n);if(s)for(let u of s)try{u(e,n)}catch{}}getOrInitializeService({instanceIdentifier:e,options:n={}}){let s=this.instances.get(e);if(!s&&this.component&&(s=this.component.instanceFactory(this.container,{instanceIdentifier:ct(e),options:n}),this.instances.set(e,s),this.instancesOptions.set(e,n),this.invokeOnInitCallbacks(s,e),this.component.onInstanceCreated))try{this.component.onInstanceCreated(this.container,e,s)}catch{}return s||null}normalizeInstanceIdentifier(e=x){return this.component?this.component.multipleInstances?e:x:e}shouldAutoInitialize(){return!!this.component&&this.component.instantiationMode!=="EXPLICIT"}};function ct(t){return t===x?void 0:t}function ft(t){return t.instantiationMode==="EAGER"}var U=class{constructor(e){this.name=e,this.providers=new Map}addComponent(e){let n=this.getProvider(e.name);if(n.isComponentSet())throw new Error(`Component ${e.name} has already been registered with ${this.name}`);n.setComponent(e)}addOrOverwriteComponent(e){this.getProvider(e.name).isComponentSet()&&this.providers.delete(e.name),this.addComponent(e)}getProvider(e){if(this.providers.has(e))return this.providers.get(e);let n=new Q(e,this);return this.providers.set(e,n),n}getProviders(){return Array.from(this.providers.values())}};var Ce;(function(t){t.LAZY="LAZY",t.EAGER="EAGER",t.EXPLICIT="EXPLICIT"})(Ce||(Ce={}));var Ie;(function(t){t.PUBLIC="PUBLIC",t.PRIVATE="PRIVATE",t.VERSION="VERSION"})(Ie||(Ie={}));var lt=[],b;(function(t){t[t.DEBUG=0]="DEBUG",t[t.VERBOSE=1]="VERBOSE",t[t.INFO=2]="INFO",t[t.WARN=3]="WARN",t[t.ERROR=4]="ERROR",t[t.SILENT=5]="SILENT"})(b||(b={}));var ut={debug:b.DEBUG,verbose:b.VERBOSE,info:b.INFO,warn:b.WARN,error:b.ERROR,silent:b.SILENT},ht=b.INFO,dt={[b.DEBUG]:"log",[b.VERBOSE]:"log",[b.INFO]:"info",[b.WARN]:"warn",[b.ERROR]:"error"},pt=(t,e,...n)=>{if(e<t.logLevel)return;let s=new Date().toISOString(),u=dt[e];if(u)console[u](`[${s}]  ${t.name}:`,...n);else throw new Error(`Attempted to log a message with an invalid logType (value: ${e})`)},V=class{constructor(e){this.name=e,this._logLevel=ht,this._logHandler=pt,this._userLogHandler=null,lt.push(this)}get logLevel(){return this._logLevel}set logLevel(e){if(!(e in b))throw new TypeError(`Invalid value "${e}" assigned to \`logLevel\``);this._logLevel=e}setLogLevel(e){this._logLevel=typeof e=="string"?ut[e]:e}get logHandler(){return this._logHandler}set logHandler(e){if(typeof e!="function")throw new TypeError("Value assigned to `logHandler` must be a function");this._logHandler=e}get userLogHandler(){return this._userLogHandler}set userLogHandler(e){this._userLogHandler=e}debug(...e){this._userLogHandler&&this._userLogHandler(this,b.DEBUG,...e),this._logHandler(this,b.DEBUG,...e)}log(...e){this._userLogHandler&&this._userLogHandler(this,b.VERBOSE,...e),this._logHandler(this,b.VERBOSE,...e)}info(...e){this._userLogHandler&&this._userLogHandler(this,b.INFO,...e),this._logHandler(this,b.INFO,...e)}warn(...e){this._userLogHandler&&this._userLogHandler(this,b.WARN,...e),this._logHandler(this,b.WARN,...e)}error(...e){this._userLogHandler&&this._userLogHandler(this,b.ERROR,...e),this._logHandler(this,b.ERROR,...e)}};var gt=(t,e)=>e.some(n=>t instanceof n),xe,Te;function mt(){return xe||(xe=[IDBDatabase,IDBObjectStore,IDBIndex,IDBCursor,IDBTransaction])}function bt(){return Te||(Te=[IDBCursor.prototype.advance,IDBCursor.prototype.continue,IDBCursor.prototype.continuePrimaryKey])}var Be=new WeakMap,te=new WeakMap,Pe=new WeakMap,ee=new WeakMap,re=new WeakMap;function yt(t){let e=new Promise((n,s)=>{let u=()=>{t.removeEventListener("success",d),t.removeEventListener("error",h)},d=()=>{n(v(t.result)),u()},h=()=>{s(t.error),u()};t.addEventListener("success",d),t.addEventListener("error",h)});return e.then(n=>{n instanceof IDBCursor&&Be.set(n,t)}).catch(()=>{}),re.set(e,t),e}function _t(t){if(te.has(t))return;let e=new Promise((n,s)=>{let u=()=>{t.removeEventListener("complete",d),t.removeEventListener("error",h),t.removeEventListener("abort",h)},d=()=>{n(),u()},h=()=>{s(t.error||new DOMException("AbortError","AbortError")),u()};t.addEventListener("complete",d),t.addEventListener("error",h),t.addEventListener("abort",h)});te.set(t,e)}var ne={get(t,e,n){if(t instanceof IDBTransaction){if(e==="done")return te.get(t);if(e==="objectStoreNames")return t.objectStoreNames||Pe.get(t);if(e==="store")return n.objectStoreNames[1]?void 0:n.objectStore(n.objectStoreNames[0])}return v(t[e])},set(t,e,n){return t[e]=n,!0},has(t,e){return t instanceof IDBTransaction&&(e==="done"||e==="store")?!0:e in t}};function Re(t){ne=t(ne)}function wt(t){return t===IDBDatabase.prototype.transaction&&!("objectStoreNames"in IDBTransaction.prototype)?function(e,...n){let s=t.call(W(this),e,...n);return Pe.set(s,e.sort?e.sort():[e]),v(s)}:bt().includes(t)?function(...e){return t.apply(W(this),e),v(Be.get(this))}:function(...e){return v(t.apply(W(this),e))}}function Et(t){return typeof t=="function"?wt(t):(t instanceof IDBTransaction&&_t(t),gt(t,mt())?new Proxy(t,ne):t)}function v(t){if(t instanceof IDBRequest)return yt(t);if(ee.has(t))return ee.get(t);let e=Et(t);return e!==t&&(ee.set(t,e),re.set(e,t)),e}var W=t=>re.get(t);function je(t,e,{blocked:n,upgrade:s,blocking:u,terminated:d}={}){let h=indexedDB.open(t,e),g=v(h);return s&&h.addEventListener("upgradeneeded",p=>{s(v(h.result),p.oldVersion,p.newVersion,v(h.transaction),p)}),n&&h.addEventListener("blocked",p=>n(p.oldVersion,p.newVersion,p)),g.then(p=>{d&&p.addEventListener("close",()=>d()),u&&p.addEventListener("versionchange",m=>u(m.oldVersion,m.newVersion,m))}).catch(()=>{}),g}var vt=["get","getKey","getAll","getAllKeys","count"],St=["put","add","delete","clear"],oe=new Map;function Ne(t,e){if(!(t instanceof IDBDatabase&&!(e in t)&&typeof e=="string"))return;if(oe.get(e))return oe.get(e);let n=e.replace(/FromIndex$/,""),s=e!==n,u=St.includes(n);if(!(n in(s?IDBIndex:IDBObjectStore).prototype)||!(u||vt.includes(n)))return;let d=async function(h,...g){let p=this.transaction(h,u?"readwrite":"readonly"),m=p.store;return s&&(m=m.index(g.shift())),(await Promise.all([m[n](...g),u&&p.done]))[0]};return oe.set(e,d),d}Re(t=>({...t,get:(e,n,s)=>Ne(e,n)||t.get(e,n,s),has:(e,n)=>!!Ne(e,n)||t.has(e,n)}));var ae=class{constructor(e){this.container=e}getPlatformInfoString(){return this.container.getProviders().map(n=>{if(At(n)){let s=n.getImmediate();return`${s.library}/${s.version}`}else return null}).filter(n=>n).join(" ")}};function At(t){return t.getComponent()?.type==="VERSION"}var ce="@firebase/app",Me="0.16.8";var S=new V("@firebase/app"),Ot="@firebase/app-compat",Dt="@firebase/analytics-compat",Ct="@firebase/analytics",It="@firebase/app-check-compat",xt="@firebase/app-check",Tt="@firebase/auth",Bt="@firebase/auth-compat",Pt="@firebase/crashlytics",Rt="@firebase/database",Nt="@firebase/data-connect",jt="@firebase/database-compat",Mt="@firebase/functions",Lt="@firebase/functions-compat",kt="@firebase/installations",$t="@firebase/installations-compat",Ft="@firebase/messaging",Ht="@firebase/messaging-compat",zt="@firebase/performance",Ut="@firebase/performance-compat",Vt="@firebase/remote-config",Wt="@firebase/remote-config-compat",Gt="@firebase/storage",Jt="@firebase/storage-compat",Kt="@firebase/firestore",Yt="@firebase/ai",qt="@firebase/firestore-compat",Xt="firebase",Zt="13.5.0";var fe="[DEFAULT]",Qt={[ce]:"fire-core",[Ot]:"fire-core-compat",[Ct]:"fire-analytics",[Dt]:"fire-analytics-compat",[xt]:"fire-app-check",[It]:"fire-app-check-compat",[Tt]:"fire-auth",[Bt]:"fire-auth-compat",[Pt]:"fire-cls",[Rt]:"fire-rtdb",[Nt]:"fire-data-connect",[jt]:"fire-rtdb-compat",[Mt]:"fire-fn",[Lt]:"fire-fn-compat",[kt]:"fire-iid",[$t]:"fire-iid-compat",[Ft]:"fire-fcm",[Ht]:"fire-fcm-compat",[zt]:"fire-perf",[Ut]:"fire-perf-compat",[Vt]:"fire-rc",[Wt]:"fire-rc-compat",[Gt]:"fire-gcs",[Jt]:"fire-gcs-compat",[Kt]:"fire-fst",[qt]:"fire-fst-compat",[Yt]:"fire-vertex","fire-js":"fire-js",[Xt]:"fire-js-all"};var J=new Map,en=new Map,le=new Map;function Le(t,e){try{t.container.addComponent(e)}catch(n){S.debug(`Component ${e.name} failed to register with FirebaseApp ${t.name}`,n)}}function ue(t){let e=t.name;if(le.has(e))return S.debug(`There were multiple attempts to register component ${e}.`),!1;le.set(e,t);for(let n of J.values())Le(n,t);for(let n of en.values())Le(n,t);return!0}function Zn(t,e){let n=t.container.getProvider("heartbeat").getImmediate({optional:!0});return n&&n.triggerHeartbeat(),t.container.getProvider(e)}function Qn(t){return t==null?!1:t.settings!==void 0}var tn={"no-app":"No Firebase App '{$appName}' has been created - call initializeApp() first","bad-app-name":"Illegal App name: '{$appName}'","duplicate-app":"Firebase App named '{$appName}' already exists with different {$mismatchedParam}. Existing: '{$oldValue}'. New: '{$newValue}'.","app-deleted":"Firebase App named '{$appName}' already deleted","server-app-deleted":"Firebase Server App has been deleted","no-options":"Need to provide options, when not being deployed to hosting via source.","invalid-app-argument":"firebase.{$appName}() takes either no argument or a Firebase App instance.","invalid-log-argument":"First argument to `onLog` must be null or a function.","idb-open":"Error thrown when opening IndexedDB. Original error: {$originalErrorMessage}.","idb-get":"Error thrown when reading from IndexedDB. Original error: {$originalErrorMessage}.","idb-set":"Error thrown when writing to IndexedDB. Original error: {$originalErrorMessage}.","idb-delete":"Error thrown when deleting from IndexedDB. Original error: {$originalErrorMessage}.","finalization-registry-not-supported":"FirebaseServerApp deleteOnDeref field defined but the JS runtime does not support FinalizationRegistry.","invalid-server-app-environment":"FirebaseServerApp is not for use in browser environments."},A=new j("app","Firebase",tn);var he=class{constructor(e,n,s){this._isDeleted=!1,this._options={...e},this._config={...n},this._name=n.name,this._automaticDataCollectionEnabled=n.automaticDataCollectionEnabled,this._container=s,this.container.addComponent(new T("app",()=>this,"PUBLIC"))}get automaticDataCollectionEnabled(){return this.checkDestroyed(),this._automaticDataCollectionEnabled}set automaticDataCollectionEnabled(e){this.checkDestroyed(),this._automaticDataCollectionEnabled=e}get name(){return this.checkDestroyed(),this._name}get options(){return this.checkDestroyed(),this._options}get config(){return this.checkDestroyed(),this._config}get container(){return this._container}get isDeleted(){return this._isDeleted}set isDeleted(e){this._isDeleted=e}checkDestroyed(){if(this.isDeleted)throw A.create("app-deleted",{appName:this._name})}};var er=Zt;function nn(t,e={}){let n=t;typeof e!="object"&&(e={name:e});let s={name:fe,automaticDataCollectionEnabled:!0,...e},u=s.name;if(typeof u!="string"||!u)throw A.create("bad-app-name",{appName:String(u)});if(n||(n=Z()),!n)throw A.create("no-options");let d=J.get(u);if(d)if(z(n,d.options)){if(z(s,d.config))return d;throw A.create("duplicate-app",{appName:u,mismatchedParam:"config",oldValue:JSON.stringify(d.config),newValue:JSON.stringify(s)})}else throw A.create("duplicate-app",{appName:u,mismatchedParam:"options",oldValue:JSON.stringify(d.options),newValue:JSON.stringify(n)});let h=new U(u);for(let p of le.values())h.addComponent(p);let g=new he(n,s,h);return J.set(u,g),g}function tr(t=fe){let e=J.get(t);if(!e&&t===fe&&Z())return nn();if(!e)throw A.create("no-app",{appName:t});return e}function ie(t,e,n){let s=Qt[t]??t;n&&(s+=`-${n}`);let u=s.match(/\s|\//),d=e.match(/\s|\//);if(u||d){let h=[`Unable to register library "${s}" with version "${e}":`];u&&h.push(`library name "${s}" contains illegal characters (whitespace or "/")`),u&&d&&h.push("and"),d&&h.push(`version name "${e}" contains illegal characters (whitespace or "/")`),S.warn(h.join(" "));return}ue(new T(`${s}-version`,()=>({library:s,version:e}),"VERSION"))}var rn="firebase-heartbeat-database",on=1,M="firebase-heartbeat-store",se=null;function He(){return se||(se=je(rn,on,{upgrade:(t,e)=>{switch(e){case 0:try{t.createObjectStore(M)}catch(n){console.warn(n)}}}}).catch(t=>{throw A.create("idb-open",{originalErrorMessage:t.message})})),se}async function sn(t){try{let n=(await He()).transaction(M),s=await n.objectStore(M).get(ze(t));return await n.done,s}catch(e){if(e instanceof I)S.warn(e.message);else{let n=A.create("idb-get",{originalErrorMessage:e?.message});S.warn(n.message)}}}async function ke(t,e){try{let s=(await He()).transaction(M,"readwrite");await s.objectStore(M).put(e,ze(t)),await s.done}catch(n){if(n instanceof I)S.warn(n.message);else{let s=A.create("idb-set",{originalErrorMessage:n?.message});S.warn(s.message)}}}function ze(t){return`${t.name}!${t.options.appId}`}var an=1024,cn=30,de=class{constructor(e){this.container=e,this._heartbeatsCache=null;let n=this.container.getProvider("app").getImmediate();this._storage=new pe(n),this._heartbeatsCachePromise=this._storage.read().then(s=>(this._heartbeatsCache=s,s))}async triggerHeartbeat(){try{let n=this.container.getProvider("platform-logger").getImmediate().getPlatformInfoString(),s=$e();if(this._heartbeatsCache?.heartbeats==null&&(this._heartbeatsCache=await this._heartbeatsCachePromise,this._heartbeatsCache?.heartbeats==null)||this._heartbeatsCache.lastSentHeartbeatDate===s||this._heartbeatsCache.heartbeats.some(u=>u.date===s))return;if(this._heartbeatsCache.heartbeats.push({date:s,agent:n}),this._heartbeatsCache.heartbeats.length>cn){let u=ln(this._heartbeatsCache.heartbeats);this._heartbeatsCache.heartbeats.splice(u,1)}return this._storage.overwrite(this._heartbeatsCache)}catch(e){S.warn(e)}}async getHeartbeatsHeader(){try{if(this._heartbeatsCache===null&&await this._heartbeatsCachePromise,this._heartbeatsCache?.heartbeats==null||this._heartbeatsCache.heartbeats.length===0)return"";let e=$e(),{heartbeatsToSend:n,unsentEntries:s}=fn(this._heartbeatsCache.heartbeats),u=N(JSON.stringify({version:2,heartbeats:n}));return this._heartbeatsCache.lastSentHeartbeatDate=e,s.length>0?(this._heartbeatsCache.heartbeats=s,await this._storage.overwrite(this._heartbeatsCache)):(this._heartbeatsCache.heartbeats=[],this._storage.overwrite(this._heartbeatsCache)),u}catch(e){return S.warn(e),""}}};function $e(){return new Date().toISOString().substring(0,10)}function fn(t,e=an){let n=[],s=t.slice();for(let u of t){let d=n.find(h=>h.agent===u.agent);if(d){if(d.dates.push(u.date),Fe(n)>e){d.dates.pop();break}}else if(n.push({agent:u.agent,dates:[u.date]}),Fe(n)>e){n.pop();break}s=s.slice(1)}return{heartbeatsToSend:n,unsentEntries:s}}var pe=class{constructor(e){this.app=e,this._canUseIndexedDBPromise=this.runIndexedDBEnvironmentCheck()}async runIndexedDBEnvironmentCheck(){return Oe()?De().then(()=>!0).catch(()=>!1):!1}async read(){if(await this._canUseIndexedDBPromise){let n=await sn(this.app);return n?.heartbeats?n:{heartbeats:[]}}else return{heartbeats:[]}}async overwrite(e){if(await this._canUseIndexedDBPromise){let s=await this.read();return ke(this.app,{lastSentHeartbeatDate:e.lastSentHeartbeatDate??s.lastSentHeartbeatDate,heartbeats:e.heartbeats})}else return}async add(e){if(await this._canUseIndexedDBPromise){let s=await this.read();return ke(this.app,{lastSentHeartbeatDate:e.lastSentHeartbeatDate??s.lastSentHeartbeatDate,heartbeats:[...s.heartbeats,...e.heartbeats]})}else return}};function Fe(t){return N(JSON.stringify({version:2,heartbeats:t})).length}function ln(t){if(t.length===0)return-1;let e=0,n=t[0].date;for(let s=1;s<t.length;s++)t[s].date<n&&(n=t[s].date,e=s);return e}function un(t){ue(new T("platform-logger",e=>new ae(e),"PRIVATE")),ue(new T("heartbeat",e=>new de(e),"PRIVATE")),ie(ce,Me,t),ie(ce,Me,"esm2020"),ie("fire-js","")}var ge="firebase-js-sdk-policy",hn=["https://www.googletagmanager.com/gtag/js","https://apis.google.com/js/api.js","https://www.google.com/recaptcha/api.js","https://www.google.com/recaptcha/enterprise.js"],G,Ue=!1;function Ve(t){if(!hn.some(n=>t.startsWith(n)&&(t.length===n.length||t.charAt(n.length)==="?")))throw new TypeError(`Firebase: Refusing to load untrusted script URL: ${t}`);return t}function dn(){if(G===void 0){G=null;let t=typeof window<"u"?window.trustedTypes:void 0;if(t?.createPolicy)try{G=t.createPolicy(ge,{createScriptURL:Ve})}catch{Ue=!0}}return G}function nr(t,e){Ve(e);let n=dn();if(n){t.src=n.createScriptURL(e);return}try{t.src=e}catch(s){throw Ue&&S.error(`Unable to load ${e} because this page requires Trusted Types for scripts but does not allow the "${ge}" Trusted Types policy. To fix this, add "${ge}" to the trusted-types directive of the page's Content-Security-Policy.`),s}}un("");var We=typeof globalThis<"u"?globalThis:typeof window<"u"?window:typeof global<"u"?global:typeof self<"u"?self:{},Ge={};var pn,gn;(function(){var t;function e(a,r){function i(){}i.prototype=r.prototype,a.F=r.prototype,a.prototype=new i,a.prototype.constructor=a,a.D=function(f,c,l){for(var o=Array(arguments.length-2),C=2;C<arguments.length;C++)o[C-2]=arguments[C];return r.prototype[c].apply(f,o)}}function n(){this.blockSize=-1}function s(){this.blockSize=-1,this.blockSize=64,this.g=Array(4),this.C=Array(this.blockSize),this.o=this.h=0,this.u()}e(s,n),s.prototype.u=function(){this.g[0]=1732584193,this.g[1]=4023233417,this.g[2]=2562383102,this.g[3]=271733878,this.o=this.h=0};function u(a,r,i){i||(i=0);let f=Array(16);if(typeof r=="string")for(var c=0;c<16;++c)f[c]=r.charCodeAt(i++)|r.charCodeAt(i++)<<8|r.charCodeAt(i++)<<16|r.charCodeAt(i++)<<24;else for(c=0;c<16;++c)f[c]=r[i++]|r[i++]<<8|r[i++]<<16|r[i++]<<24;r=a.g[0],i=a.g[1],c=a.g[2];let l=a.g[3],o;o=r+(l^i&(c^l))+f[0]+3614090360&4294967295,r=i+(o<<7&4294967295|o>>>25),o=l+(c^r&(i^c))+f[1]+3905402710&4294967295,l=r+(o<<12&4294967295|o>>>20),o=c+(i^l&(r^i))+f[2]+606105819&4294967295,c=l+(o<<17&4294967295|o>>>15),o=i+(r^c&(l^r))+f[3]+3250441966&4294967295,i=c+(o<<22&4294967295|o>>>10),o=r+(l^i&(c^l))+f[4]+4118548399&4294967295,r=i+(o<<7&4294967295|o>>>25),o=l+(c^r&(i^c))+f[5]+1200080426&4294967295,l=r+(o<<12&4294967295|o>>>20),o=c+(i^l&(r^i))+f[6]+2821735955&4294967295,c=l+(o<<17&4294967295|o>>>15),o=i+(r^c&(l^r))+f[7]+4249261313&4294967295,i=c+(o<<22&4294967295|o>>>10),o=r+(l^i&(c^l))+f[8]+1770035416&4294967295,r=i+(o<<7&4294967295|o>>>25),o=l+(c^r&(i^c))+f[9]+2336552879&4294967295,l=r+(o<<12&4294967295|o>>>20),o=c+(i^l&(r^i))+f[10]+4294925233&4294967295,c=l+(o<<17&4294967295|o>>>15),o=i+(r^c&(l^r))+f[11]+2304563134&4294967295,i=c+(o<<22&4294967295|o>>>10),o=r+(l^i&(c^l))+f[12]+1804603682&4294967295,r=i+(o<<7&4294967295|o>>>25),o=l+(c^r&(i^c))+f[13]+4254626195&4294967295,l=r+(o<<12&4294967295|o>>>20),o=c+(i^l&(r^i))+f[14]+2792965006&4294967295,c=l+(o<<17&4294967295|o>>>15),o=i+(r^c&(l^r))+f[15]+1236535329&4294967295,i=c+(o<<22&4294967295|o>>>10),o=r+(c^l&(i^c))+f[1]+4129170786&4294967295,r=i+(o<<5&4294967295|o>>>27),o=l+(i^c&(r^i))+f[6]+3225465664&4294967295,l=r+(o<<9&4294967295|o>>>23),o=c+(r^i&(l^r))+f[11]+643717713&4294967295,c=l+(o<<14&4294967295|o>>>18),o=i+(l^r&(c^l))+f[0]+3921069994&4294967295,i=c+(o<<20&4294967295|o>>>12),o=r+(c^l&(i^c))+f[5]+3593408605&4294967295,r=i+(o<<5&4294967295|o>>>27),o=l+(i^c&(r^i))+f[10]+38016083&4294967295,l=r+(o<<9&4294967295|o>>>23),o=c+(r^i&(l^r))+f[15]+3634488961&4294967295,c=l+(o<<14&4294967295|o>>>18),o=i+(l^r&(c^l))+f[4]+3889429448&4294967295,i=c+(o<<20&4294967295|o>>>12),o=r+(c^l&(i^c))+f[9]+568446438&4294967295,r=i+(o<<5&4294967295|o>>>27),o=l+(i^c&(r^i))+f[14]+3275163606&4294967295,l=r+(o<<9&4294967295|o>>>23),o=c+(r^i&(l^r))+f[3]+4107603335&4294967295,c=l+(o<<14&4294967295|o>>>18),o=i+(l^r&(c^l))+f[8]+1163531501&4294967295,i=c+(o<<20&4294967295|o>>>12),o=r+(c^l&(i^c))+f[13]+2850285829&4294967295,r=i+(o<<5&4294967295|o>>>27),o=l+(i^c&(r^i))+f[2]+4243563512&4294967295,l=r+(o<<9&4294967295|o>>>23),o=c+(r^i&(l^r))+f[7]+1735328473&4294967295,c=l+(o<<14&4294967295|o>>>18),o=i+(l^r&(c^l))+f[12]+2368359562&4294967295,i=c+(o<<20&4294967295|o>>>12),o=r+(i^c^l)+f[5]+4294588738&4294967295,r=i+(o<<4&4294967295|o>>>28),o=l+(r^i^c)+f[8]+2272392833&4294967295,l=r+(o<<11&4294967295|o>>>21),o=c+(l^r^i)+f[11]+1839030562&4294967295,c=l+(o<<16&4294967295|o>>>16),o=i+(c^l^r)+f[14]+4259657740&4294967295,i=c+(o<<23&4294967295|o>>>9),o=r+(i^c^l)+f[1]+2763975236&4294967295,r=i+(o<<4&4294967295|o>>>28),o=l+(r^i^c)+f[4]+1272893353&4294967295,l=r+(o<<11&4294967295|o>>>21),o=c+(l^r^i)+f[7]+4139469664&4294967295,c=l+(o<<16&4294967295|o>>>16),o=i+(c^l^r)+f[10]+3200236656&4294967295,i=c+(o<<23&4294967295|o>>>9),o=r+(i^c^l)+f[13]+681279174&4294967295,r=i+(o<<4&4294967295|o>>>28),o=l+(r^i^c)+f[0]+3936430074&4294967295,l=r+(o<<11&4294967295|o>>>21),o=c+(l^r^i)+f[3]+3572445317&4294967295,c=l+(o<<16&4294967295|o>>>16),o=i+(c^l^r)+f[6]+76029189&4294967295,i=c+(o<<23&4294967295|o>>>9),o=r+(i^c^l)+f[9]+3654602809&4294967295,r=i+(o<<4&4294967295|o>>>28),o=l+(r^i^c)+f[12]+3873151461&4294967295,l=r+(o<<11&4294967295|o>>>21),o=c+(l^r^i)+f[15]+530742520&4294967295,c=l+(o<<16&4294967295|o>>>16),o=i+(c^l^r)+f[2]+3299628645&4294967295,i=c+(o<<23&4294967295|o>>>9),o=r+(c^(i|~l))+f[0]+4096336452&4294967295,r=i+(o<<6&4294967295|o>>>26),o=l+(i^(r|~c))+f[7]+1126891415&4294967295,l=r+(o<<10&4294967295|o>>>22),o=c+(r^(l|~i))+f[14]+2878612391&4294967295,c=l+(o<<15&4294967295|o>>>17),o=i+(l^(c|~r))+f[5]+4237533241&4294967295,i=c+(o<<21&4294967295|o>>>11),o=r+(c^(i|~l))+f[12]+1700485571&4294967295,r=i+(o<<6&4294967295|o>>>26),o=l+(i^(r|~c))+f[3]+2399980690&4294967295,l=r+(o<<10&4294967295|o>>>22),o=c+(r^(l|~i))+f[10]+4293915773&4294967295,c=l+(o<<15&4294967295|o>>>17),o=i+(l^(c|~r))+f[1]+2240044497&4294967295,i=c+(o<<21&4294967295|o>>>11),o=r+(c^(i|~l))+f[8]+1873313359&4294967295,r=i+(o<<6&4294967295|o>>>26),o=l+(i^(r|~c))+f[15]+4264355552&4294967295,l=r+(o<<10&4294967295|o>>>22),o=c+(r^(l|~i))+f[6]+2734768916&4294967295,c=l+(o<<15&4294967295|o>>>17),o=i+(l^(c|~r))+f[13]+1309151649&4294967295,i=c+(o<<21&4294967295|o>>>11),o=r+(c^(i|~l))+f[4]+4149444226&4294967295,r=i+(o<<6&4294967295|o>>>26),o=l+(i^(r|~c))+f[11]+3174756917&4294967295,l=r+(o<<10&4294967295|o>>>22),o=c+(r^(l|~i))+f[2]+718787259&4294967295,c=l+(o<<15&4294967295|o>>>17),o=i+(l^(c|~r))+f[9]+3951481745&4294967295,a.g[0]=a.g[0]+r&4294967295,a.g[1]=a.g[1]+(c+(o<<21&4294967295|o>>>11))&4294967295,a.g[2]=a.g[2]+c&4294967295,a.g[3]=a.g[3]+l&4294967295}s.prototype.v=function(a,r){r===void 0&&(r=a.length);let i=r-this.blockSize,f=this.C,c=this.h,l=0;for(;l<r;){if(c==0)for(;l<=i;)u(this,a,l),l+=this.blockSize;if(typeof a=="string"){for(;l<r;)if(f[c++]=a.charCodeAt(l++),c==this.blockSize){u(this,f),c=0;break}}else for(;l<r;)if(f[c++]=a[l++],c==this.blockSize){u(this,f),c=0;break}}this.h=c,this.o+=r},s.prototype.A=function(){var a=Array((this.h<56?this.blockSize:this.blockSize*2)-this.h);a[0]=128;for(var r=1;r<a.length-8;++r)a[r]=0;r=this.o*8;for(var i=a.length-8;i<a.length;++i)a[i]=r&255,r/=256;for(this.v(a),a=Array(16),r=0,i=0;i<4;++i)for(let f=0;f<32;f+=8)a[r++]=this.g[i]>>>f&255;return a};function d(a,r){var i=g;return Object.prototype.hasOwnProperty.call(i,a)?i[a]:i[a]=r(a)}function h(a,r){this.h=r;let i=[],f=!0;for(let c=a.length-1;c>=0;c--){let l=a[c]|0;f&&l==r||(i[c]=l,f=!1)}this.g=i}var g={};function p(a){return-128<=a&&a<128?d(a,function(r){return new h([r|0],r<0?-1:0)}):new h([a|0],a<0?-1:0)}function m(a){if(isNaN(a)||!isFinite(a))return _;if(a<0)return y(m(-a));let r=[],i=1;for(let f=0;a>=i;f++)r[f]=a/i|0,i*=4294967296;return new h(r,0)}function P(a,r){if(a.length==0)throw Error("number format error: empty string");if(r=r||10,r<2||36<r)throw Error("radix out of range: "+r);if(a.charAt(0)=="-")return y(P(a.substring(1),r));if(a.indexOf("-")>=0)throw Error('number format error: interior "-" character');let i=m(Math.pow(r,8)),f=_;for(let l=0;l<a.length;l+=8){var c=Math.min(8,a.length-l);let o=parseInt(a.substring(l,l+c),r);c<8?(c=m(Math.pow(r,c)),f=f.j(c).add(m(o))):(f=f.j(i),f=f.add(m(o)))}return f}var _=p(0),O=p(1),D=p(16777216);t=h.prototype,t.m=function(){if(w(this))return-y(this).m();let a=0,r=1;for(let i=0;i<this.g.length;i++){let f=this.i(i);a+=(f>=0?f:4294967296+f)*r,r*=4294967296}return a},t.toString=function(a){if(a=a||10,a<2||36<a)throw Error("radix out of range: "+a);if(E(this))return"0";if(w(this))return"-"+y(this).toString(a);let r=m(Math.pow(a,6));var i=this;let f="";for(;;){let c=$(i,r).g;i=L(i,c.j(r));let l=((i.g.length>0?i.g[0]:i.h)>>>0).toString(a);if(i=c,E(i))return l+f;for(;l.length<6;)l="0"+l;f=l+f}},t.i=function(a){return a<0?0:a<this.g.length?this.g[a]:this.h};function E(a){if(a.h!=0)return!1;for(let r=0;r<a.g.length;r++)if(a.g[r]!=0)return!1;return!0}function w(a){return a.h==-1}t.l=function(a){return a=L(this,a),w(a)?-1:E(a)?0:1};function y(a){let r=a.g.length,i=[];for(let f=0;f<r;f++)i[f]=~a.g[f];return new h(i,~a.h).add(O)}t.abs=function(){return w(this)?y(this):this},t.add=function(a){let r=Math.max(this.g.length,a.g.length),i=[],f=0;for(let c=0;c<=r;c++){let l=f+(this.i(c)&65535)+(a.i(c)&65535),o=(l>>>16)+(this.i(c)>>>16)+(a.i(c)>>>16);f=o>>>16,l&=65535,o&=65535,i[c]=o<<16|l}return new h(i,i[i.length-1]&-2147483648?-1:0)};function L(a,r){return a.add(y(r))}t.j=function(a){if(E(this)||E(a))return _;if(w(this))return w(a)?y(this).j(y(a)):y(y(this).j(a));if(w(a))return y(this.j(y(a)));if(this.l(D)<0&&a.l(D)<0)return m(this.m()*a.m());let r=this.g.length+a.g.length,i=[];for(var f=0;f<2*r;f++)i[f]=0;for(f=0;f<this.g.length;f++)for(let c=0;c<a.g.length;c++){let l=this.i(f)>>>16,o=this.i(f)&65535,C=a.i(c)>>>16,be=a.i(c)&65535;i[2*f+2*c]+=o*be,k(i,2*f+2*c),i[2*f+2*c+1]+=l*be,k(i,2*f+2*c+1),i[2*f+2*c+1]+=o*C,k(i,2*f+2*c+1),i[2*f+2*c+2]+=l*C,k(i,2*f+2*c+2)}for(a=0;a<r;a++)i[a]=i[2*a+1]<<16|i[2*a];for(a=r;a<2*r;a++)i[a]=0;return new h(i,0)};function k(a,r){for(;(a[r]&65535)!=a[r];)a[r+1]+=a[r]>>>16,a[r]&=65535,r++}function R(a,r){this.g=a,this.h=r}function $(a,r){if(E(r))throw Error("division by zero");if(E(a))return new R(_,_);if(w(a))return r=$(y(a),r),new R(y(r.g),y(r.h));if(w(r))return r=$(a,y(r)),new R(y(r.g),r.h);if(a.g.length>30){if(w(a)||w(r))throw Error("slowDivide_ only works with positive integers.");for(var i=O,f=r;f.l(a)<=0;)i=me(i),f=me(f);var c=B(i,1),l=B(f,1);for(f=B(f,2),i=B(i,2);!E(f);){var o=l.add(f);o.l(a)<=0&&(c=c.add(i),l=o),f=B(f,1),i=B(i,1)}return r=L(a,c.j(r)),new R(c,r)}for(c=_;a.l(r)>=0;){for(i=Math.max(1,Math.floor(a.m()/r.m())),f=Math.ceil(Math.log(i)/Math.LN2),f=f<=48?1:Math.pow(2,f-48),l=m(i),o=l.j(r);w(o)||o.l(a)>0;)i-=f,l=m(i),o=l.j(r);E(l)&&(l=O),c=c.add(l),a=L(a,o)}return new R(c,a)}t.B=function(a){return $(this,a).h},t.and=function(a){let r=Math.max(this.g.length,a.g.length),i=[];for(let f=0;f<r;f++)i[f]=this.i(f)&a.i(f);return new h(i,this.h&a.h)},t.or=function(a){let r=Math.max(this.g.length,a.g.length),i=[];for(let f=0;f<r;f++)i[f]=this.i(f)|a.i(f);return new h(i,this.h|a.h)},t.xor=function(a){let r=Math.max(this.g.length,a.g.length),i=[];for(let f=0;f<r;f++)i[f]=this.i(f)^a.i(f);return new h(i,this.h^a.h)};function me(a){let r=a.g.length+1,i=[];for(let f=0;f<r;f++)i[f]=a.i(f)<<1|a.i(f-1)>>>31;return new h(i,a.h)}function B(a,r){let i=r>>5;r%=32;let f=a.g.length-i,c=[];for(let l=0;l<f;l++)c[l]=r>0?a.i(l+i)>>>r|a.i(l+i+1)<<32-r:a.i(l+i);return new h(c,a.h)}s.prototype.digest=s.prototype.A,s.prototype.reset=s.prototype.u,s.prototype.update=s.prototype.v,gn=Ge.Md5=s,h.prototype.add=h.prototype.add,h.prototype.multiply=h.prototype.j,h.prototype.modulo=h.prototype.B,h.prototype.compare=h.prototype.l,h.prototype.toNumber=h.prototype.m,h.prototype.toString=h.prototype.toString,h.prototype.getBits=h.prototype.i,h.fromNumber=m,h.fromString=P,pn=Ge.Integer=h}).apply(typeof We<"u"?We:typeof self<"u"?self:typeof window<"u"?window:{});function sr(t,e,n,s){if(n==="a"&&!s)throw new TypeError("Private accessor was defined without a getter");if(typeof e=="function"?t!==e||!s:!e.has(t))throw new TypeError("Cannot read private member from an object whose class did not declare it");return n==="m"?s:n==="a"?s.call(t):s?s.value:e.get(t)}export{Se as a,rt as b,yn as c,_n as d,F as e,wn as f,Ae as g,En as h,vn as i,Sn as j,An as k,On as l,Dn as m,I as n,j as o,Cn as p,z as q,In as r,xn as s,Tn as t,Bn as u,Rn as v,Nn as w,jn as x,T as y,b as z,V as A,ue as B,Zn as C,Qn as D,er as E,nn as F,tr as G,ie as H,nr as I,pn as J,gn as K,sr as L};
/*! Bundled license information:

@firebase/util/dist/index.esm.js:
@firebase/util/dist/index.esm.js:
@firebase/util/dist/index.esm.js:
@firebase/util/dist/index.esm.js:
@firebase/util/dist/index.esm.js:
@firebase/util/dist/index.esm.js:
@firebase/util/dist/index.esm.js:
@firebase/util/dist/index.esm.js:
@firebase/util/dist/index.esm.js:
@firebase/logger/dist/esm/index.esm.js:
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/util/dist/index.esm.js:
  (**
   * @license
   * Copyright 2022 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2021 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/util/dist/index.esm.js:
  (**
   * @license
   * Copyright 2022 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/util/dist/index.esm.js:
@firebase/component/dist/esm/index.esm.js:
@firebase/app/dist/esm/index.esm.js:
@firebase/app/dist/esm/index.esm.js:
  (**
   * @license
   * Copyright 2019 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/util/dist/index.esm.js:
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/util/dist/index.esm.js:
  (**
   * @license
   * Copyright 2021 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2025 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/app/dist/esm/index.esm.js:
  (**
   * @license
   * Copyright 2019 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2023 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/app/dist/esm/index.esm.js:
  (**
   * @license
   * Copyright 2021 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2019 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2026 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/webchannel-wrapper/dist/bloom-blob/esm/bloom_blob_es2018.js:
  (** @license
  Copyright The Closure Library Authors.
  SPDX-License-Identifier: Apache-2.0
  *)
  (** @license
  
   Copyright The Closure Library Authors.
   SPDX-License-Identifier: Apache-2.0
  *)
*/
