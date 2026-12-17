import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocket, WebSocketServer } from "ws";

const port = 3001;
const dataDirectory = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "public",
  "data",
);
const resources = {
  "/api/case": "case.json",
  "/api/evidence": "evidence.json",
  "/api/people": "people.json",
  "/api/locations": "locations.json",
  "/api/timeline": "timeline.json",
};
const arrayResources = new Set([
  "/api/evidence",
  "/api/people",
  "/api/locations",
  "/api/timeline",
]);

function getDelay(requestUrl) {
  const requestedDelay = Number(requestUrl.searchParams.get("delay") ?? "0");
  if (!Number.isFinite(requestedDelay) || requestedDelay < 0) {
    return 0;
  }

  return Math.min(requestedDelay, 10000);
}

function wait(milliseconds) {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Access-Control-Allow-Origin": "http://localhost:5173",
    "Content-Type": "application/json; charset=utf-8",
  });
  response.end(JSON.stringify(payload));
}

const server = createServer(async (request, response) => {
  const requestUrl = new URL(
    request.url ?? "/",
    `http://${request.headers.host ?? "localhost"}`,
  );

  if (request.method !== "GET") {
    sendJson(response, 405, { error: "Only GET requests are supported." });
    return;
  }

  const fileName = resources[requestUrl.pathname];
  if (!fileName) {
    sendJson(response, 404, { error: "Resource not found." });
    return;
  }

  await wait(getDelay(requestUrl));

  if (requestUrl.searchParams.get("error") === "1") {
    sendJson(response, 500, {
      error: "Simulated server error for Exercise 6 testing.",
    });
    return;
  }

  if (
    requestUrl.searchParams.get("empty") === "1" &&
    arrayResources.has(requestUrl.pathname)
  ) {
    sendJson(response, 200, []);
    return;
  }

  try {
    const fileContents = await readFile(join(dataDirectory, fileName), "utf8");
    sendJson(response, 200, JSON.parse(fileContents));
  } catch (error) {
    console.error(`Could not serve ${fileName}:`, error);
    sendJson(response, 500, { error: "The resource could not be loaded." });
  }
});

const connectedClients = new Map();

function createDisplayName() {
  let name;
  do {
    name = `Investigator-${Math.floor(100 + Math.random() * 900)}`;
  } while ([...connectedClients.values()].includes(name));
  return name;
}

const webSocketServer = new WebSocketServer({ server });

function broadcastConnectedNames() {
  const names = [...connectedClients.values()];
  const message = `clients:${names.join(",")}`;

  for (const client of webSocketServer.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  }
}

webSocketServer.on("connection", (socket) => {
  const displayName = createDisplayName();
  connectedClients.set(socket, displayName);
  console.log(`${displayName} connected`);

  socket.send(`name:${displayName}`);
  broadcastConnectedNames();

  console.log("WebSocket client connected");

  socket.on("message", (message) => {
    const clientMessage = message.toString();
    console.log("WebSocket message:", clientMessage);

    socket.send(`Server received: ${clientMessage}`);
  });

  socket.on("close", () => {
    connectedClients.delete(socket);
    console.log(`${displayName} disconnected`);
    broadcastConnectedNames();
  });

  socket.on("error", (error) => {
    console.error("WebSocket error:", error);
  });
});

server.listen(port, () => {
  console.log(`Investigation API listening at http://localhost:${port}`);
});
