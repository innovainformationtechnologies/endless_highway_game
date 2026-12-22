// audioSystem.js
class AudioSystem {
  constructor() {
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.buffers = {}; // store loaded audio buffers
    this.loops = {};   // store currently playing loops
  }

  async loadSounds(url, el){
    el.innerHTML = "Fetching: audio asset schema"
    const res = await fetch(url);
    el.innerHTML = "Parsing: audio asset schema"
    let assets = await res.json().catch(e=>{
      el.innerHTML = e
    });
    el.innerHTML = "Calculating: audio asset payload size " + assets.audio.length
    let assetLen = assets.audio.length
    let counter = 0
    el.innerHTML = "Loading: audio assets"
    for (let a in assets.audio){
      counter += 1
      el.innerHTML = "Loading: audio asset " + counter + " of " + assetLen
      debugLog(assets.audio[a].name, "Audio System")
      let success = await this.loadSound(assets.audio[a].name,assets.audio[a].path)
      if (!success){
        console.error(error)
        counter -= 1
      }
    }
    if (assetLen - counter > 0){
      debugLog("Loading complete: missed " + (assetLen - counter) + " assets", "Audio System")
    } else {
      debugLog("Loading complete: all audio assets loaded", "Audio System")
    }
  }

  // Load a sound file
  async loadSound(name, url) {
    let error = null
    const res = await fetch(url).catch((e)=>{error = e});
    if (error) return e
    const arrayBuffer = await res.arrayBuffer();
    this.buffers[name] = await this.ctx.decodeAudioData(arrayBuffer);
    return true
  }

  // Play a one-shot sound
  playOneShot(name, volume = 1.0, pitch, pan=0) {
    // debugLog("Playing Sound: " + name)
    if (!this.buffers[name]) return;
    const source = this.ctx.createBufferSource();
    source.buffer = this.buffers[name];

    const gainNode = this.ctx.createGain();
    gainNode.gain.value = volume;
    gainNode.pan = pan

    source.connect(gainNode).connect(this.ctx.destination);
    source.start(0);
  }

  // Play a looping sound
  playLoop(name, volume = 1.0, pan=0, loopId = null) {
    // debugLog("Playing loop: " + name)
    if (!this.buffers[name]) return;
    const source = this.ctx.createBufferSource();
    source.buffer = this.buffers[name];
    source.loop = true;

    const gainNode = this.ctx.createGain();
    gainNode.gain.value = volume;

    source.connect(gainNode).connect(this.ctx.destination);
    source.start(0);

    if (loopId) this.loops[loopId] = { source, gainNode };
    return source;
  }

  // Stop a looping sound
  stopLoop(loopId) {
    if (this.loops[loopId]) {
      this.loops[loopId].source.stop();
      delete this.loops[loopId];
    }
  }

  // Adjust volume of a loop
  setLoopVolume(loopId, volume) {
    if (this.loops[loopId]) this.loops[loopId].gainNode.gain.value = volume;
  }
}