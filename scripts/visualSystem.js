// visualSystem.js
class VisualSystem {
  constructor() {
    this.models = {}
    this.textures = {}
    this.THREE
    this.scene
    this.camera
    this.renderer
  }
  async initThreeJS(baseFov) {
    if (!this.THREE || !this.OrbitControls || !this.GLTFLoader) {
      await import("https://cdn.skypack.dev/three@0.129.0/build/three.module.js").then(THREEJS => {
          this.THREE = THREEJS
      })
      await import("https://cdn.skypack.dev/three@0.129.0/examples/jsm/controls/OrbitControls.js").then(Orbit => {
          this.Orbit = Orbit
      })
      await import("https://cdn.skypack.dev/three@0.129.0/examples/jsm/loaders/GLTFLoader.js").then(GLTF => {
          this.loader = new GLTF.GLTFLoader()
      })
      this.scene = new this.THREE.Scene();
      this.renderer = new this.THREE.WebGLRenderer({ antialias: true });
      this.camera = new this.THREE.PerspectiveCamera(baseFov, window.innerWidth / window.innerHeight, 0.1, 3000);
      document.body.appendChild(this.renderer.domElement);
    }
  }

  async loadModels(url, el){
    el.innerHTML = "Fetching: model asset schema"
    const res = await fetch(url);
    el.innerHTML = "Parsing: model asset schema"
    let assets = await res.json().catch(e=>{
      el.innerHTML = e
    });
    el.innerHTML = "Calculating: model asset payload size " + assets.audio.length
    let assetLen = assets.models.length
    let counter = 0
    el.innerHTML = "Loading: model assets"
    for (let a in assets.models){
      counter += 1
      el.innerHTML = "Loading: model asset " + counter + " of " + assetLen
      debugLog(assets.models[a].name, "Visual System: loading model asset")
      let success = await this.loadModel(assets.models[a].name,assets.models[a].path)
      if (!success){
        console.error(error)
        counter -= 1
      }
    }
    if (assetLen - counter > 0){
      debugLog("Loading complete: missed " + (assetLen - counter) + " assets", "Visual System")
    } else {
      debugLog("Loading complete: all visual assets loaded", "Visual System")
    }
  }

  async loadTextures(url, el){
    el.innerHTML = "Fetching: model asset schema"
    const res = await fetch(url);
    el.innerHTML = "Parsing: model asset schema"
    let assets = await res.json().catch(e=>{
      el.innerHTML = e
    });
    el.innerHTML = "Calculating: model asset payload size " + assets.audio.length
    let assetLen = assets.models.length
    let counter = 0
    el.innerHTML = "Loading: model assets"
    for (let a in assets.models){
      counter += 1
      el.innerHTML = "Loading: model asset " + counter + " of " + assetLen
      debugLog(assets.models[a], "Visual System")
      let success = await this.loadSound(assets.models[a].name,assets.models[a].path)
      if (!success){
        console.error(error)
        counter -= 1
      }
    }
    if (assetLen - counter > 0){
      debugLog("Loading complete: missed " + (assetLen - counter) + " assets", "Visual System")
    } else {
      debugLog("Loading complete: all audio assets loaded", "Visual System")
    }
  }

  // Load a 3d file
  async loadModel(name, url) {
    if (!this.loader) return "ERROR: GLTFLoader not initialized"
    let error = null
    const res = await fetch(url).catch((e)=>{error = e});
    if (error) return e
    let model = await this.loader.loadAsync(url)
    this.models[name] = model.scene
    debugLog(name, "Visual System: added model")
    console.log(this.models)
    return true
  }

  getModel(car) {
    let model
    try {
      model = this.models[car.id]
      console.log("Getting Model ", car.id, model, model?.isGroup, model?.isObject3D, model?.clone())
      return model.clone()
    } catch (e) {
      console.log(e.message, e.stack, car.id, model)
    }
    
  }

  getBox(size, color){
    let size_unit = size * 0.01
    let width = size_unit * 2
    let height = size_unit
    let depth = size_unit * 4
    // alert(width, height, depth)
    let mesh = new this.THREE.Mesh(
        new this.THREE.BoxGeometry(width, height, depth),
        new this.THREE.MeshStandardMaterial({ color: color })
    );
    return mesh
  }
}