
let config
let three, camera, renderer;
let audio
let visual
let carManager
let scene = [];
let player;
let laneX = [-4, -2, 0, 2, 4];
let currentLane = 1;
let fricOffset = .3
let activeObstacles = [];
let score = 0;
let scrapes = 0;
let gameOver = false;
let paused = true;
let tokens = localStorage.getItem("tokens") ? Number(localStorage.getItem("tokens")) : 25
let run_distance = 0;
let maxTrafficSpacing = 20
let minTrafficSpacing = 4
let trafficDensity = 5
let spawnDist = 100
let spawnChance = 2

// Speeds
let baseSpeed = 1.0;
let baseFov = 40;
let cameraPos = { x: 0, y: 3, z: 10 }
let viewportCameraYOffset = 3

// Combo system
let combo = 0;
let lastNearMiss = null;
const comboTimeout = 10.0; // seconds without near-miss resets combo
const proximityBoxSize = { x: 5, y: 1, z: 7 }; // lane width, height, forward/back
const scrapeBoxSize = { x: 3, y: 1, z: 2.5 }; // scrape box size
let scrapeBoxOffsetZ = .5; // scrape box offset




function checkRearCollision(carA, carB) {
    return carA.getBoundingBox().intersectsBox(carB.getBoundingBox());
}

function checkNearMiss(proxBox, car) {
    if (car != lastNearMiss && proxBox.intersectsBox(car.getBoundingBox())) {
        lastNearMiss = car
        car.state.passed = true
        return true;
    }
    return false
}

function checkScrape(scrapeBox, car, intersectsBox) {
    return scrapeBox.intersectsBox(car.getBoundingBox(), intersectsBox);
}

function calculateNearMiss(player, car) {
    const distance = car.mesh.position.x - player.mesh.position.x;
    const maxDistance = proximityBoxSize.x / 2;
    let points = Math.max(1, Math.floor((1 / Math.abs(distance))));
    points *= (1 + combo * 0.5); // combo multiplier
    debugLog(points + " points for " + distance + " distance", "Near Miss Calc");
    return points;
}

function updateNPCCar(car, delta) {
    // car.state.passed = false
    if (car.mesh.position.z == null)
        car.mesh.position.z = player.mesh.position.z - spawnDist;

    car.move(delta, player.state.speed);

    // console.log(car.name, car.mesh.position.z, car.state)
}
function updatePlayerCar(car, delta) {
    if (car.state.momentumX == null)
        car.state.momentumX = 0;
    if (car.state.durability < 0) {
        // car.mesh.material.color.set(0xff0000);
    }
    else if (car.state.durability < 15) {
        // car.mesh.material.color.set(0xffaa00);
        car.state.durability += delta * 2;
    }
    else {
        // let c = car.color
        // alert(c)
        // car.mesh.material.color.set(c);
    }
    // Smooth lane movement
    const targetX = laneX[currentLane];
    let laneDelta = targetX - car.mesh.position.x;
    let accel = laneDelta * (car.state.stats.power / car.state.stats.weight) - ((car.state.stats.friction + fricOffset) * car.state.stats.weight) * car.state.momentumX;
    // console.log("player accel:", accel)
    car.state.momentumX += accel * delta;

    car.mesh.position.x += car.state.momentumX ?? 0;
    // console.log(car.name, car.state)
    // debugLog(car.state, car.name + "update")
    car.state.crashed = false
    car.state.scraped = false
    if (car.state.durability == null) {
        car.state.durability = 0
    }
}

function NPCAudio(car) {
    let directionToPlayer
    if (car.state.passed && !car.state.passedSoundPlayed) {
        debugLog("woosh", "PLAYING SOUND")
        audio.playOneShot("woosh", 1.0, 0, directionToPlayer)
        car.state.passedSoundPlayed = true
    }
}

function playerAudio(car) {
    if (car.state.crashed) {
        debugLog("crash", "PLAYING SOUND")
        audio.playOneShot("crash")
    }
    if (car.state.scraped) {
        debugLog("scrape", "PLAYING SOUND")
        audio.playOneShot("scrape")
    }
}


function spawnCar(car, lane, z) {
    debugLog("spawning car", "Car Spawn");
    car.setPosition(lane, z);
    three.add(car.mesh);
    scene.push(car);
}

async function loadAssets() {
    document.removeEventListener("touchend", loadAssets)
    document.removeEventListener("touch", loadAssets)
    document.getElementById("continue").innerHTML = ""
    let welcome = document.getElementById("status")

    // load audio stuff
    welcome.innerText = "Loading: Initializing audio system"
    audio = new AudioSystem();
    welcome.innerText = "Loading: audio context state = " + audio.ctx.state
    audio.ctx.resume()
    welcome.innerText = "Loading: audio files"
    await audio.loadSounds("./static/data/assets.json", welcome)

    // load visual stuff
    welcome.innerText = "Loading: Initializing visual system"
    visual = new VisualSystem()
    await visual.initThreeJS(baseFov)
    welcome.innerText = "Loading: Creating scene"
    three = visual.scene
    welcome.innerText = "Loading: Creating camera"
    camera = visual.camera
    welcome.innerText = "Loading: Creating renderer"
    renderer = visual.renderer
    welcome.innerText = "Loading: Loading visual assets"
    await visual.loadModels("./static/data/assets.json", welcome)

    carManager = new CarManager()
    await carManager.loadCarPrototypes("./static/data/cars.json", welcome)

    // play intro sound
    audio.playOneShot("woosh")
    document.getElementById("welcome").innerText = ""

    setupScene();
}

function setupScene() {
    three.background = new visual.THREE.Color(0x0a0a44); // deep summer-night blue

    viewportCameraYOffset = (window.innerWidth / window.innerHeight)
    debugLog(viewportCameraYOffset + " " + window.innerWidth + " " + window.innerHeight, "camera offset")

    camera.position.set(cameraPos.x, cameraPos.y + viewportCameraYOffset, cameraPos.z);
    camera.lookAt(0, viewportCameraYOffset, 0);

    renderer.setSize(window.innerWidth, window.innerHeight);
    document.body.appendChild(renderer.domElement);

    audio.playOneShot("console_bgm")

    // Ground
    const ground = new visual.THREE.Mesh(
        new visual.THREE.PlaneGeometry(10, 2000),
        new visual.THREE.MeshStandardMaterial({ color: 0x555555 })
    );

    ground.rotation.x = -Math.PI / 2;
    ground.position.z = -950;
    three.add(ground);

    // Lighting
    const light = new visual.THREE.DirectionalLight(0xffffff, 1);
    light.position.set(5, 10, 5);
    three.add(light);
    three.add(new visual.THREE.AmbientLight(0x404040));

    // Player 
    let playerProto = carManager.getCar("urbana_sedan")
    console.log("Player car proto", playerProto)
    player = new Car("Player", updatePlayerCar, playerAudio, visual, playerProto);
    spawnCar(player, 1, 0);

    // Touch buttons
    document.getElementById('leftBtn').addEventListener('touchstart', () => moveLeft(), { passive: false });
    document.getElementById('rightBtn').addEventListener('touchstart', () => moveRight(), { passive: false });
    document.getElementById('exit').addEventListener('click', () => showMenu(), { passive: false });

    // sliders
    if (config.debug) {
        document.getElementById('power').addEventListener('input', e => player.state.power = Number(e.target.value));
        document.getElementById('weight').addEventListener('input', e => player.state.weight = Number(e.target.value));
        document.getElementById('friction').addEventListener('input', e => player.state.friction = Number(e.target.value));
        document.getElementById('scrape_box_offset').addEventListener('input', e => scrapeBoxOffsetZ = Number(e.target.value));
        document.getElementById('traffic_density').addEventListener('input', e => trafficDensity = Number(e.target.value));
        document.getElementById('power').value = player.state.power;
        document.getElementById('weight').value = player.state.weight;
        document.getElementById('friction').value = player.state.friction;
        document.getElementById('scrape_box_offset').value = scrapeBoxOffsetZ;
        document.getElementById('traffic_density').value = trafficDensity;
    }
    // Keyboard
    window.addEventListener('keydown', e => {
        if (e.key === 'ArrowLeft' || e.key === 'a') moveLeft();
        if (e.key === 'ArrowRight' || e.key === 'd') moveRight();
        if (e.key === 'p') togglePause();
        if (e.key === 'q') showMenu();
    });

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
    animate()
    showMenu()
}

function moveLeft() { let previousLane = currentLane; currentLane = Math.max(0, currentLane - 1); }
function moveRight() { let previousLane = currentLane; currentLane = Math.min(laneX.length - 1, currentLane + 1); }

let lastSpawnDist = 0;
function spawnObstacle() {
    if (Math.random() > 1 / spawnChance) return
    if (run_distance - lastSpawnDist < trafficDensity + 8) return // at least 1 car space
    let name = null
    let carProto = carManager.getCar("urbana_sedan")
    let color = new visual.THREE.Color(Math.floor(Math.random() % 255, Math.floor(Math.random() % 255), Math.floor(Math.random() % 255)))
    const car = new Car(name, updateNPCCar, NPCAudio, visual, carProto);
    car.color = color
    const lane = laneX[Math.floor(Math.random() * laneX.length)];
    let dist = (camera.position.z ?? 0) - spawnDist
    // alert(spawnDist)
    spawnCar(car, lane, dist);
    activeObstacles.push(car);
    lastSpawnDist = run_distance;
}

function adjustDifficulty() {
    trafficDensity = Math.random() % maxTrafficSpacing + minTrafficSpacing;
    debugLog("traffic density: " + trafficDensity);
    setTimeout(() => {
        adjustDifficulty();
    }, 1000);
}

function stepPhysics(delta) {
    // Random spawn: 2% chance per frame
    spawnObstacle();


    const proxBox = player.getProximityBox();
    const scrapeBox = player.getScrapeBox();

    const accel = (player.state.stats.power / player.state.stats.weight) - ((player.state.stats.friction) * (player.state.speed ** 2))
    player.state.speed += accel * delta;
    // debugLog("speed: " + player.state.speed, "physics");
    for (let i = activeObstacles.length - 1; i >= 0; i--) {
        const car = activeObstacles[i];

        let crashType = checkCollisions(proxBox, scrapeBox, car);
        collisionResponse(crashType, car)
        if (car.mesh.position.z > camera.position.z + 50) {
            debugLog("you passed a car", "Pass Check");
            three.remove(car.mesh);
            activeObstacles.splice(i, 1);
        }
    }

    run_distance += player.state.speed * delta;
}

function checkCollisions(proxBox, scrapeBox, car) {
    const currentTime = performance.now();
    let colType = null
    if (checkNearMiss(proxBox, car)) {
        colType = "pass"
    }
    else if (checkScrape(scrapeBox, car)) {
        colType = "scrape"
    }
    // else if (checkRearCollision(player, car)){
    //     colType = "crash"
    // }
    if (colType) {
        debugLog(colType, "col check")
    }
    return colType
}

function collisionResponse(type, car) {
    switch (type) {
        case "pass":
            let points = calculateNearMiss(player, car);
            combo++
            car.state.passed = true
            let newPoints = points * (player.state.speed / 10) * combo;
            debugLog("+" + newPoints, " you're swimming");
            score += newPoints
            break;
        // let intersectsBox = new visual.THREE.Box3()000
        case "scrape":
            if (localStorage.getItem('high_combo') < combo || localStorage.getItem('high_combo') == null) {
                localStorage.setItem('high_combo', combo);
            }
            // debugLog(intersectsBox, "Scraping")
            // bump player away from obstacle
            let direction = Math.sign(player.mesh.position.x - car.mesh.position.x)
            let lane = currentLane + direction;
            console.log("direction", direction, "lane", lane);
            if (lane < 0) lane = laneX.length - 1;
            if (lane > laneX.length - 1) lane = 0;
            currentLane = lane;
            player.setMomentumX(0);
            player.setPosition(laneX[currentLane], player.mesh.position.z);
            player.state.scraped = true
            player.state.durability -= 15;
            player.brake();
            // camera.setFocalLength(baseFov+2)
            // camera.position.z = cameraPos.z + 2
            scrapes++;
            combo = 0;
            debugLog("you scraped " + scrapes + " times ", "Scrape Check");
            break;
        case "crash":
            debugLog("you crashed", "Rear Col Check");
            player.state.crashed = true;
            player.state.durability -= 30;
            player.state.speed = 0;
            if (localStorage.getItem('high_combo') < combo || localStorage.getItem('high_combo') == null) {
                localStorage.setItem('high_combo', combo);
            }
            combo = 0;
            break
    }
}

function updateScene(delta) {
    if (paused) return
    scene.forEach(obj => {
        if (obj.update) obj.update(delta);
    });
    if (player.state.durability < 0) {
        gameOver = true;
        paused = true;
        resetGame();
        return;
    }
    let speedZoomAmnt = baseFov - ((player.state.speed - baseSpeed) * 0.1)
    // debugLog("Speed zoom amnt " + speedZoomAmnt, "Update Scene")
    camera.setFocalLength(speedZoomAmnt)
    camera.position.z = cameraPos.z - ((player.state.speed - baseSpeed) * -0.2)
}

function updateUI(delta) {
    if (paused) {
        document.querySelector('#high_score').innerText = "High Score: " + Math.floor(localStorage.getItem("high_score")) + " High Combo: " + localStorage.getItem("high_combo") + " Max Distance: " + Math.floor(localStorage.getItem("high_run_distance")) + " Fuel: " + tokens;
    }
    if (paused == false)
        document.querySelector('#score').innerText = "Score: " + Math.floor(score) + " Combo: " + combo + " Speed: " + Math.floor(player.state.speed * 10) + " Distance: " + Math.floor(run_distance) + " Fuel: " + tokens + " Health: " + Math.floor(player.state.durability);
    document.getElementById('power_label').innerText = "Power: " + player.state.stats.power;
    document.getElementById('weight_label').innerText = "Weight: " + player.state.stats.weight * 10;
    document.getElementById('friction_label').innerText = "Friction: " + player.state.stats.friction;
    document.getElementById('scrape_box_offset_label').innerText = "Scrape Box Offset: " + scrapeBoxOffsetZ;
    document.getElementById('traffic_density_label').innerText = "Traffic Density: " + trafficDensity;
}

function updateAudio() {
    scene.forEach(obj => {
        if (obj.updateAudio) obj.updateAudio()
    })
}

function pause() {
    paused = true;
}
function unpause() {
    paused = false;
}
function togglePause() {
    paused = !paused;
}

function resetGame() {
    if (tokens <= 0) showMenu();
    scene = [];
    if (gameOver) {
        if (localStorage.getItem('high_score') < score || localStorage.getItem('high_score') == null) {
            localStorage.setItem('high_score', Math.floor(score));
        }
        score = 0;
        if (localStorage.getItem('high_combo') < combo || localStorage.getItem('high_combo') == null) {
            localStorage.setItem('high_combo', combo);
        }
        combo = 0;
        if (localStorage.getItem('max_scrapes') < scrapes || localStorage.getItem('high_scrapes') == null) {
            localStorage.setItem('max_scrapes', scrapes);
        }
        scrapes = 0;
        if (localStorage.getItem('high_run_distance') < run_distance || localStorage.getItem('high_run_distance') == null) {
            localStorage.setItem('high_run_distance', run_distance.toFixed(2));
        }
        run_distance = 0;
        lastSpawnDist = 0;
    };
    gameOver = false;
    player.reset();
    spawnCar(player, laneX[currentLane], 0);
    setTimeout(() => {
        paused = false;
        tokens -= 1
        localStorage.setItem("tokens", tokens);
        activeObstacles.forEach(car => three.remove(car.mesh));
        activeObstacles = [];
        currentLane = 1;
        player.state.speed = baseSpeed;
        player.state.crashed = false
        player.state.scraped = false
    }, 1000);
}

let lastTime = 0.016;
function animate(time) {
    requestAnimationFrame(animate);

    if (tokens < 0) showMenu(); // check game over at start


    if (lastTime == 0) lastTime = time;
    const delta = (time - lastTime) * .001;
    // debugLog(delta);

    if (!paused) {
        stepPhysics(delta);
        updateAudio();
        updateScene(delta);
    }
    updateUI(delta);
    if (config.debug) {
        // draw proximity box
        // 1. Call the function to get your Box3 instance
        const proxBox3 = player.getProximityBox();

        // 2. Extract the physical size and center point from it
        const size = new visual.THREE.Vector3();
        const center = new visual.THREE.Vector3();

        proxBox3.getSize(size);
        proxBox3.getCenter(center);
        // 3. Create the geometry matching those exact dimensions
        const geometry = new visual.THREE.BoxGeometry(size.x, size.y, size.z);

        // 4. Create your material (using a transparent wireframe look is common for proximity zones)
        const material = new visual.THREE.MeshBasicMaterial({
            color: 0x00ff00,
            wireframe: true
        });

        // console.log("proximity", center, size)
        // 5. Build the mesh and position it at the center of the Box3
        const proximityVisualMesh = new visual.THREE.Mesh(geometry, material);
        proximityVisualMesh.position.copy(center);

        // 6. Add it to your rendering scene loop
        three.add(proximityVisualMesh);


        // draw scrape box
        const scrapeBox = player.getScrapeBox();
        // 2. Extract the physical size and center point from it
        const scrapeSize = new visual.THREE.Vector3();
        const scrapeCenter = new visual.THREE.Vector3();

        scrapeBox.getSize(scrapeSize);
        scrapeBox.getCenter(scrapeCenter);

        // 3. Create the geometry matching those exact dimensions
        const scrapeGeometry = new visual.THREE.BoxGeometry(scrapeSize.x, scrapeSize.y, scrapeSize.z);

        // 4. Create your material (using a transparent wireframe look is common for proximity zones)
        const scrapeMaterial = new visual.THREE.MeshBasicMaterial({
            color: 0xffaa00,
            wireframe: true
        });

        // console.log("scrape", scrapeCenter, scrapeSize)
        // 5. Build the mesh and position it at the center of the Box3
        const scrapeVisualMesh = new visual.THREE.Mesh(scrapeGeometry, scrapeMaterial);
        scrapeVisualMesh.position.copy(scrapeCenter);

        // 6. Add it to your rendering scene loop
        three.add(scrapeVisualMesh);
        renderer.render(three, camera);
        // Remove debug visuals
        three.remove(proximityVisualMesh);
        three.remove(scrapeVisualMesh);
    }
    else {
        renderer.render(three, camera);
    }

    lastTime = time;
}
function startGame() {
    if (tokens == 0 || tokens < 0) {
        tokens = 0;
        let more_tokens = confirm("You have no fuel. Watch an ad to refill!", "Watch an ad for more!");
        if (more_tokens) {
            tokens += 10
            alert("adding fuel. you now have " + tokens);
            localStorage.setItem("tokens", tokens);
        }
        return;
    }
    debugLog("starting game");
    if (config.debug) {
        document.getElementById("tuner").classList.add("visible")
    }
    document.getElementById("help").classList.remove("hide")
    setTimeout(() => {
        document.getElementById("help").classList.add("hide")
        //alert(document.getElementById("help").classList)
    }, 7000)
    document.getElementById('main_menu').classList.remove('visible');
    document.getElementById('in_game').classList.add('visible');
    resetGame()
}
function showMenu() {
    currentLane = 2;
    document.getElementById('start_game').addEventListener('click', startGame);
    document.getElementById('in_game').classList.remove('visible');
    document.getElementById('main_menu').classList.add('visible');
    paused = true;
    gameOver = false;
}
window.onload = async () => {
    config = await fetchJSON("./static/data/config.json")
    document.getElementById("version").innerText = config.version;
    // document.getElementById("continue").addEventListener('touchend', loadAssets, {once:true})
    document.getElementById("continue").addEventListener('click', loadAssets, { once: true })
}