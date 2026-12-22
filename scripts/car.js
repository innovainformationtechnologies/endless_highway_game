const proximityBoxSize = { x: 6, y: 1, z: 7 }; // lane width, height, forward/back
const scrapeBoxSize = { x: 3, y: 1, z: 3}; // scrape box size
let scrapeBoxOffsetZ = .5; // scrape box offset


class Car {
    constructor(name = "", update = () => { }, audio = () => { }, visual, options = { color: 0xaaaaaa, "stats": { weight: 40, power: 55, durability: 15, size: 50, friction: 0.5 } }) {
        this.name = name ?? "Car" + Math.floor(Math.random() * 9999 + 1111)
        this.options = options;
        this.state = Object.create(options);
        this.updateFunc = update;
        this.audio = audio;
        this.visual = visual
        this.color = this.options.color
        // console.log(this.name, this.options)
        console.log(this.name + "'s stats", this.options.stats, )
        if (this.options.id) {
            // asset manager load model
            this.mesh = this.visual.getModel(this.options)
            console.log(this.name + "'s mesh: ", this.mesh)
        } else {
            debugLog("Getting box mesh", this.name)
            this.mesh = this.visual.getBox(this.options.stats.size, this.color)
        }
        console.log(this.name + "'s car",this.mesh)
        this.mesh.position.y = 0.25;

    }

    update(delta) {
        this.updateFunc(this, delta);
        // console.log(this.name, this.mesh.position, this.state)
    }

    updateAudio() {
        this.audio(this)
    }

    reset() {
        this.state.durability = this.options.stats.durability;
        this.state.crashed = false
        this.state.scraped = false
        this.state.passed = false
    }

    setPosition(x, z) {
        this.mesh.position.x = x ?? 0;
        this.mesh.position.y = 0;
        this.mesh.position.z = z ?? 0;
    }

    setMomentumX(x) {
        this.state.momentumX = x ?? 0;
    }

    accel() {
        this.state.speed += (this.state.power / this.state.weight)
    }
    brake() {
        this.state.speed *= .9
    }
    move(delta, speed) {
        let new_pos = speed * delta
        // debugLog("moving " + new_pos, this.name);
        this.mesh.position.z += new_pos;
    }

    getBoundingBox() {
        const box = new this.visual.THREE.Box3();
        let position = this.mesh.position
        let unit_size = (this.options.stats.size * .01)
        let width = unit_size * 2
        let height = unit_size
        let depth = unit_size * 4

        // console.log(this.name, position, width, height, depth)

        box.setFromCenterAndSize(
            position,
            new this.visual.THREE.Vector3(width, height, depth)
        );
        return box;
    }

    getProximityBox() {
        const box = new this.visual.THREE.Box3();
        let position = this.mesh.position.clone();
        // position.setY(1);
        let unit_size = (this.options.stats.size*.01)
        position.setY(unit_size*scrapeBoxSize.y ?? 0)
        let width = unit_size*proximityBoxSize.x ?? 0
        let height = unit_size*proximityBoxSize.y ?? 0
        let depth = unit_size*proximityBoxSize.z ?? 0
        
        // console.log("prox box", width, height, depth)

        box.setFromCenterAndSize(
            position,
            new this.visual.THREE.Vector3(width, height, depth)
        );
        return box;
    }

    getScrapeBox() {
        const box = new this.visual.THREE.Box3();
        let center = this.mesh.position.clone();
        // debugLog(scrapeBoxOffsetZ, "get scrape box");
        center.setZ(scrapeBoxOffsetZ ?? 0)
        let unit_size = (this.options.stats.size*.01)
        center.setY(unit_size*scrapeBoxSize.y ?? 0)
        let width = unit_size*scrapeBoxSize.x ?? 0
        let height = unit_size*scrapeBoxSize.y ?? 0
        let depth = unit_size*scrapeBoxSize.z ?? 0
        // console.log("scrape box", center)
        let size = new this.visual.THREE.Vector3(width, height, depth);
        box.setFromCenterAndSize(center, size)
        return box;
    }
}

class CarManager {
    constructor() {
        let cars = []
    }
    async loadCarPrototypes(url, el) {
        el.innerHTML = "Loading: Cars"
        let res = await fetch(url)
        let carList = await res.json()
        this.cars = carList.cars
        debugLog(this.cars, "Car Manager")
    }
    getCar(name) {
        for (let c in this.cars) {
            debugLog(this.cars[c].id, "Car Manager")
            if (this.cars[c].id == name)
                return this.cars[c]

        }
    }
}