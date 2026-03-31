const canvas = document.getElementById('oceanCanvas');
const ctx = canvas.getContext('2d');
const log = document.getElementById('log');

// 1. OVERLAPPING MESH: Spacing is now 90px (9km), but radio range is 160px (16km).
// Every node can now see 3 to 4 neighbors minimum.
const SPACING = 90; 
const MAX_RANGE = 160; 

let baseStation = { x: 100, y: 230, type: 'shore', id: 'SHORE' };
let distressedBoat = { x: 700, y: 300, type: 'boat', id: 'SOS-BOAT' };
// This acts like a dark pair of sunglasses over the map
ctx.fillStyle = "rgba(11, 43, 64, 0.7)"; 
ctx.fillRect(0, 0, canvas.width, canvas.height);

// 4. BOAT-TO-BOAT RELAYING: Other fishermen in the area
let assistBoats = [
    { x: 550, y: 150, type: 'boat', id: 'FLEET-1', active: true },
    { x: 400, y: 380, type: 'boat', id: 'FLEET-2', active: true },
    { x: 250, y: 100, type: 'boat', id: 'FLEET-3', active: true }
];

let buoys = [];
let isSwellActive = false;

// Load the map background (Ensure tn_coast.png is in your folder!)
// Load the Map
const mapImage = new Image();
mapImage.src = 'tn_coast.png';
mapImage.onload = () => draw();

// --- NEW: Load the Custom Icons ---
const stationImg = new Image();
stationImg.src = 'station.png';
stationImg.onload = () => draw(); // <-- ADD THIS LINE

const buoyImg = new Image();
buoyImg.src = 'buoy.png';
buoyImg.onload = () => draw();    // <-- ADD THIS LINE

const boatImg = new Image();
boatImg.src = 'boat.png';
boatImg.onload = () => draw();    // <-- ADD THIS LINE


function initNetwork() {
    buoys = [];
    let idCounter = 1;
    
    // Loop through the map from top (North) to bottom (South)
    for(let y = 90; y <= 450; y += SPACING) {
        
        // 1. Find the coastline's X position based on how far South we are
        let coastX;
        if (y < 120) {
            coastX = 300; // Near Chennai (Further right)
        } else if (y >= 120 && y < 280) {
            coastX = 100; // Near Puducherry (Curves left)
        } else {
            coastX = 120; // Near Chidambaram/Nagapattinam (Curves back right)
        }

        // 2. Start the buoys exactly 90px (9km) away from the coast curve!
        let startX = coastX + SPACING;

        // 3. Draw the buoys out into the deep ocean
        for(let x = startX; x <= 750; x += SPACING) {
            buoys.push({ x: x, y: y, type: 'buoy', active: true, id: 'B'+idCounter });
            idCounter++;
        }
    }
    draw();
}

function getDist(p1, p2) {
    return Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // FIX: Check if image is complete AND is a valid, loaded image
    if (mapImage.complete && mapImage.naturalWidth > 0) {
        ctx.drawImage(mapImage, 0, 0, canvas.width, canvas.height);
    } else {
        // Fallback colors if the image is missing or hasn't loaded yet
        ctx.fillStyle = "#2d4c1e"; ctx.fillRect(0, 0, 100, canvas.height);
        ctx.fillStyle = "#0b2b40"; ctx.fillRect(100, 0, canvas.width - 100, canvas.height);
    }
    
// ... (Keep the map drawing code at the very top of the draw function) ...
    
    // 1. Draw Base Station
    if (stationImg.complete) {
        // Draws a 40x40 icon, centered on the coordinates
        ctx.drawImage(stationImg, baseStation.x - 20, baseStation.y - 20, 40, 40); 
    }

    // 2. Draw Buoys
    buoys.forEach(b => {
        if (buoyImg.complete) {
            // If the buoy is destroyed by a cyclone, make it transparent (ghosted)
            ctx.globalAlpha = b.active ? 1.0 : 0.3; 
            
            // Draws a 24x24 icon, centered
            ctx.drawImage(buoyImg, b.x - 12, b.y - 12, 24, 24);
            
            // Reset transparency so other things don't turn ghosted!
            ctx.globalAlpha = 1.0; 
        }
    });

    // 3. Draw Assist Boats
    assistBoats.forEach(b => {
        if (boatImg.complete) {
            // Draws a 24x24 icon, centered
            ctx.drawImage(boatImg, b.x - 12, b.y - 12, 24, 24);
        }
    });

    // 4. Draw Distressed Boat (Main User Boat)
    if (boatImg.complete) {
        // Draws a slightly larger 30x30 icon so it stands out
        ctx.drawImage(boatImg, distressedBoat.x - 15, distressedBoat.y - 15, 30, 30);
        
        // Add a red glowing circle behind the distressed boat to show it's the SOS source
        ctx.fillStyle = "rgba(255, 0, 0, 0.3)";
        ctx.beginPath();
        ctx.arc(distressedBoat.x, distressedBoat.y, 25, 0, Math.PI * 2);
        ctx.fill();
    }
}
// ... (End of draw function, Button logic starts below) ...
// --- BUTTON LOGIC ---

document.getElementById('btnCyclone').addEventListener('click', () => {
    // Destroy 5 random buoys to simulate severe damage
    for(let i=0; i<5; i++) {
        let target = buoys[Math.floor(Math.random() * buoys.length)];
        target.active = false;
    }
    log.innerText = "Cyclone Warning: Multiple nodes lost offline!";
    draw();
});

document.getElementById('btnCurrents').addEventListener('click', () => {
    buoys.forEach(b => {
        b.x += (Math.random() - 0.5) * 60; 
        b.y += (Math.random() - 0.5) * 60;
    });
    log.innerText = "Strong Currents: Anchor drift detected.";
    draw();
});

document.getElementById('btnSwell').addEventListener('click', () => {
    isSwellActive = true;
    log.innerText = "Heavy Swell: Simulating ACK Timeouts and Broadcast Fallbacks.";
});

// 2. ADVANCED ROUTING (Flooding / BFS Algorithm)
document.getElementById('btnSOS').addEventListener('click', () => {
    let emergency = document.getElementById('emergencyType').options[document.getElementById('emergencyType').selectedIndex].text;
    log.innerText = `[SOS INITIATED] Payload: ${emergency}. Broadcasting...`;
    
    // Combine buoys and assist boats into one usable network pool
    let availableNodes = [...buoys, ...assistBoats].filter(n => n.active);
    
    // Breadth-First Search (Flooding)
    let queue = [ { node: distressedBoat, path: [distressedBoat] } ];
    let visited = new Set();
    visited.add(distressedBoat.id);
    
    let finalPath = null;
    let droppedConnections = []; // For visualizing packet drops

    while(queue.length > 0) {
        let currentItem = queue.shift();
        let currentNode = currentItem.node;
        let currentPath = currentItem.path;
        
        // Did the broadcast hit the shore?
        if(getDist(currentNode, baseStation) <= MAX_RANGE) {
            finalPath = [...currentPath, baseStation];
            break; 
        }
        
        // If not, Broadcast to ALL neighbors in range
        availableNodes.forEach(neighbor => {
            if(!visited.has(neighbor.id) && getDist(currentNode, neighbor) <= MAX_RANGE) {
                
                // Simulate Wave/Swell Packet Drop (ACK Timeout)
                if(isSwellActive && Math.random() < 0.4) {
                    droppedConnections.push({from: currentNode, to: neighbor});
                    return; // Packet lost, skip this neighbor, forcing a reroute!
                }
                
                visited.add(neighbor.id);
                queue.push({ node: neighbor, path: [...currentPath, neighbor] });
            }
        });
    }
    
    draw(); // Reset canvas

    // Draw the Failed/Dropped Broadcasts (Red)
    ctx.strokeStyle = "rgba(255, 0, 0, 0.5)";
    ctx.lineWidth = 1;
    droppedConnections.forEach(drop => {
        ctx.beginPath();
        ctx.moveTo(drop.from.x, drop.from.y);
        ctx.lineTo(drop.to.x, drop.to.y);
        ctx.stroke();
    });
    
    // Draw the Final Successful Path (Thick Green)
    if(finalPath) {
        ctx.strokeStyle = "#00ff00";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(finalPath[0].x, finalPath[0].y);
        for(let i=1; i<finalPath.length; i++) {
            ctx.lineTo(finalPath[i].x, finalPath[i].y);
        }
        ctx.stroke();
        
        // Log the exact hops (e.g., "Routed via FLEET-2 -> B14 -> SHORE")
        let hopNames = finalPath.map(n => n.id).join(" ➔ ");
        log.innerText += `\n[SUCCESS] Path found: ${hopNames}`;
    } else {
        log.innerText += `\n[CRITICAL FAILURE] No path to shore exists.`;
    }
});

document.getElementById('btnReset').addEventListener('click', () => {
    isSwellActive = false;
    log.innerText = "Environment Reset.";
    initNetwork();
});

// Dragging the main boat
let isDragging = false;
canvas.addEventListener('mousedown', () => isDragging = true);
canvas.addEventListener('mouseup', () => isDragging = false);
canvas.addEventListener('mousemove', (e) => {
    if(isDragging) {
        let rect = canvas.getBoundingClientRect();
        distressedBoat.x = e.clientX - rect.left;
        distressedBoat.y = e.clientY - rect.top;
        draw();
    }
});

initNetwork();