const path = require("path");
const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

const STATIONS = [
  { id: "S01", name: "Ali Town", lat: 31.4620, lng: 74.2410, avgKmToNext: 1.1, avgMinToNext: 2.0, zone: "Zone A" },
  { id: "S02", name: "Thokar Niaz Baig", lat: 31.4692, lng: 74.2435, avgKmToNext: 1.3, avgMinToNext: 2.5, zone: "Zone A" },
  { id: "S03", name: "Chauburji", lat: 31.5458, lng: 74.3152, avgKmToNext: 1.4, avgMinToNext: 2.5, zone: "Zone B" },
  { id: "S04", name: "Anarkali", lat: 31.5635, lng: 74.3118, avgKmToNext: 1.2, avgMinToNext: 2.0, zone: "Zone B" },
  { id: "S05", name: "Railway Station", lat: 31.5820, lng: 74.3687, avgKmToNext: 1.5, avgMinToNext: 3.0, zone: "Zone C" },
  { id: "S06", name: "Dera Gujran", lat: 31.6085, lng: 74.4120, avgKmToNext: null, avgMinToNext: null, zone: "Zone C" }
];

class DoublyLinkedNode {
  constructor(station) {
    this.station = station;
    this.prev = null;
    this.next = null;
  }
}

class DoublyLinkedList {
  constructor() {
    this.head = null;
    this.tail = null;
    this.size = 0;
  }
  append(station) {
    const node = new DoublyLinkedNode(station);
    if (!this.head) {
      this.head = this.tail = node;
    } else {
      this.tail.next = node;
      node.prev = this.tail;
      this.tail = node;
    }
    this.size++;
  }
  traverseForward() {
    const result = [];
    let curr = this.head;
    while (curr) {
      result.push(curr.station);
      curr = curr.next;
    }
    return result;
  }
  traverseBackward() {
    const result = [];
    let curr = this.tail;
    while (curr) {
      result.push(curr.station);
      curr = curr.prev;
    }
    return result;
  }
}

class Stack {
  constructor() {
    this.items = [];
  }
  push(item) {
    this.items.push(item);
  }
  pop() {
    return this.items.pop() || null;
  }
  toArray() {
    return [...this.items].reverse();
  }
}

class Queue {
  constructor() {
    this.items = [];
  }
  enqueue(item) {
    this.items.push(item);
  }
  dequeue() {
    return this.items.shift() || null;
  }
  toArray() {
    return [...this.items];
  }
}

class MinHeap {
  constructor() {
    this.heap = [];
  }
  push(item) {
    this.heap.push(item);
    this._bubbleUp(this.heap.length - 1);
  }
  pop() {
    if (this.heap.length === 0) return null;
    const top = this.heap[0];
    const last = this.heap.pop();
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this._sinkDown(0);
    }
    return top;
  }
  isEmpty() {
    return this.heap.length === 0;
  }
  _bubbleUp(idx) {
    while (idx > 0) {
      const parentIdx = Math.floor((idx - 1) / 2);
      if (this.heap[idx].priority >= this.heap[parentIdx].priority) break;
      [this.heap[idx], this.heap[parentIdx]] = [this.heap[parentIdx], this.heap[idx]];
      idx = parentIdx;
    }
  }
  _sinkDown(idx) {
    const len = this.heap.length;
    while (true) {
      let smallest = idx;
      const left = 2 * idx + 1;
      const right = 2 * idx + 2;
      if (left < len && this.heap[left].priority < this.heap[smallest].priority) smallest = left;
      if (right < len && this.heap[right].priority < this.heap[smallest].priority) smallest = right;
      if (smallest === idx) break;
      [this.heap[idx], this.heap[smallest]] = [this.heap[smallest], this.heap[idx]];
      idx = smallest;
    }
  }
}

class TreeNode {
  constructor(label, km = 0) {
    this.label = label;
    this.km = km;
    this.children = [];
  }
  addChild(childNode) {
    this.children.push(childNode);
    return this;
  }
}

class MetroGraph {
  constructor() {
    this.nodes = new Map();
    this.adj = new Map();
  }
  addStation(station) {
    this.nodes.set(station.id, station);
    if (!this.adj.has(station.id)) this.adj.set(station.id, []);
  }
  addSegment(fromId, toId, km, minutes) {
    this.adj.get(fromId).push({ to: toId, km, minutes });
    this.adj.get(toId).push({ to: fromId, km, minutes });
  }
}

const stationList = new DoublyLinkedList();
const gateAuditStack = new Stack();
const boardingQueue = new Queue();
const metroGraph = new MetroGraph();

STATIONS.forEach((st) => {
  stationList.append(st);
  metroGraph.addStation(st);
});

for (let i = 0; i < STATIONS.length - 1; i++) {
  const curr = STATIONS[i];
  const next = STATIONS[i + 1];
  metroGraph.addSegment(curr.id, next.id, curr.avgKmToNext, curr.avgMinToNext);
}

const corridorTree = new TreeNode("Orange Line Corridor", 0);
const zoneA = new TreeNode("Zone A (West)", 0).addChild(new TreeNode("Ali Town -> Thokar", 1.1));
const zoneB = new TreeNode("Zone B (Central)", 0)
  .addChild(new TreeNode("Thokar -> Chauburji", 1.3))
  .addChild(new TreeNode("Chauburji -> Anarkali", 1.4));
const zoneC = new TreeNode("Zone C (East)", 0)
  .addChild(new TreeNode("Anarkali -> Railway Station", 1.2))
  .addChild(new TreeNode("Railway Station -> Dera Gujran", 1.5));
corridorTree.addChild(zoneA).addChild(zoneB).addChild(zoneC);

function sumTreeDistanceRecursive(node) {
  if (!node) return 0;
  let total = node.km;
  for (const child of node.children) {
    total += sumTreeDistanceRecursive(child);
  }
  return Number(total.toFixed(2));
}

function findAllPathsRecursive(startId, endId) {
  const paths = [];
  function dfs(currId, visited, pathStops, totalKm, totalMin) {
    if (currId === endId) {
      paths.push({
        stops: [...pathStops],
        totalKm: Number(totalKm.toFixed(2)),
        totalMin: Number(totalMin.toFixed(2))
      });
      return;
    }
    for (const edge of metroGraph.adj.get(currId) || []) {
      if (!visited.has(edge.to)) {
        visited.add(edge.to);
        pathStops.push(edge.to);
        dfs(edge.to, visited, pathStops, totalKm + edge.km, totalMin + edge.minutes);
        pathStops.pop();
        visited.delete(edge.to);
      }
    }
  }
  dfs(startId, new Set([startId]), [startId], 0, 0);
  return paths;
}

function bfsRoute(startId, endId) {
  const startTime = performance.now();
  const q = [startId];
  const visited = new Set([startId]);
  const parent = new Map();
  let visitedCount = 0;

  while (q.length > 0) {
    const curr = q.shift();
    visitedCount++;
    if (curr === endId) break;
    for (const edge of metroGraph.adj.get(curr) || []) {
      if (!visited.has(edge.to)) {
        visited.add(edge.to);
        parent.set(edge.to, curr);
        q.push(edge.to);
      }
    }
  }

  const path = [];
  let step = endId;
  while (step) {
    path.unshift(step);
    step = parent.get(step);
  }

  const metrics = computePathStats(path);
  return {
    algorithm: "BFS (Fewest Stops)",
    timeComplexity: "O(V + E)",
    spaceComplexity: "O(V)",
    elapsedMs: Number((performance.now() - startTime).toFixed(4)),
    visitedCount,
    path,
    ...metrics
  };
}

function dijkstraRoute(startId, endId, mode = "time") {
  const startTime = performance.now();
  const dist = new Map();
  const prev = new Map();
  const visited = new Set();
  const pq = new MinHeap();
  let visitedCount = 0;

  for (const id of metroGraph.nodes.keys()) dist.set(id, Infinity);
  dist.set(startId, 0);
  pq.push({ node: startId, priority: 0 });

  while (!pq.isEmpty()) {
    const { node: u } = pq.pop();
    if (visited.has(u)) continue;
    visited.add(u);
    visitedCount++;
    if (u === endId) break;

    for (const edge of metroGraph.adj.get(u) || []) {
      if (visited.has(edge.to)) continue;
      const weight = mode === "km" ? edge.km : edge.minutes;
      const nextDist = dist.get(u) + weight;
      if (nextDist < dist.get(edge.to)) {
        dist.set(edge.to, nextDist);
        prev.set(edge.to, u);
        pq.push({ node: edge.to, priority: nextDist });
      }
    }
  }

  const path = [];
  let step = endId;
  while (step) {
    path.unshift(step);
    step = prev.get(step);
  }

  const metrics = computePathStats(path);
  return {
    algorithm: `Dijkstra + MinHeap (${mode === "km" ? "Min Distance" : "Avg Time"})`,
    timeComplexity: "O((V + E) log V)",
    spaceComplexity: "O(V)",
    elapsedMs: Number((performance.now() - startTime).toFixed(4)),
    visitedCount,
    path,
    ...metrics
  };
}

function computePathStats(pathIds) {
  let totalKm = 0;
  let totalMin = 0;
  const detailedStops = [];

  for (let i = 0; i < pathIds.length; i++) {
    const st = metroGraph.nodes.get(pathIds[i]);
    detailedStops.push(st);
    if (i < pathIds.length - 1) {
      const edge = metroGraph.adj.get(pathIds[i]).find((e) => e.to === pathIds[i + 1]);
      if (edge) {
        totalKm += edge.km;
        totalMin += edge.minutes;
      }
    }
  }

  return {
    stopsCount: pathIds.length,
    totalKm: Number(totalKm.toFixed(2)),
    totalMin: Number(totalMin.toFixed(2)),
    estimatedFarePkr: Math.round(30 + totalKm * 5),
    detailedStops
  };
}

const activeTickets = new Map();
const completedJourneys = [];
let ticketCounter = 1001;

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", stationsCount: STATIONS.length });
});

app.get("/api/stations", (req, res) => {
  res.json({
    forwardChain: stationList.traverseForward(),
    reverseChain: stationList.traverseBackward(),
    totalCorridorKmRecursive: sumTreeDistanceRecursive(corridorTree)
  });
});

app.get("/api/route", (req, res) => {
  const { from, to, mode = "time" } = req.query;
  if (!metroGraph.nodes.has(from) || !metroGraph.nodes.has(to)) {
    return res.status(400).json({ error: "Invalid 'from' or 'to' station ID." });
  }
  const safeMode = mode === "km" ? "km" : "time";
  res.json({
    primaryRoute: dijkstraRoute(from, to, safeMode),
    bfsComparison: bfsRoute(from, to),
    recursivePaths: findAllPathsRecursive(from, to)
  });
});

app.post("/api/ticket/enter", (req, res) => {
  const { passengerName, stationId } = req.body || {};
  if (!metroGraph.nodes.has(stationId)) {
    return res.status(400).json({ error: "Invalid entry station ID." });
  }
  const ticketId = `OL-${ticketCounter++}`;
  const ticket = {
    ticketId,
    passengerName: (passengerName || "Passenger").trim() || "Passenger",
    entryStationId: stationId,
    entryStationName: metroGraph.nodes.get(stationId).name,
    entryTime: new Date().toISOString(),
    status: "IN_TRANSIT"
  };
  activeTickets.set(ticketId, ticket);
  boardingQueue.enqueue({ ticketId, stationId, action: "BOARDED" });
  gateAuditStack.push({ type: "ENTRY", ticketId, stationId, at: ticket.entryTime });
  res.status(201).json({ message: "Entry gate opened", ticket });
});

app.post("/api/ticket/exit", (req, res) => {
  const { ticketId, exitStationId } = req.body || {};
  const normalizedId = (ticketId || "").trim();
  const ticket = activeTickets.get(normalizedId);
  if (!ticket) return res.status(404).json({ error: "Active ticket not found." });
  if (!metroGraph.nodes.has(exitStationId)) return res.status(400).json({ error: "Invalid exit station ID." });

  const routeInfo = dijkstraRoute(ticket.entryStationId, exitStationId, "km");
  const farePkr = Math.round(30 + routeInfo.totalKm * 5);
  const exitTime = new Date().toISOString();

  const receipt = {
    ticketId: ticket.ticketId,
    passengerName: ticket.passengerName,
    entryStation: ticket.entryStationName,
    exitStation: metroGraph.nodes.get(exitStationId).name,
    routeKm: routeInfo.totalKm,
    avgTravelMin: routeInfo.totalMin,
    farePkr,
    entryTime: ticket.entryTime,
    exitTime,
    status: "COMPLETED"
  };

  activeTickets.delete(normalizedId);
  completedJourneys.unshift(receipt);
  gateAuditStack.push({ type: "EXIT", ticketId: normalizedId, stationId: exitStationId, farePkr, at: exitTime });
  res.json({ message: "Exit gate opened", receipt });
});

app.get("/api/audit", (req, res) => {
  res.json({
    activeTicketsCount: activeTickets.size,
    boardingQueue: boardingQueue.toArray(),
    gateAuditStack: gateAuditStack.toArray(),
    recentJourneys: completedJourneys.slice(0, 20)
  });
});

// Serve frontend automatically when opened from the same Express server
const frontendDir = path.join(__dirname, "..", "frontend");
app.use(express.static(frontendDir));
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/")) return next();
  res.sendFile(path.join(frontendDir, "index.html"));
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Orange Line DSA running on http://localhost:${PORT}`);
});
