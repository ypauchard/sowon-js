BACKGROUND = "#181818"
TINT = "#FF5050"

CLOCK_MODE = "clock"
STOP_WATCH_MODE = "stop_watch"
TIMER_MODE = "timer"

SPRITE_WIDTH = 300 / 2
SPRITE_HEIGHT = 380 / 2
WIGGLE_COUNT = 3
WIGGLE_COOLDOWN = 150
// if digits are the same, the wiggle should be different
// these offset the wiggle for each digit
WIGGLE_OFFSETS = [0, 1, 0, 2, 3, 1, 4, 5]
SCALE_FACTOR = 0.15

TOTAL_WIDTH = 8 * SPRITE_WIDTH
TOTAL_HEIGHT = SPRITE_HEIGHT


function resizeCanvasToWindow() {
	sowon.width = window.innerWidth;
	sowon.height = window.innerHeight;

	const widthRatio = sowon.width / TOTAL_WIDTH
	const heightRatio = sowon.height / TOTAL_HEIGHT

	// pick the smaller ratio as the scale
	if (widthRatio > heightRatio) {
		fitScale = heightRatio
	} else {
		fitScale = widthRatio
	}

	updatePen()
	doScreenUpdate = true
}

function updatePen() {
	penOriginX = (sowon.width - TOTAL_WIDTH * fitScale * userScale) / 2
	penOriginY = (sowon.height - TOTAL_HEIGHT * fitScale * userScale) / 2
}

function clearCanvas() {
	ctx.fillStyle = BACKGROUND
	ctx.fillRect(0, 0, sowon.width, sowon.height)
}

function updateTitle(hours, minutes, seconds) {
	document.title =
		`${hours.toString().padStart(2, '0')}` +
		`:` +
		`${minutes.toString().padStart(2, '0')}` +
		`:` +
		`${seconds.toString().padStart(2, '0')}` +
		` - sowon-js`
}

function tintCanvas() {
	ctx.globalCompositeOperation = 'multiply';
	ctx.fillStyle = TINT
	ctx.fillRect(0, 0, sowon.width, sowon.height)
	// restore operation
	ctx.globalCompositeOperation = 'source-over';
}

function extractHMS(timeInMilliseconds) {
	const hours = Math.floor(timeInMilliseconds / 1000 / 60 / 60)
	const minutes = Math.floor(timeInMilliseconds / 1000 / 60) % 60
	const seconds = Math.floor(timeInMilliseconds / 1000) % 60
	return [hours, minutes, seconds]
}

function parseTimerString(timerStr) {
	// TODO: check if parsing can be improved, looks a bit hacky
	// maybe extract groups containing digits-type pairs directly with regex?

	// ??h??m??s
	timerFormat = /^(\d{0,2}h)?(\d{0,2}m)?(\d{0,2}s)?$/
	if (!timerStr || !timerFormat.test(timerStr)) {
		console.log(`query string '${timerStr}' does not match format ??h??m??s`)
		return
	}

	// split on type character, keep type character, last element is ""
	const c = timerStr.split(/([h|m|s)])/).slice(0, -1)

	let ts = 0
	for (let i = 0; i < c.length - 1; i += 2) {
		num = c[i]
		type = c[i + 1]
		switch (type) {
			case "h":
				ts += parseInt(num, 10) * 60 * 60 * 1000
				break;
			case "m":
				ts += parseInt(num, 10) * 60 * 1000
				break;
			case "s":
				ts += parseInt(num, 10) * 1000
				break;
		}
	}

	// TODO: add a check to cap at maximum possible time
	// I like that 80s works, but if we supply 99h99m99s we are in trouble...

	running = false
	mode = TIMER_MODE
	timerStart = ts
	timeRemaining = timerStart
}

const ctx = sowon.getContext("2d")
const activeKeys = new Set();

let fitScale = 1.0
let userScale = 1.0
let penOriginX = 0
let penOriginY = 0

let lastTimestamp = 0
let accumulator = 0   // used for wiggle cooldown
let wiggleIndex = 0

let doScreenUpdate = true // only work if we have to: wiggle or time updated
let running = true
let mode = CLOCK_MODE

let now = new Date() // clock
let timeElapsed = 0 // millisecond stop watch
let timerStart = 30 * 1000 // millisecond timer
let timeRemaining = timerStart

let hours = 0
let minutes = 0
let seconds = 0
let previousSeconds = -1

window.addEventListener('resize', resizeCanvasToWindow);
window.addEventListener('keydown', (e) => activeKeys.add(e.key.toLowerCase()));
window.addEventListener('keyup', (e) => activeKeys.delete(e.key.toLowerCase()));

// main is called by requestAnimationFrame, initially after atlas is loaded 
function main(currentTimestamp) {
	//----------------------------------------------------------------------------- 
	// update ticker
	//----------------------------------------------------------------------------- 
	const delta = currentTimestamp - lastTimestamp
	lastTimestamp = currentTimestamp
	accumulator += delta

	if (accumulator >= WIGGLE_COOLDOWN) {
		accumulator = 0
		wiggleIndex += 1
		doScreenUpdate = true
	}
	//----------------------------------------------------------------------------- 
	// handle keys
	//----------------------------------------------------------------------------- 
	if (activeKeys.has('p')) {
		running = !running
		// consume key so we do not bounce
		activeKeys.delete('p')
		doScreenUpdate = true
	} else if (activeKeys.has('c')) {
		mode = CLOCK_MODE
		now = new Date()
		doScreenUpdate = true
	} else if (activeKeys.has('r')) {
		switch (mode) {
			case CLOCK_MODE:
				break;
			case STOP_WATCH_MODE:
				timeElapsed = 0
				break;
			case TIMER_MODE:
				timeRemaining = timerStart
				break;
		}
		doScreenUpdate = true
	} else if (activeKeys.has('s')) {
		mode = STOP_WATCH_MODE
		doScreenUpdate = true
	} else if (activeKeys.has('t')) {
		mode = TIMER_MODE
		doScreenUpdate = true
	} else if (activeKeys.has('-')) {
		userScale -= SCALE_FACTOR * userScale
		activeKeys.delete('-')
		updatePen()
		doScreenUpdate = true
	} else if (activeKeys.has('=')) {
		userScale += SCALE_FACTOR * userScale
		activeKeys.delete('=')
		updatePen()
		doScreenUpdate = true
	} else if (activeKeys.has('0')) {
		userScale = 1.0
		activeKeys.delete('0')
		updatePen()
		doScreenUpdate = true
	}

	//----------------------------------------------------------------------------- 
	// update time
	//----------------------------------------------------------------------------- 
	switch (mode) {
		case CLOCK_MODE:
			if (running) {
				now = new Date()
			}
			hours = now.getHours()
			minutes = now.getMinutes()
			seconds = now.getSeconds()
			break;
		case STOP_WATCH_MODE:
			if (running) {
				timeElapsed += delta
			}
			[hours, minutes, seconds] = extractHMS(timeElapsed)
			break;
		case TIMER_MODE:
			if (running) {
				timeRemaining -= delta
				if (timeRemaining <= 0) {
					timeRemaining = 0
					running = false
				}
			}
			[hours, minutes, seconds] = extractHMS(timeRemaining)
			break;
		default:
			break;
	}
	if (previousSeconds != seconds) {
		doScreenUpdate = true
	}
	previousSeconds = seconds


	//----------------------------------------------------------------------------- 
	// update display if we have to
	//----------------------------------------------------------------------------- 
	if (doScreenUpdate) {
		updateTitle(hours, minutes, seconds)

		const digitsIndices = [
			Math.floor(hours / 10), hours % 10,
			10,  // colon 
			Math.floor(minutes / 10), minutes % 10,
			10,  // colon
			Math.floor(seconds / 10), seconds % 10
		]


		let penX = penOriginX
		const penY = penOriginY

		clearCanvas()

		for (let i = 0; i < digitsIndices.length; ++i) {
			const digitIndex = digitsIndices[i]
			const wiggleOffset = WIGGLE_OFFSETS[i]
			// atlas -> canvas
			ctx.drawImage(
				atlas,
				digitIndex * SPRITE_WIDTH,
				((wiggleIndex + wiggleOffset) % WIGGLE_COUNT) * SPRITE_HEIGHT,
				SPRITE_WIDTH, SPRITE_HEIGHT,
				penX,
				penY,
				SPRITE_WIDTH * fitScale * userScale,
				SPRITE_HEIGHT * fitScale * userScale
			)

			penX += SPRITE_WIDTH * fitScale * userScale
		}

		if (!running) {
			tintCanvas()
		}
	}

	//----------------------------------------------------------------------------- 
	// next round
	//----------------------------------------------------------------------------- 
	doScreenUpdate = false
	requestAnimationFrame(main)
}

//------------------------------------------------------------------------------
// Program entry point
//------------------------------------------------------------------------------

// TODO:properly parse query string
// relying on t being first parameter, ignoring others (which is good)
const qs = window.location.search
// expect ?t=1h23m45s
if (qs && qs.startsWith("?t=")) {
	// multiple query parameters are & separated
	parseTimerString(qs.split(/[=&]/)[1])
}

resizeCanvasToWindow()

const atlas = new Image()
// main can only run once atlas is loaded
atlas.onload = function() {
	requestAnimationFrame(main)
}
atlas.src = 'assets/digits.png'
