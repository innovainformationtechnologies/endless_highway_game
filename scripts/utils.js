let config

function getCallerLine() {
  const err = new Error();
  const stackLines = err.stack.split('\n');
  // stackLines[0] is "Error"
  // stackLines[1] is the current function (getCallerLine)
  // stackLines[2] is the calling function
  const callerLine = stackLines[2];
  return callerLine;
}

function debugLog(message,caller){
    if (config.debug)
        console.log(caller+": "+message+"\n"+getCallerLine())
}

async function fetchJSON(url, callback=()=>{}){
    let res = await fetch(url)
    let json = await res.json()
    return json    
}

(async function(){
    config = await fetchJSON("./static/data/config.json", ()=>{debugLog(config, "utils")})
})()

